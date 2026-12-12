package org.example.intervaltimer.dev.runtime

import org.example.intervaltimer.dev.timer.CommandKind
import org.example.intervaltimer.dev.timer.CommandResult
import org.example.intervaltimer.dev.timer.MAX_SAFE_INTEGER
import org.example.intervaltimer.dev.timer.TimerCommand
import org.example.intervaltimer.dev.timer.TimerConfig
import org.example.intervaltimer.dev.timer.TimerSnapshot
import org.example.intervaltimer.dev.timer.TimerStatus
import org.example.intervaltimer.dev.timer.createPlan

internal fun interface TimerScheduling {
    fun after(delayMs: Long, callback: () -> Unit): () -> Unit
}

internal data class TimerPublication(
    val authority: String,
    val sequence: Long,
    val snapshot: TimerSnapshot,
    val failure: String? = null,
    val finishUntilElapsedMs: Long? = null,
)

internal data class TimerRequest(
    val authority: String,
    val sessionId: Long?,
    val kind: CommandKind,
    val observedRevision: Long? = null,
    val observedPhaseIndex: Long? = null,
    val config: TimerConfig? = null,
) {
    fun command(id: Long) = TimerCommand(kind, id, sessionId, observedRevision, observedPhaseIndex, config)
}

internal data class TimerReply(val commandId: Long, val result: CommandResult, val state: TimerPublication)

internal class NativeTimerFailure(val code: String, cause: Throwable? = null) : RuntimeException(code, cause)

internal data class NotificationTicket(
    val authority: String,
    val sessionId: Long,
    val signalEpoch: Long,
    val phaseIndex: Int,
    val kind: CommandKind,
) {
    companion object {
        fun from(state: TimerPublication): NotificationTicket? {
            val snapshot = state.snapshot
            val phase = snapshot.phase ?: return null
            val kind = when {
                snapshot.deadlineMs != null -> CommandKind.PAUSE
                snapshot.status == TimerStatus.PAUSED -> CommandKind.RESUME
                else -> return null
            }
            return NotificationTicket(state.authority, checkNotNull(snapshot.sessionId), snapshot.signalEpoch,
                phase.index, kind)
        }
    }
}

/** Process-local mirror and command mailbox. All calls are serialized on the Android main looper. */
internal class TimerHost(private val processId: String, private val scheduling: TimerScheduling) {
    interface ServicePort {
        fun dispatch(command: TimerCommand, source: String): CommandResult
        fun refresh()
        fun refreshNotification() = Unit
    }

    class Start(
        val id: Long,
        val config: TimerConfig,
        val reply: (Result<TimerReply>) -> Unit,
    ) {
        var claimed = false
        var cancelTimeout: (() -> Unit)? = null
    }

    private val observers = mutableSetOf<(TimerPublication) -> Unit>()
    private var service: ServicePort? = null
    private var pending: Start? = null
    private var authorityNumber = 0L
    private var commandId = 0L
    var state = TimerPublication(authority(), 0, TimerSnapshot())
        private set

    fun subscribe(listener: (TimerPublication) -> Unit) { observers += listener }
    fun unsubscribe(listener: (TimerPublication) -> Unit) { observers -= listener }

    fun refreshNotification() { service?.refreshNotification() }

    fun synchronize(): TimerPublication {
        service?.refresh()
        return state
    }

    fun submit(request: TimerRequest, launch: (Long) -> Unit, reply: (Result<TimerReply>) -> Unit) {
        try {
            val id = nextCommandId()
            val active = service
            if (request.authority != state.authority) {
                reply.success(id, CommandResult.WRONG_SESSION)
            } else if (active != null) {
                reply.success(id, active.dispatch(request.command(id), "bridge"))
            } else {
                val rejection = checkStart(request)
                if (rejection != null) {
                    reply.success(id, rejection)
                } else {
                    val start = Start(id, checkNotNull(request.config), reply)
                    pending = start
                    try {
                        start.cancelTimeout = scheduling.after(5_000) {
                            failStart(start, NativeTimerFailure("serviceStartTimeout"))
                        }
                        launch(id)
                    } catch (error: RuntimeException) {
                        failStart(start, NativeTimerFailure("serviceStartFailed", error))
                    }
                }
            }
        } catch (error: RuntimeException) {
            reply(Result.failure(error))
        }
    }

    fun notification(ticket: NotificationTicket): CommandResult {
        val active = service ?: return CommandResult.WRONG_SESSION
        val current = NotificationTicket.from(state)
        if (ticket != current) return if (ticket.authority != state.authority
            || ticket.sessionId != state.snapshot.sessionId) CommandResult.WRONG_SESSION else CommandResult.STALE_COMMAND
        return active.dispatch(TimerCommand(ticket.kind, nextCommandId(), ticket.sessionId), "notification")
    }

    fun claim(id: Long): Start? {
        val start = pending?.takeIf { it.id == id && !it.claimed } ?: return null
        start.claimed = true
        start.cancelTimeout?.invoke()
        start.cancelTimeout = null
        return start
    }

    fun attach(start: Start, port: ServicePort): Boolean {
        if (pending !== start || service != null) return false
        service = port
        authorityNumber++
        return true
    }

    fun publish(port: ServicePort, snapshot: TimerSnapshot, finishUntilElapsedMs: Long? = null) {
        if (service !== port) return
        val authority = authority()
        if (state.authority != authority || state.snapshot !== snapshot) {
            publishState(authority, snapshot, finishUntilElapsedMs = finishUntilElapsedMs)
        }
    }

    fun started(start: Start, result: CommandResult) {
        if (pending !== start) return
        pending = null
        start.reply.success(start.id, result)
    }

    fun failStart(start: Start, failure: NativeTimerFailure) {
        if (pending !== start) return
        pending = null
        start.cancelTimeout?.invoke()
        start.reply(Result.failure(failure))
    }

    fun detach(port: ServicePort, failure: String? = null) {
        if (service !== port) return
        service = null
        if (failure != null) {
            authorityNumber++
            publishState(authority(), TimerSnapshot(), failure)
        }
    }

    private fun checkStart(request: TimerRequest): CommandResult? = when {
        request.sessionId != state.snapshot.sessionId -> CommandResult.WRONG_SESSION
        request.kind != CommandKind.START || pending != null -> CommandResult.UNAVAILABLE
        request.observedRevision != state.snapshot.revision -> CommandResult.STALE_START
        createPlan(request.config) == null -> CommandResult.INVALID_CONFIGURATION
        else -> null
    }

    private fun publishState(
        authority: String,
        snapshot: TimerSnapshot,
        failure: String? = null,
        finishUntilElapsedMs: Long? = null,
    ) {
        val publication = TimerPublication(authority, state.sequence + 1, snapshot, failure)
        state = publication
        // Keep the finish marker out of the replayable state and command replies.
        val live = if (finishUntilElapsedMs == null) publication else publication.copy(
            finishUntilElapsedMs = finishUntilElapsedMs,
        )
        observers.toList().forEach { it(live) }
    }

    private fun authority() = "$processId:$authorityNumber"

    private fun nextCommandId(): Long {
        check(commandId < MAX_SAFE_INTEGER)
        return ++commandId
    }

    private fun ((Result<TimerReply>) -> Unit).success(id: Long, result: CommandResult) =
        invoke(Result.success(TimerReply(id, result, state)))
}
