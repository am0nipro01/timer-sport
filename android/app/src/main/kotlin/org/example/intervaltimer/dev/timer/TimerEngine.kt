package org.example.intervaltimer.dev.timer

import java.util.Collections

internal enum class CommandKind(val wire: String) {
    START("start"), PAUSE("pause"), RESUME("resume"), SKIP("skip"), STOP("confirmStop");
}

internal data class TimerCommand(
    val kind: CommandKind?,
    val commandId: Long,
    val sessionId: Long?,
    val observedRevision: Long? = null,
    val observedPhaseIndex: Long? = null,
    val config: TimerConfig? = null,
)

internal enum class CommandResult(val wire: String) {
    APPLIED("applied"), INVALID_COMMAND("invalidCommand"), INVALID_CONFIGURATION("invalidConfiguration"),
    WRONG_SESSION("wrongSession"), STALE_COMMAND("staleCommand"), STALE_START("staleStart"),
    STALE_PHASE("stalePhase"), UNAVAILABLE("unavailable"),
}

internal data class TimerSnapshot(
    val sessionId: Long? = null,
    val revision: Long = 0,
    val signalEpoch: Long = 0,
    val status: TimerStatus = TimerStatus.IDLE,
    val plan: TimerPlan? = null,
    val phase: Phase? = null,
    val phaseRemainingMs: Long = 0,
    val plannedMs: Long = 0,
    val elapsedActiveMs: Long = 0,
    val skippedMs: Long = 0,
    val deadlineMs: Long? = null,
    val nextWakeAtMs: Long? = null,
    val canSkip: Boolean = false,
) {
    val progressMs get() = elapsedActiveMs + skippedMs
    val remainingMs get() = plannedMs - progressMs
    val phaseRemainingSeconds get() = (phaseRemainingMs + 999) / 1000
    val remainingSeconds get() = (remainingMs + 999) / 1000
}

internal data class TimerTransition(
    val sessionId: Long,
    val atMs: Long,
    val cause: String,
    val status: TimerStatus,
    val phaseIndex: Int?,
)

internal data class TimerUpdate(
    val snapshot: TimerSnapshot,
    val transitions: List<TimerTransition>,
    val signals: List<TimerSignal>,
    val commandResult: CommandResult?,
    val discarded: List<DiscardedSignal>,
)

internal class TimerEngine(private val clock: () -> Long) {
    private class Session(val id: Long, val plan: TimerPlan) {
        var phase: Phase? = null
        var status = TimerStatus.IDLE
        var phaseRemainingMs = 0L
        var elapsedActiveMs = 0L
        var skippedMs = 0L
        var deadlineMs: Long? = null
        var markers = emptyList<SignalMarker>()
        var nextMarkerIndex = 0
        var signalEpoch = 0L

        fun enter(next: Phase, atMs: Long?) {
            phase = next
            phaseRemainingMs = next.durationMs
            status = atMs?.let { next.kind.status } ?: TimerStatus.PAUSED
            deadlineMs = atMs?.plus(next.durationMs)
            markers = phaseMarkers(next, next.index == plan.phases.lastIndex)
            nextMarkerIndex = 0
        }

        fun skipDestination(): Phase? {
            val current = phase ?: return null
            val next = plan.phases.getOrNull(current.index + 1)
            return if (next?.kind == PhaseKind.REST) plan.phases.getOrNull(current.index + 2) else next
        }

        fun transition(cause: String, atMs: Long) = TimerTransition(id, atMs, cause, status, phase?.index)

        fun signal(index: Int, type: SignalType, seconds: Int?, at: Long) =
            TimerSignal(id, 0, signalEpoch, index, type, seconds, at)
    }

    private var session: Session? = null
    private var lastCommandId = 0L
    private var lastObservedMs = 0L
    private var snapshot = TimerSnapshot()

    @Synchronized fun getSnapshot(): TimerSnapshot = snapshot
    @Synchronized fun refresh(): TimerUpdate = update()
    @Synchronized fun dispatch(command: TimerCommand?): TimerUpdate = update(command, dispatching = true)

    private fun update(command: TimerCommand? = null, dispatching: Boolean = false): TimerUpdate {
        val nowMs = clock()
        require(nowMs in lastObservedMs..(MAX_SAFE_INTEGER - MAX_PLANNED_MS - SIGNAL_VALID_FOR_MS)) {
            "Horloge monotone invalide"
        }
        lastObservedMs = nowMs
        val transitions = mutableListOf<TimerTransition>()
        val omitted = mutableListOf<TimerSignal>()
        var due = advance(nowMs, transitions, omitted)
        val result = if (dispatching) apply(command, nowMs, transitions) else null
        if (result == CommandResult.APPLIED) {
            due?.let(omitted::add)
            due = session?.let { takeDueSignal(it, nowMs, omitted) }
        }

        val current = session
        if (current != null && (transitions.isNotEmpty() || current.elapsedActiveMs != snapshot.elapsedActiveMs)) {
            snapshot = makeSnapshot(current)
        }
        val published = due?.copy(revision = snapshot.revision)
        val signals = if (published != null && isSignalCurrent(published, snapshot, nowMs)) {
            listOf(published)
        } else {
            due?.let(omitted::add)
            emptyList()
        }
        val discarded = omitted.map { signal ->
            val reason = if (nowMs > signal.scheduledAtMs + signal.validForMs) "expired" else "invalidated"
            DiscardedSignal(signal.copy(revision = snapshot.revision), reason)
        }
        return TimerUpdate(snapshot, Collections.unmodifiableList(transitions), signals, result,
            Collections.unmodifiableList(discarded))
    }

    private fun advance(
        nowMs: Long, transitions: MutableList<TimerTransition>, omitted: MutableList<TimerSignal>,
    ): TimerSignal? {
        val current = session ?: return null
        while (true) {
            val deadline = current.deadlineMs ?: return null
            val phase = checkNotNull(current.phase)
            if (nowMs < deadline) {
                val remaining = deadline - nowMs
                current.elapsedActiveMs += current.phaseRemainingMs - remaining
                current.phaseRemainingMs = remaining
                return takeDueSignal(current, nowMs, omitted)
            }
            takeDueSignal(current, nowMs, omitted)?.let(omitted::add)
            current.elapsedActiveMs += current.phaseRemainingMs
            val next = current.plan.phases.getOrNull(phase.index + 1)
            if (next == null) {
                current.status = TimerStatus.FINISHED
                current.phase = null
                current.phaseRemainingMs = 0
                current.deadlineMs = null
                transitions += current.transition("deadline", deadline)
                return current.signal(phase.index, SignalType.FINISHED, null, deadline)
            }
            current.enter(next, deadline)
            transitions += current.transition("deadline", deadline)
        }
    }

    private fun takeDueSignal(current: Session, nowMs: Long, omitted: MutableList<TimerSignal>): TimerSignal? {
        val deadline = current.deadlineMs ?: return null
        val index = checkNotNull(current.phase).index
        var due: TimerSignal? = null
        while (current.nextMarkerIndex < current.markers.size) {
            val marker = current.markers[current.nextMarkerIndex]
            val at = deadline - marker.remainingMs
            if (at > nowMs) break
            current.nextMarkerIndex++
            due?.let(omitted::add)
            due = current.signal(index, marker.type, marker.countdownSeconds, at)
        }
        return due
    }

    private fun apply(command: TimerCommand?, nowMs: Long, transitions: MutableList<TimerTransition>): CommandResult {
        if (command == null || command.commandId !in 1..MAX_SAFE_INTEGER ||
            (command.sessionId != null && command.sessionId !in 1..MAX_SAFE_INTEGER)) {
            return CommandResult.INVALID_COMMAND
        }
        val current = session
        if (command.sessionId != current?.id) return CommandResult.WRONG_SESSION
        if (command.commandId <= lastCommandId) return CommandResult.STALE_COMMAND
        val result = if (command.kind == CommandKind.START) start(command, nowMs, transitions)
        else control(command, current, nowMs, transitions)
        if (result != CommandResult.INVALID_COMMAND) lastCommandId = command.commandId
        return result
    }

    private fun start(command: TimerCommand, nowMs: Long, transitions: MutableList<TimerTransition>): CommandResult {
        if (command.observedRevision !in 0..MAX_SAFE_INTEGER) return CommandResult.INVALID_COMMAND
        val status = session?.status ?: TimerStatus.IDLE
        if (status != TimerStatus.IDLE && status != TimerStatus.FINISHED && status != TimerStatus.STOPPED) {
            return CommandResult.UNAVAILABLE
        }
        if (transitions.isNotEmpty() || command.observedRevision != snapshot.revision) return CommandResult.STALE_START
        val plan = createPlan(command.config) ?: return CommandResult.INVALID_CONFIGURATION
        val next = Session(command.commandId, plan)
        next.enter(plan.phases.first(), nowMs)
        session = next
        transitions += next.transition(CommandKind.START.wire, nowMs)
        return CommandResult.APPLIED
    }

    private fun control(
        command: TimerCommand, current: Session?, nowMs: Long, transitions: MutableList<TimerTransition>,
    ): CommandResult {
        val kind = command.kind ?: return CommandResult.INVALID_COMMAND
        if (kind == CommandKind.SKIP && command.observedPhaseIndex !in 0..MAX_SAFE_INTEGER) {
            return CommandResult.INVALID_COMMAND
        }
        if (current?.phase == null || current.status == TimerStatus.STOPPED) return CommandResult.UNAVAILABLE
        when (kind) {
            CommandKind.PAUSE -> {
                if (current.deadlineMs == null) return CommandResult.UNAVAILABLE
                current.status = TimerStatus.PAUSED
                current.deadlineMs = null
                current.signalEpoch++
            }
            CommandKind.RESUME -> {
                if (current.status != TimerStatus.PAUSED) return CommandResult.UNAVAILABLE
                current.status = checkNotNull(current.phase).kind.status
                current.deadlineMs = nowMs + current.phaseRemainingMs
            }
            CommandKind.SKIP -> {
                // A deadline resolved by this operation has yet to be observed by the caller.
                if (transitions.isNotEmpty() || current.phase?.index?.toLong() != command.observedPhaseIndex) {
                    return CommandResult.STALE_PHASE
                }
                val next = current.skipDestination() ?: return CommandResult.UNAVAILABLE
                current.skippedMs += next.startsAtMs - (current.elapsedActiveMs + current.skippedMs)
                current.enter(next, nowMs.takeUnless { current.status == TimerStatus.PAUSED })
            }
            CommandKind.STOP -> {
                current.status = TimerStatus.STOPPED
                current.deadlineMs = null
                current.signalEpoch++
            }
            CommandKind.START -> error("Le démarrage est traité séparément")
        }
        transitions += current.transition(kind.wire, nowMs)
        return CommandResult.APPLIED
    }

    private fun makeSnapshot(current: Session): TimerSnapshot {
        val nextMarker = current.markers.getOrNull(current.nextMarkerIndex)
        return TimerSnapshot(
            sessionId = current.id,
            revision = snapshot.revision + 1,
            signalEpoch = current.signalEpoch,
            status = current.status,
            plan = current.plan,
            phase = current.phase,
            phaseRemainingMs = current.phaseRemainingMs,
            plannedMs = current.plan.plannedMs,
            elapsedActiveMs = current.elapsedActiveMs,
            skippedMs = current.skippedMs,
            deadlineMs = current.deadlineMs,
            nextWakeAtMs = current.deadlineMs?.minus(nextMarker?.remainingMs ?: 0),
            canSkip = current.status != TimerStatus.STOPPED && current.skipDestination() != null,
        )
    }

    private operator fun LongRange.contains(value: Long?): Boolean = value != null && contains(value)
}
