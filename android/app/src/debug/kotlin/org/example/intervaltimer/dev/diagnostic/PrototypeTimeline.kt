package org.example.intervaltimer.dev.diagnostic

internal const val CUE_FRESHNESS_MS = 250L

internal enum class CueType(val file: String, val durationMs: Long) {
    PREP_COUNTDOWN("prep_countdown.wav", 88),
    WORK_STARTED("work_started.wav", 181),
    WORK_COUNTDOWN("work_countdown.wav", 70),
    REST_STARTED("rest_started.wav", 200),
    REST_COUNTDOWN("rest_countdown.wav", 131),
    FINAL_WORK_COUNTDOWN("final_work_countdown.wav", 140),
    FINISHED("finished.wav", 370),
}

internal data class PrototypeScenario(
    val preparationMs: Long,
    val workMs: Long,
    val restMs: Long,
    val series: Int,
) {
    companion object {
        val short = PrototypeScenario(3000, 1000, 1000, 60)
        val long = PrototypeScenario(5000, 30_000, 30_000, 61)
    }
}

internal enum class PhaseKind { PREPARATION, WORK, REST }
internal enum class RunStatus { RUNNING, PAUSED, FINISHED, STOPPED }
internal enum class RunCommand { TICK, PAUSE, RESUME, CONFIRM_STOP }

private data class Phase(val kind: PhaseKind, val series: Int, val durationMs: Long, val endsInPlanAtMs: Long)
private data class Marker(val type: CueType, val remainingMs: Long, val seconds: Int = 0)

internal data class Cue(
    val type: CueType,
    val phaseIndex: Int,
    val seconds: Int,
    val atMs: Long,
    val epoch: Int,
) {
    val id get() = "$phaseIndex:$type:$seconds"
}

internal data class TimelineSnapshot(
    val status: RunStatus,
    val kind: PhaseKind,
    val series: Int,
    val phaseIndex: Int,
    val epoch: Int,
    val deadlineMs: Long?,
    val nextWakeAtMs: Long?,
    val remainingMs: Long,
) {
    fun isCurrent(cue: Cue, nowMs: Long): Boolean {
        if (cue.epoch != epoch || cue.phaseIndex != phaseIndex
            || nowMs !in cue.atMs..(cue.atMs + CUE_FRESHNESS_MS)) return false
        return if (cue.type == CueType.FINISHED) status == RunStatus.FINISHED
        else deadlineMs != null && nowMs < deadlineMs
    }
}

internal data class TimelineTransition(
    val reason: String,
    val status: RunStatus,
    val kind: PhaseKind,
    val phaseIndex: Int,
    val atMs: Long,
)

internal data class TimelineUpdate(
    val snapshot: TimelineSnapshot,
    val transitions: List<TimelineTransition>,
    val signal: Cue?,
    val discarded: List<Pair<Cue, String>>,
)

/** The debug harness runs fixed scenarios. The Kotlin domain port and the shared fixtures are M03. */
internal class PrototypeTimeline(scenario: PrototypeScenario, private val nowMs: () -> Long) {
    private val phases = buildList {
        var endMs = scenario.preparationMs
        add(Phase(PhaseKind.PREPARATION, 1, scenario.preparationMs, endMs))
        for (series in 1..scenario.series) {
            endMs += scenario.workMs
            add(Phase(PhaseKind.WORK, series, scenario.workMs, endMs))
            if (series < scenario.series) {
                endMs += scenario.restMs
                add(Phase(PhaseKind.REST, series, scenario.restMs, endMs))
            }
        }
    }
    private val startedAtMs = nowMs()
    private var lastSeenAtMs = startedAtMs
    private var firstUpdate = true
    private var index = 0
    private var status = RunStatus.RUNNING
    private var deadline = startedAtMs + phases[0].durationMs
    private var frozenMs = 0L
    private var epoch = 0
    private var markers = markersForPhase()
    private var nextMarker = 0

    fun update(command: RunCommand = RunCommand.TICK): TimelineUpdate {
        val now = nowMs()
        require(now >= lastSeenAtMs) { "Horloge monotone invalide" }
        lastSeenAtMs = now
        val transitions = mutableListOf<TimelineTransition>()
        val discarded = mutableListOf<Pair<Cue, String>>()
        if (firstUpdate) {
            transitions += transition("start", startedAtMs)
            firstUpdate = false
        }

        // Every nominal boundary is recorded, even if a single callback crossed several.
        while (status == RunStatus.RUNNING && now >= deadline && index < phases.lastIndex) {
            while (nextMarker < markers.size) {
                val cue = takeMarker()
                discarded += cue to discardReason(cue, now)
            }
            index++
            deadline += phases[index].durationMs
            markers = markersForPhase()
            nextMarker = 0
            transitions += transition("deadline", deadline - phases[index].durationMs)
        }

        var cue: Cue? = null
        if (status == RunStatus.RUNNING) {
            while (nextMarker < markers.size && deadline - markers[nextMarker].remainingMs <= now) {
                cue?.let { discarded += it to discardReason(it, now) }
                cue = takeMarker()
            }
            if (now >= deadline) {
                cue?.let { discarded += it to discardReason(it, now) }
                status = RunStatus.FINISHED
                transitions += transition("deadline", deadline)
                cue = Cue(CueType.FINISHED, index, 0, deadline, epoch)
            }
        }

        // A control is evaluated after any automatic boundary reached at the same instant.
        when {
            command == RunCommand.PAUSE && status == RunStatus.RUNNING -> {
                frozenMs = deadline - now
                status = RunStatus.PAUSED
                epoch++
                transitions += transition("pause", now)
            }
            command == RunCommand.RESUME && status == RunStatus.PAUSED -> {
                deadline = now + frozenMs
                status = RunStatus.RUNNING
                transitions += transition("resume", now)
            }
            command == RunCommand.CONFIRM_STOP && (status == RunStatus.RUNNING || status == RunStatus.PAUSED) -> {
                if (status == RunStatus.RUNNING) frozenMs = deadline - now
                status = RunStatus.STOPPED
                epoch++
                transitions += transition("stop", now)
            }
        }

        val phase = phases[index]
        val remainingInPhase = when (status) {
            RunStatus.RUNNING -> deadline - now
            RunStatus.FINISHED -> 0
            else -> frozenMs
        }
        val snapshot = TimelineSnapshot(
            status, phase.kind, phase.series, index, epoch,
            deadline.takeIf { status == RunStatus.RUNNING },
            (deadline - (markers.getOrNull(nextMarker)?.remainingMs ?: 0L)).takeIf { status == RunStatus.RUNNING },
            phases.last().endsInPlanAtMs - phase.endsInPlanAtMs + remainingInPhase,
        )
        if (cue != null && !snapshot.isCurrent(cue, now)) {
            discarded += cue to discardReason(cue, now)
            cue = null
        }
        return TimelineUpdate(snapshot, transitions, cue, discarded)
    }

    private fun takeMarker(): Cue {
        val marker = markers[nextMarker++]
        return Cue(marker.type, index, marker.seconds, deadline - marker.remainingMs, epoch)
    }

    private fun discardReason(cue: Cue, now: Long) =
        if (now - cue.atMs > CUE_FRESHNESS_MS) "expired" else "invalidated"

    private fun markersForPhase(): List<Marker> = buildList {
        val phase = phases[index]
        val countdown = when (phase.kind) {
            PhaseKind.PREPARATION -> CueType.PREP_COUNTDOWN
            PhaseKind.WORK -> {
                add(Marker(CueType.WORK_STARTED, phase.durationMs))
                if (index == phases.lastIndex) CueType.FINAL_WORK_COUNTDOWN else CueType.WORK_COUNTDOWN
            }
            PhaseKind.REST -> {
                add(Marker(CueType.REST_STARTED, phase.durationMs))
                CueType.REST_COUNTDOWN
            }
        }
        for (seconds in 3 downTo 1) {
            val remaining = seconds * 1000L
            if (remaining < phase.durationMs || (remaining == phase.durationMs && phase.kind == PhaseKind.PREPARATION)) {
                add(Marker(countdown, remaining, seconds))
            }
        }
    }

    private fun transition(reason: String, atMs: Long) =
        TimelineTransition(reason, status, phases[index].kind, index, atMs)
}
