package org.example.intervaltimer.dev.timer

internal const val SIGNAL_VALID_FOR_MS = 250L

internal enum class SignalType(val wire: String) {
    PREP_COUNTDOWN("prepCountdown"),
    WORK_STARTED("workStarted"),
    WORK_COUNTDOWN("workCountdown"),
    REST_STARTED("restStarted"),
    REST_COUNTDOWN("restCountdown"),
    FINAL_WORK_COUNTDOWN("finalWorkCountdown"),
    FINISHED("finished"),
}

internal data class SignalMarker(val type: SignalType, val remainingMs: Long, val countdownSeconds: Int? = null)

internal data class TimerSignal(
    val sessionId: Long,
    val revision: Long,
    val signalEpoch: Long,
    val phaseIndex: Int,
    val type: SignalType,
    val countdownSeconds: Int?,
    val scheduledAtMs: Long,
    val validForMs: Long = SIGNAL_VALID_FOR_MS,
) {
    val id get() = "$sessionId:$phaseIndex:${type.wire}:${countdownSeconds ?: 0}"
}

internal data class DiscardedSignal(val signal: TimerSignal, val reason: String)

internal fun phaseMarkers(phase: Phase, final: Boolean): List<SignalMarker> = buildList {
    val countdown = when (phase.kind) {
        PhaseKind.PREPARATION -> SignalType.PREP_COUNTDOWN
        PhaseKind.WORK -> {
            add(SignalMarker(SignalType.WORK_STARTED, phase.durationMs))
            if (final) SignalType.FINAL_WORK_COUNTDOWN else SignalType.WORK_COUNTDOWN
        }
        PhaseKind.REST -> {
            add(SignalMarker(SignalType.REST_STARTED, phase.durationMs))
            SignalType.REST_COUNTDOWN
        }
    }
    for (seconds in 3 downTo 1) {
        val remainingMs = seconds * 1000L
        if (remainingMs < phase.durationMs ||
            (remainingMs == phase.durationMs && phase.kind == PhaseKind.PREPARATION)) {
            add(SignalMarker(countdown, remainingMs, seconds))
        }
    }
}

internal fun isSignalCurrent(signal: TimerSignal, snapshot: TimerSnapshot, nowMs: Long): Boolean {
    if (nowMs !in -MAX_SAFE_INTEGER..MAX_SAFE_INTEGER
        || signal.sessionId != snapshot.sessionId || signal.signalEpoch != snapshot.signalEpoch
        || signal.revision > snapshot.revision
        || nowMs !in signal.scheduledAtMs..(signal.scheduledAtMs + signal.validForMs)) return false
    return if (signal.type == SignalType.FINISHED) {
        snapshot.status == TimerStatus.FINISHED && snapshot.plan?.phases?.size == signal.phaseIndex + 1
    } else {
        snapshot.deadlineMs != null && nowMs < snapshot.deadlineMs && snapshot.phase?.index == signal.phaseIndex
    }
}
