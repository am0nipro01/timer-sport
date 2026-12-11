package org.example.intervaltimer.dev.runtime

import org.example.intervaltimer.dev.timer.SignalType
import org.example.intervaltimer.dev.timer.TimerSignal
import org.example.intervaltimer.dev.timer.TimerSnapshot
import org.example.intervaltimer.dev.timer.TimerStatus
import org.example.intervaltimer.dev.timer.isSignalCurrent

internal interface CueOutput : AutoCloseable {
    fun requestFocus(onLoss: (Int) -> Unit): (() -> Unit)?
    fun play(type: SignalType): Int
    fun stop(stream: Int)
}

internal class CuePlayback(
    private val output: CueOutput,
    private val nowMs: () -> Long,
    private val scheduling: TimerScheduling,
    private val log: (event: String, fields: String) -> Unit,
) : AutoCloseable {
    private class Playback(val signal: TimerSignal) {
        var releaseFocus: (() -> Unit)? = null
        var stream = 0
        var cancelTail: (() -> Unit)? = null
        var completed: (() -> Unit)? = null
    }

    private val seen = mutableSetOf<String>()
    private var snapshot = TimerSnapshot()
    private var active: Playback? = null
    private var closed = false

    fun update(next: TimerSnapshot) {
        if (next.sessionId != snapshot.sessionId) seen.clear()
        snapshot = next
        val signal = active?.signal ?: return
        val belongsToPhase = if (next.status == TimerStatus.FINISHED) signal.type == SignalType.FINISHED
        else next.deadlineMs != null && signal.phaseIndex == next.phase?.index
        if (!belongsToPhase || signal.sessionId != next.sessionId || signal.signalEpoch != next.signalEpoch) {
            cancel("invalidated")
        }
    }

    fun play(signal: TimerSignal, completed: (() -> Unit)?): Boolean {
        if (closed) return reject(signal, "unavailable")
        if (signal.id in seen) return reject(signal, "duplicate")
        rejection(signal)?.let { return reject(signal, it) }
        seen += signal.id
        cancel("new_cue")
        if (closed) return reject(signal, "unavailable")

        val clip = Playback(signal)
        active = clip
        try {
            val releaseFocus = output.requestFocus { change ->
                if (active === clip) {
                    log("focus_loss", "id=${signal.id} change=$change")
                    cancel("focus_loss")
                }
            }
            if (active !== clip) {
                releaseFocus?.invoke()
                return reject(signal, "focus_lost")
            }
            if (releaseFocus == null) {
                cancel("focus_refused")
                return reject(signal, "focus_refused")
            }
            clip.releaseFocus = releaseFocus
            log("focus_granted", "id=${signal.id}")

            val callAt = nowMs()
            rejection(signal, callAt)?.let {
                cancel(it)
                return reject(signal, it)
            }
            clip.stream = output.play(signal.type)
            if (clip.stream == 0) {
                cancel("soundpool_rejected")
                return reject(signal, "soundpool_rejected")
            }
            log("source_submitted", "id=${signal.id} planned=${signal.scheduledAtMs} call=$callAt " +
                "accepted=${nowMs()} stream=${clip.stream}")
            // SoundPool has no end callback. Wait past the PCM duration before stopping or releasing.
            clip.cancelTail = scheduling.after(signal.type.clipMs + 100) {
                if (active === clip) cancel("clip_budget")
            }
            clip.completed = completed
            return true
        } catch (error: RuntimeException) {
            cancel("audio_error")
            return reject(signal, "audio_error_${error.javaClass.simpleName}")
        }
    }

    fun cancel(reason: String) = end(reason, notify = true)

    private fun end(reason: String, notify: Boolean) {
        val clip = active ?: return
        active = null
        clip.cancelTail?.invoke()
        if (clip.stream != 0) {
            runCatching { output.stop(clip.stream) }.onFailure { log("audio_error", "operation=stop") }
        }
        clip.releaseFocus?.let { release ->
            runCatching(release)
                .onSuccess { log("focus_released", "id=${clip.signal.id} reason=$reason") }
                .onFailure { log("audio_error", "operation=release_focus") }
        }
        if (notify) clip.completed?.invoke()
    }

    override fun close() {
        if (closed) return
        closed = true
        end("closing", notify = false)
        seen.clear()
        output.close()
        log("audio_released", "")
    }

    private fun rejection(signal: TimerSignal, at: Long = nowMs()): String? = when {
        at > signal.scheduledAtMs + signal.validForMs -> "expired"
        !isSignalCurrent(signal, snapshot, at) -> "invalidated"
        else -> null
    }

    private fun reject(signal: TimerSignal, reason: String): Boolean {
        log("source_rejected", "id=${signal.id} planned=${signal.scheduledAtMs} reason=$reason")
        return false
    }
}

private val SignalType.clipMs: Long
    get() = when (this) {
        SignalType.PREP_COUNTDOWN -> 88
        SignalType.WORK_STARTED -> 181
        SignalType.WORK_COUNTDOWN -> 70
        SignalType.REST_STARTED -> 200
        SignalType.REST_COUNTDOWN -> 131
        SignalType.FINAL_WORK_COUNTDOWN -> 140
        SignalType.FINISHED -> 370
    }
