package org.example.intervaltimer.dev.timer

import org.junit.Assert.*
import org.junit.Test

class TimerInvariantsTest {
    @Test
    fun replaysAll256ConfigurationsWithM01SeedAndOperationOrder() {
        var randomState = 0x4d3031
        fun randomInt(): Int {
            // Int overflow and unsigned shift reproduce Math.imul and >>> in the M01 bank.
            randomState = randomState * 1664525 + 1013904223
            return randomState ushr 8
        }

        val actions = listOf(null, CommandKind.PAUSE, CommandKind.RESUME, CommandKind.SKIP, CommandKind.SKIP,
            CommandKind.SKIP, CommandKind.PAUSE)
        var scenarios = 0
        var operations = 0
        for (series in listOf(1L, 2L, 7L, 99L))
        for (prep in listOf(0L, 1L, 3L, 5L))
        for (work in listOf(1L, 2L, 3L, 6L))
        for (rest in listOf(0L, 1L, 3L, 6L)) {
            val h = Harness()
            val initial = h.start(config(series, prep, work, rest))
            assertEquals(CommandResult.APPLIED, initial.commandResult)
            val phases = initial.snapshot.plan!!.phases
            assertEquals(PhaseKind.WORK, phases.last().kind)
            assertEquals(series, phases.count { it.kind == PhaseKind.WORK }.toLong())
            assertEquals(if (rest == 0L) 0 else series - 1, phases.count { it.kind == PhaseKind.REST }.toLong())
            val seen = initial.signals.map(TimerSignal::id).toMutableSet()
            var id = 1L
            scenarios++
            fun check(delay: Long, kind: CommandKind?, observedPhase: Long? = null, session: Long = 1) {
                val before = h.engine.getSnapshot()
                h.clock += delay
                val result = if (kind == null) h.engine.refresh()
                else h.engine.dispatch(TimerCommand(kind, ++id, session, observedPhaseIndex = observedPhase))
                operations++
                assertInvariants(before, result, h.clock, seen, "configuration $scenarios, opération $operations")
            }
            repeat(96) {
                val phase = h.engine.getSnapshot().phase?.index?.toLong() ?: 0
                val action = randomInt() % 7
                val delay = randomInt() % 4100
                check(delay.toLong(), actions[action], phase + if (action == 5) 1 else 0,
                    if (action == 6) 99 else 1)
            }
            check(0, CommandKind.RESUME)
            if (scenarios % 2 == 0) {
                check(h.engine.getSnapshot().remainingMs + 251, null)
                assertEquals(TimerStatus.FINISHED, h.engine.getSnapshot().status)
            } else {
                check(0, CommandKind.STOP)
                assertTrue(h.engine.getSnapshot().status in listOf(TimerStatus.FINISHED, TimerStatus.STOPPED))
            }
            check(1000, CommandKind.SKIP, 0)
        }

        assertEquals(256, scenarios)
        assertEquals(25_344, operations)
    }

    private fun assertInvariants(
        before: TimerSnapshot, result: TimerUpdate, now: Long, seen: MutableSet<String>, context: String,
    ) {
        val after = result.snapshot
        assertTrue(context, listOf(after.phaseRemainingMs, after.elapsedActiveMs, after.skippedMs, after.remainingMs)
            .all { it >= 0 })
        assertEquals(context, after.plannedMs, after.elapsedActiveMs + after.skippedMs + after.remainingMs)
        assertEquals(context, after.elapsedActiveMs + after.skippedMs, after.progressMs)
        assertTrue(context, after.progressMs in before.progressMs..after.plannedMs)
        assertTrue(context, after.elapsedActiveMs >= before.elapsedActiveMs)
        assertEquals(context, before.revision + if (before === after) 0 else 1, after.revision)
        after.phase?.let { phase ->
            assertTrue(context, after.phaseRemainingMs in 1..phase.durationMs)
            assertEquals(context, phase.startsAtMs + phase.durationMs - after.phaseRemainingMs, after.progressMs)
            assertEquals(context, after.status != TimerStatus.STOPPED &&
                (phase.kind == PhaseKind.PREPARATION || phase.series < after.plan!!.series), after.canSkip)
        }
        after.deadlineMs?.let { deadline ->
            assertEquals(context, deadline - now, after.phaseRemainingMs)
            assertTrue(context, after.nextWakeAtMs!! in (now + 1)..deadline)
        }
        if (after.status == TimerStatus.FINISHED) assertEquals(context, 0L, after.remainingMs)
        if (before.status in listOf(TimerStatus.FINISHED, TimerStatus.STOPPED)) {
            assertSame(context, before, after)
            assertTrue(context, result.transitions.isEmpty())
        }
        var phase = before.phase
        for (transition in result.transitions) {
            val destination = transition.phaseIndex?.let { after.plan!!.phases[it] }
            when (transition.cause) {
                "deadline" -> {
                    val previous = checkNotNull(phase)
                    if (destination == null) {
                        assertEquals(context, after.plan!!.phases.lastIndex, previous.index)
                        assertEquals(context, TimerStatus.FINISHED, transition.status)
                    } else assertEquals(context, previous.index + 1, destination.index)
                }
                "skip" -> {
                    val previous = checkNotNull(phase)
                    val target = checkNotNull(destination)
                    assertEquals(context, 1, result.transitions.size)
                    assertEquals(context, PhaseKind.WORK, target.kind)
                    assertEquals(context, if (previous.kind == PhaseKind.PREPARATION) 1 else previous.series + 1,
                        target.series)
                }
                else -> assertEquals(context, phase, destination)
            }
            phase = destination
        }
        assertTrue(context, result.signals.size <= 1)
        if (after.status in listOf(TimerStatus.PAUSED, TimerStatus.STOPPED)) {
            assertTrue(context, result.signals.isEmpty())
        }
        for (signal in result.signals) {
            assertTrue(context, seen.add(signal.id))
            assertEquals(context, after.revision, signal.revision)
            assertTrue(context, isSignalCurrent(signal, after, now))
        }
    }
}
