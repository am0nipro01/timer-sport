package org.example.intervaltimer.dev.runtime

import org.example.intervaltimer.dev.timer.CommandKind
import org.example.intervaltimer.dev.timer.Harness
import org.example.intervaltimer.dev.timer.SignalType
import org.example.intervaltimer.dev.timer.TimerCommand
import org.example.intervaltimer.dev.timer.config
import org.junit.Assert.*
import org.junit.Test

class CuePlaybackTest {
    private class Output : CueOutput {
        val losses = mutableListOf<(Int) -> Unit>()
        var refused = false
        var rejectPlayback = false
        var focusDelay = {}
        var releases = 0
        val played = mutableListOf<SignalType>()
        val stopped = mutableListOf<Int>()
        var closes = 0

        override fun requestFocus(onLoss: (Int) -> Unit): (() -> Unit)? {
            focusDelay()
            if (refused) return null
            losses += onLoss
            return { releases++ }
        }

        override fun play(type: SignalType): Int {
            if (rejectPlayback) return 0
            played += type
            return played.size
        }
        override fun stop(stream: Int) { stopped += stream }
        override fun close() { closes++ }
    }

    private class AudioHarness {
        val engine = Harness()
        val callbacks = Callbacks()
        val output = Output()
        val events = mutableListOf<Pair<String, String>>()
        val player = CuePlayback(output, { engine.clock }, callbacks) { event, data -> events += event to data }
        val cue = engine.start(config(2, 0, 4, 2)).also { player.update(it.snapshot) }.signals.single()

        fun command(kind: CommandKind) {
            val result = engine.engine.dispatch(TimerCommand(kind, 2, 1, observedPhaseIndex = 0))
            player.update(result.snapshot)
        }
    }

    @Test
    fun freshnessIsInclusiveAndDuplicateCannotPlayTwice() {
        val h = AudioHarness()
        h.engine.clock = 250
        assertTrue(h.player.play(h.cue, null))
        assertFalse(h.player.play(h.cue, null))
        assertEquals(listOf(SignalType.WORK_STARTED), h.output.played)
        assertTrue(h.events.last().second.endsWith("reason=duplicate"))
        assertEquals(1, h.callbacks.pending.size)
    }

    @Test
    fun freshnessIsCheckedAgainAfterFocus() {
        val h = AudioHarness()
        h.engine.clock = 250
        h.output.focusDelay = { h.engine.clock++ }
        assertFalse(h.player.play(h.cue, null))
        assertTrue(h.events.last().second.endsWith("reason=expired"))
        assertTrue(h.output.played.isEmpty())
        assertEquals(1, h.output.releases)
        assertTrue(h.callbacks.pending.isEmpty())
    }

    @Test
    fun pauseSkipAndStopInvalidateAndCancelTheCurrentPlayback() {
        for (command in listOf(CommandKind.PAUSE, CommandKind.SKIP, CommandKind.STOP)) {
            val h = AudioHarness()
            assertTrue(h.player.play(h.cue, null))
            h.engine.clock = 20
            val tail = h.callbacks.pending.single()
            h.command(command)
            assertEquals(listOf(1), h.output.stopped)
            assertEquals(1, h.output.releases)
            assertTrue(h.callbacks.pending.isEmpty())
            tail.run()
            assertFalse(h.player.play(h.cue, null))
            assertEquals(1, h.output.played.size)
        }
    }

    @Test
    fun refusedFocusAndRejectedSourceLeaveTimeAndFutureCuesIntact() {
        val h = AudioHarness()
        h.output.refused = true
        assertFalse(h.player.play(h.cue, null))
        assertTrue(h.events.last().second.endsWith("reason=focus_refused"))
        assertFalse(h.player.play(h.cue, null))
        h.engine.clock = 1000
        val firstCountdown = h.engine.engine.refresh()
        h.player.update(firstCountdown.snapshot)
        h.output.refused = false
        h.output.rejectPlayback = true
        assertFalse(h.player.play(firstCountdown.signals.single(), null))
        assertEquals(1, h.output.releases)
        assertTrue(h.events.last().second.endsWith("reason=soundpool_rejected"))

        h.engine.clock = 2000
        val next = h.engine.engine.refresh()
        h.player.update(next.snapshot)
        h.output.rejectPlayback = false
        assertTrue(h.player.play(next.signals.single(), null))
        assertEquals(2_000L, next.snapshot.elapsedActiveMs)
    }

    @Test
    fun focusLossDoesNotReplayAndStaleFocusCallbackCannotStopNewClip() {
        val h = AudioHarness()
        assertTrue(h.player.play(h.cue, null))
        val oldFocus = h.output.losses.single()
        oldFocus(-2)
        assertEquals(listOf(1), h.output.stopped)
        assertFalse(h.player.play(h.cue, null))
        h.engine.clock = 1000
        val next = h.engine.engine.refresh()
        h.player.update(next.snapshot)
        assertTrue(h.player.play(next.signals.single(), null))
        oldFocus(-1)
        assertEquals(listOf(1), h.output.stopped)
        h.output.losses.last()(-1)
        assertEquals(listOf(1, 2), h.output.stopped)
        assertEquals(2, h.output.releases)
    }

    @Test
    fun finalAlarmRemainsOpenForTheWholeClipAndReleasesResourcesOnce() {
        val h = AudioHarness()
        h.engine.clock = 10_000
        val final = h.engine.engine.refresh()
        h.player.update(final.snapshot)
        var completed = 0
        assertTrue(h.player.play(final.signals.single()) { completed++; h.player.close() })
        assertEquals(470L, h.callbacks.pending.single().delay)
        assertEquals(0, h.output.stopped.size)
        assertEquals(0, h.output.closes)
        h.callbacks.fire()
        h.player.close()
        assertEquals(1, completed)
        assertEquals(1, h.output.closes)
        assertEquals(1, h.output.releases)
        assertTrue(h.callbacks.pending.isEmpty())
    }
}
