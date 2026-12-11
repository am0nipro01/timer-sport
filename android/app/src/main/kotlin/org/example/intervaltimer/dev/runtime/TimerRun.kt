package org.example.intervaltimer.dev.runtime

import org.example.intervaltimer.dev.timer.TimerCommand
import org.example.intervaltimer.dev.timer.TimerEngine
import org.example.intervaltimer.dev.timer.TimerUpdate

internal data class TimerWake(val source: String, val scheduledAtMs: Long?, val wokeAtMs: Long)

internal class TimerRun(
    private val nowMs: () -> Long,
    private val scheduling: TimerScheduling,
    private val wakeFailure: (RuntimeException) -> Unit,
    private val publish: (TimerUpdate, TimerWake) -> Unit,
) : AutoCloseable {
    private class Wake(val atMs: Long) { var cancel: (() -> Unit)? = null }

    private val engine = TimerEngine(nowMs)
    private var wake: Wake? = null
    private var closed = false

    fun dispatch(command: TimerCommand, source: String): TimerUpdate =
        update(source) { engine.dispatch(command) }

    fun refresh(): TimerUpdate = update("snapshot", operation = engine::refresh)

    private fun update(source: String, target: Long? = null, operation: () -> TimerUpdate): TimerUpdate {
        check(!closed)
        val wokeAt = nowMs()
        val update = operation()
        publish(update, TimerWake(source, target, wokeAt))
        if (!closed) schedule(update.snapshot.nextWakeAtMs)
        return update
    }

    private fun schedule(atMs: Long?) {
        if (wake?.atMs == atMs) return
        wake?.cancel?.invoke()
        if (atMs == null) {
            wake = null
            return
        }
        val ticket = Wake(atMs)
        wake = ticket
        ticket.cancel = scheduling.after(maxOf(0, atMs - nowMs())) {
            if (wake === ticket) {
                wake = null
                try {
                    update("deadline", atMs, engine::refresh)
                } catch (error: RuntimeException) {
                    wakeFailure(error)
                }
            }
        }
    }

    override fun close() {
        closed = true
        wake?.cancel?.invoke()
        wake = null
    }
}
