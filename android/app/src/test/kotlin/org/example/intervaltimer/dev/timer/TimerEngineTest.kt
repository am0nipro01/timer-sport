package org.example.intervaltimer.dev.timer

import org.junit.Assert.*
import org.junit.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

internal fun config(series: Long, prep: Long, work: Long, rest: Long) =
    TimerConfig(series, duration(work), duration(rest), duration(prep))

private fun duration(seconds: Long) = DurationInput(seconds / 3600, seconds / 60 % 60, seconds % 60)

internal class Harness(var clock: Long = 0) {
    var reads = 0
    val engine = TimerEngine { reads++; clock }

    fun start(config: TimerConfig, id: Long = 1): TimerUpdate {
        val state = engine.getSnapshot()
        return engine.dispatch(TimerCommand(CommandKind.START, id, state.sessionId, state.revision, config = config))
    }
}

class TimerEngineTest {
    @Test
    fun limitsAndOverflow() {
        val longest = DurationInput(23, 59, 59)
        val one = duration(1)
        val zero = duration(0)
        val base = TimerConfig(1, one, longest)
        assertEquals(6_000L, createPlan(base)!!.plannedMs)
        assertEquals(86_400_000L, createPlan(TimerConfig(1, one, longest, longest))!!.plannedMs)
        assertEquals(86_399_000L, createPlan(TimerConfig(1, longest, longest, zero))!!.plannedMs)
        val invalid = listOf(
            base.copy(series = 0), base.copy(series = 100), base.copy(series = Long.MAX_VALUE),
            base.copy(work = zero), base.copy(work = DurationInput(Long.MAX_VALUE, 0, 0)),
            base.copy(work = DurationInput(24, 0, 0)), base.copy(work = DurationInput(0, 60, 0)),
            base.copy(work = DurationInput(0, 0, 60)), base.copy(work = DurationInput(0, 0, -1)),
            base.copy(rest = DurationInput(0, Long.MIN_VALUE, 0)),
            TimerConfig(99, longest, longest, longest),
        )
        for (candidate in invalid) {
            assertNull(createPlan(candidate))
            assertEquals(CommandResult.INVALID_CONFIGURATION, Harness().start(candidate).commandResult)
        }
    }

    @Test
    fun monotonicLongClockAndPureSnapshot() {
        val h = Harness(850)
        val origin = h.engine.getSnapshot()
        assertEquals(TimerStatus.IDLE, origin.status)
        assertEquals(0, h.reads)
        val initial = h.start(config(1, 0, 2, 0)).snapshot
        assertEquals(1, h.reads)
        assertEquals(2_850L, initial.deadlineMs)
        for (rejected in listOf(-1L, 849L, MAX_SAFE_INTEGER, Long.MAX_VALUE)) {
            h.clock = rejected
            assertThrows(IllegalArgumentException::class.java) { h.engine.refresh() }
            assertSame(initial, h.engine.getSnapshot())
        }
        h.clock = 1_450L
        assertEquals(600L, h.engine.refresh().snapshot.elapsedActiveMs)
        assertEquals(6, h.reads)

        val clockLimit = MAX_SAFE_INTEGER - MAX_PLANNED_MS - SIGNAL_VALID_FOR_MS
        val limit = Harness(clockLimit)
        val plan = TimerConfig(1, duration(1), duration(0), DurationInput(23, 59, 59))
        assertEquals(CommandResult.APPLIED, limit.start(plan, MAX_SAFE_INTEGER).commandResult)
        assertEquals(MAX_SAFE_INTEGER, limit.engine.getSnapshot().sessionId)
        assertThrows(IllegalArgumentException::class.java) { Harness(clockLimit + 1).start(plan) }
    }

    @Test
    fun longWorkoutKeepsAllAbsoluteDeadlines() {
        val fourHours = listOf(4_000L, 3_600_000L, 1_000L, 3_600_000L, 1_000L, 3_600_000L, 1_000L, 3_600_000L)
        verifyDeadlines(config(4, 4, 3600, 1), fourHours)
    }

    @Test
    fun twentyFourHoursAndNinetyNineRoundsKeepAllAbsoluteDeadlines() {
        val expected = listOf(6_000L) + List(98) { listOf(840_000L, 33_000L) }.flatten() + 840_000L
        assertEquals(86_400_000L, expected.sum())
        verifyDeadlines(config(99, 6, 840, 33), expected)
    }

    private fun verifyDeadlines(config: TimerConfig, durations: List<Long>) {
        val h = Harness(637)
        val initial = h.start(config)
        assertEquals(durations.size, initial.snapshot.plan!!.phases.size)
        var at = h.clock
        for ((index, duration) in durations.withIndex()) {
            at += duration
            assertEquals(at, h.engine.getSnapshot().deadlineMs)
            h.clock = at - 1
            val before = h.engine.refresh()
            assertEquals(1L, before.snapshot.phaseRemainingMs)
            assertEquals(1L, before.snapshot.phaseRemainingSeconds)
            assertTrue(before.transitions.isEmpty())
            h.clock = at + listOf(0L, 13L, 249L, 425L)[index % 4]
            val transition = h.engine.refresh().transitions.single()
            assertEquals("deadline", transition.cause)
            assertEquals(at, transition.atMs)
            assertEquals((index + 1).takeIf { it < durations.size }, transition.phaseIndex)
        }
        val finished = h.engine.getSnapshot()
        assertEquals(TimerStatus.FINISHED, finished.status)
        assertEquals(durations.sum(), finished.elapsedActiveMs)
        assertEquals(0L, finished.remainingMs)
    }

    @Test
    fun idempotentCommandAndWrongSessionDoNotConsumeAValidId() {
        val h = Harness()
        val initial = h.start(config(1, 0, 4, 0))
        val pause = TimerCommand(CommandKind.PAUSE, 2, 1)
        for (invalid in listOf(null, pause.copy(commandId = 0), pause.copy(commandId = Long.MAX_VALUE),
            pause.copy(kind = null), pause.copy(kind = CommandKind.SKIP, observedPhaseIndex = -1))) {
            val update = h.engine.dispatch(invalid)
            assertEquals(CommandResult.INVALID_COMMAND, update.commandResult)
            assertSame(initial.snapshot, update.snapshot)
        }
        assertEquals(CommandResult.WRONG_SESSION, h.engine.dispatch(pause.copy(sessionId = 99)).commandResult)
        assertEquals(CommandResult.APPLIED, h.engine.dispatch(pause).commandResult)
        assertEquals(CommandResult.STALE_COMMAND, h.engine.dispatch(pause).commandResult)
    }

    @Test
    fun simultaneousCommandsAreAtomic() {
        val h = Harness()
        h.start(config(4, 0, 4, 4))
        h.clock = 4_000
        val executor = Executors.newFixedThreadPool(2)
        val go = CountDownLatch(1)
        try {
            val futures = (2L..3L).map { id ->
                executor.submit<TimerUpdate> {
                    go.await()
                    h.engine.dispatch(TimerCommand(CommandKind.SKIP, id, 1, observedPhaseIndex = 0))
                }
            }
            go.countDown()
            val updates = futures.map { it.get(3, TimeUnit.SECONDS) }
            assertTrue(updates.all { it.commandResult in listOf(CommandResult.STALE_PHASE, CommandResult.STALE_COMMAND) })
            assertEquals(1, updates.sumOf { it.transitions.size })
            val after = h.engine.getSnapshot()
            assertEquals(TimerStatus.REST, after.status)
            assertEquals(1, after.phase?.series)
        } finally {
            executor.shutdownNow()
        }
    }

    @Test
    fun exposedStateIsImmutableAndPastPublicationsAreStable() {
        val h = Harness()
        val initial = h.start(config(2, 0, 4, 4))
        val phases = initial.snapshot.plan!!.phases
        assertThrows(UnsupportedOperationException::class.java) { (phases as MutableList).removeAt(0) }
        assertThrows(UnsupportedOperationException::class.java) { (initial.transitions as MutableList).clear() }
        h.clock = 4_000
        assertEquals(PhaseKind.REST, h.engine.refresh().snapshot.phase?.kind)
        assertEquals(0L, initial.snapshot.elapsedActiveMs)
        assertEquals(TimerStatus.WORK, initial.snapshot.status)
    }

    @Test
    fun repeatedPauseResumeOnlyMovesRemainingDeadlinesAndDoesNotReplay() {
        val h = Harness(10)
        val first = h.start(config(1, 0, 4, 0)).signals.single()
        for (index in 0L..4L) {
            h.clock += 50
            val paused = h.engine.dispatch(TimerCommand(CommandKind.PAUSE, 2 + index * 2, 1))
            assertEquals(4_000L - (index + 1) * 50, paused.snapshot.phaseRemainingMs)
            assertFalse(isSignalCurrent(first, paused.snapshot, h.clock))
            h.clock += 900
            val resumed = h.engine.dispatch(TimerCommand(CommandKind.RESUME, 3 + index * 2, 1))
            assertEquals(h.clock + paused.snapshot.phaseRemainingMs, resumed.snapshot.deadlineMs)
            assertTrue(resumed.signals.isEmpty())
        }
    }

    @Test
    fun overdueMarkersAreMeasuredWithoutBurst() {
        val h = Harness()
        h.start(config(2, 3, 1, 1))
        h.clock = 4_100
        val late = h.engine.refresh()
        assertEquals(listOf(3_000L, 4_000L), late.transitions.map { it.atMs })
        assertEquals("1:2:restStarted:0", late.signals.single().id)
        assertEquals(3, late.discarded.count { it.reason == "expired" })
        assertTrue(h.engine.refresh().signals.isEmpty())
    }
}
