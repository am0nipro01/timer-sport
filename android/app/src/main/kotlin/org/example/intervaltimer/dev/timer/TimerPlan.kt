package org.example.intervaltimer.dev.timer

import java.util.Collections

internal const val MAX_PLANNED_MS = 86_400_000L
internal const val MAX_SAFE_INTEGER = 9_007_199_254_740_991L

internal data class DurationInput(val hours: Long, val minutes: Long, val seconds: Long) {
    fun toMillis(): Long? {
        if (hours !in 0..23 || minutes !in 0..59 || seconds !in 0..59) return null
        return ((hours * 60 + minutes) * 60 + seconds) * 1000
    }
}

internal data class TimerConfig(
    val series: Long,
    val work: DurationInput,
    val rest: DurationInput,
    val preparation: DurationInput = DurationInput(0, 0, 5),
)

internal enum class TimerStatus(val wire: String) {
    IDLE("idle"), PREPARATION("preparation"), WORK("work"), REST("rest"),
    PAUSED("paused"), FINISHED("finished"), STOPPED("stopped"),
}

internal enum class PhaseKind(val status: TimerStatus) {
    PREPARATION(TimerStatus.PREPARATION), WORK(TimerStatus.WORK), REST(TimerStatus.REST),
}

internal data class Phase(
    val index: Int,
    val kind: PhaseKind,
    val series: Int,
    val startsAtMs: Long,
    val durationMs: Long,
)

internal data class TimerPlan(val series: Int, val plannedMs: Long, val phases: List<Phase>)

internal fun createPlan(config: TimerConfig?): TimerPlan? {
    if (config == null || config.series !in 1..99) return null
    val series = config.series.toInt()
    val preparation = config.preparation.toMillis() ?: return null
    val work = config.work.toMillis()?.takeIf { it > 0 } ?: return null
    val rest = config.rest.toMillis() ?: return null
    val plannedMs = preparation + series * work + (series - 1) * rest
    if (plannedMs > MAX_PLANNED_MS) return null

    val phases = mutableListOf<Phase>()
    var startsAtMs = 0L
    fun add(kind: PhaseKind, round: Int, durationMs: Long) {
        phases += Phase(phases.size, kind, round, startsAtMs, durationMs)
        startsAtMs += durationMs
    }
    if (preparation > 0) add(PhaseKind.PREPARATION, 1, preparation)
    for (round in 1..series) {
        add(PhaseKind.WORK, round, work)
        if (round < series && rest > 0) add(PhaseKind.REST, round, rest)
    }
    return TimerPlan(series, plannedMs, Collections.unmodifiableList(phases))
}
