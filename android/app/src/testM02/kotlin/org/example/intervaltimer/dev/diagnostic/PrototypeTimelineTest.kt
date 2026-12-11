package org.example.intervaltimer.dev.diagnostic

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PrototypeTimelineTest {
    private class Clock(var at: Long = 0) {
        fun now() = at
    }

    private val twoRounds = PrototypeScenario(3000, 1000, 1000, 2)

    @Test
    fun shortScenarioKeepsAllOneSecondPhasesAndEndsWithoutRest() {
        val clock = Clock(100)
        val timeline = PrototypeTimeline(PrototypeScenario.short, clock::now)
        val transitions = mutableListOf<TimelineTransition>()
        val cues = mutableListOf<Cue>()
        var update = timeline.update()
        while (true) {
            transitions += update.transitions
            update.signal?.let(cues::add)
            assertTrue(update.discarded.isEmpty())
            clock.at = update.snapshot.nextWakeAtMs ?: break
            update = timeline.update()
        }

        assertEquals(120, transitions.count { it.reason == "deadline" })
        assertEquals(122_100L, transitions.last().atMs)
        assertEquals(PhaseKind.WORK, transitions.last().kind)
        assertEquals(RunStatus.FINISHED, update.snapshot.status)
        assertEquals(0L, update.snapshot.remainingMs)
        assertEquals(123, cues.size)
        assertEquals(123, cues.map(Cue::id).toSet().size)
        assertEquals(List(3) { CueType.PREP_COUNTDOWN }, cues.take(3).map(Cue::type))
        assertEquals(60, cues.count { it.type == CueType.WORK_STARTED })
        assertEquals(59, cues.count { it.type == CueType.REST_STARTED })
        assertEquals(CueType.FINISHED, cues.last().type)
        assertNull(timeline.update().signal)
    }

    @Test
    fun longScenarioKeepsItsDeadlinesWithInjectedCallbackLateness() {
        val clock = Clock()
        val timeline = PrototypeTimeline(PrototypeScenario.long, clock::now)
        val original = timeline.update()
        var update = original
        val deadlines = mutableListOf<Long>()
        val cues = mutableListOf<Cue>()
        var wakes = 0
        while (true) {
            deadlines += update.transitions.filter { it.reason == "deadline" }.map(TimelineTransition::atMs)
            update.signal?.let(cues::add)
            assertTrue(update.discarded.isEmpty())
            val due = update.snapshot.nextWakeAtMs ?: break
            clock.at = due + listOf(0L, 7L, 49L, 199L, 250L)[wakes++ % 5]
            update = timeline.update()
        }
        assertEquals(List(122) { 5000L + it * 30_000L }, deadlines)
        assertEquals(3_635_000L, deadlines.last())
        assertEquals(488, cues.map(Cue::id).toSet().size)
        assertEquals(3, cues.count { it.type == CueType.FINAL_WORK_COUNTDOWN })
    }

    @Test
    fun catchUpEmitsOnlyCurrentCueAfterCrossingSeveralPhases() {
        val clock = Clock()
        val timeline = PrototypeTimeline(twoRounds, clock::now)
        timeline.update()
        clock.at = 4100
        val late = timeline.update()
        assertEquals(listOf(3000L, 4000L), late.transitions.map(TimelineTransition::atMs))
        assertEquals(5000L, late.snapshot.nextWakeAtMs)
        assertEquals(CueType.REST_STARTED, late.signal?.type)
        assertEquals(listOf("expired", "expired", "expired"), late.discarded.map { it.second })
        assertNull(timeline.update().signal)
    }

    @Test
    fun freshnessIncludes250MillisecondsAndExpiresAt251() {
        for (lag in listOf(250L, 251L)) {
            val clock = Clock()
            val timeline = PrototypeTimeline(twoRounds, clock::now)
            timeline.update()
            clock.at = 3000 + lag
            val update = timeline.update()
            assertEquals(3000L, update.transitions.single().atMs)
            if (lag == 250L) assertEquals(CueType.WORK_STARTED, update.signal?.type)
            else {
                assertNull(update.signal)
                assertEquals("expired", update.discarded.last().second)
            }
        }
    }

    @Test
    fun pauseConsumesTheBoundaryBeforeFreezingAndInvalidatesItsCue() {
        val clock = Clock()
        val timeline = PrototypeTimeline(twoRounds, clock::now)
        val initial = timeline.update()
        val firstCue = initial.signal
        assertNotNull(firstCue)
        clock.at = 3000
        val paused = timeline.update(RunCommand.PAUSE)
        assertEquals(listOf("deadline", "pause"), paused.transitions.map(TimelineTransition::reason))
        assertEquals(RunStatus.PAUSED, paused.snapshot.status)
        assertEquals(PhaseKind.WORK, paused.snapshot.kind)
        assertEquals(3000L, paused.snapshot.remainingMs)
        assertNull(paused.snapshot.nextWakeAtMs)
        assertNull(paused.signal)
        assertFalse(paused.snapshot.isCurrent(checkNotNull(firstCue), clock.at))
        assertEquals("invalidated", paused.discarded.last().second)
        clock.at = 30_000
        val resumed = timeline.update(RunCommand.RESUME)
        assertEquals(31_000L, resumed.snapshot.deadlineMs)
        assertEquals(31_000L, resumed.snapshot.nextWakeAtMs)
        assertNull(resumed.signal)
    }

    @Test
    fun resumeMovesOnlyFutureMarkersAndKeepsTheExactRemainingTime() {
        val clock = Clock()
        val timeline = PrototypeTimeline(twoRounds, clock::now)
        timeline.update()
        clock.at = 750
        assertEquals(5250L, timeline.update(RunCommand.PAUSE).snapshot.remainingMs)
        clock.at = 10_000
        val resumed = timeline.update(RunCommand.RESUME)
        assertEquals(10_250L, resumed.snapshot.nextWakeAtMs)
        assertNull(resumed.signal)
        clock.at = 10_250
        val marker = timeline.update().signal
        assertEquals(CueType.PREP_COUNTDOWN, marker?.type)
        assertEquals(2, marker?.seconds)
        assertEquals(10_250L, marker?.atMs)
    }

    @Test
    fun confirmedStopClearsTheScheduleAndInvalidatesARemainingCue() {
        val clock = Clock()
        val timeline = PrototypeTimeline(twoRounds, clock::now)
        val start = timeline.update()
        clock.at = 15
        val stop = timeline.update(RunCommand.CONFIRM_STOP)
        assertEquals(RunStatus.STOPPED, stop.snapshot.status)
        assertNull(stop.snapshot.nextWakeAtMs)
        assertNull(stop.signal)
        assertFalse(stop.snapshot.isCurrent(checkNotNull(start.signal), clock.at))
        clock.at = 60_000
        assertEquals(stop.snapshot, timeline.update().snapshot)
    }

    @Test
    fun aLateStopLeavesTheNaturalFinishAndItsFreshCueEligible() {
        val clock = Clock()
        val timeline = PrototypeTimeline(twoRounds, clock::now)
        timeline.update()
        clock.at = 6100
        val stop = timeline.update(RunCommand.CONFIRM_STOP)
        assertEquals(RunStatus.FINISHED, stop.snapshot.status)
        assertEquals(CueType.FINISHED, stop.signal?.type)
        val cue = checkNotNull(stop.signal)
        assertTrue(stop.snapshot.isCurrent(cue, 6250))
        assertFalse(stop.snapshot.isCurrent(cue, 6251))
    }

    @Test
    fun anExpiredFinalCueNeverReplaysAndNoCallbackRemainsPlanned() {
        val clock = Clock()
        val timeline = PrototypeTimeline(twoRounds, clock::now)
        timeline.update()
        clock.at = 6251
        val update = timeline.update()
        assertEquals(RunStatus.FINISHED, update.snapshot.status)
        assertEquals("expired", update.discarded.single { it.first.type == CueType.FINISHED }.second)
        assertNull(update.snapshot.nextWakeAtMs)
        assertNull(update.signal)
        assertNull(timeline.update().signal)
    }

    @Test(expected = IllegalArgumentException::class)
    fun rejectsAClockGoingBackwards() {
        val clock = Clock(100)
        val timeline = PrototypeTimeline(twoRounds, clock::now)
        clock.at = 99
        timeline.update()
    }
}
