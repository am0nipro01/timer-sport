package org.example.intervaltimer.dev.runtime

import org.example.intervaltimer.dev.timer.CommandKind
import org.example.intervaltimer.dev.timer.CommandResult
import org.example.intervaltimer.dev.timer.SignalType
import org.example.intervaltimer.dev.timer.TimerCommand
import org.example.intervaltimer.dev.timer.TimerStatus
import org.example.intervaltimer.dev.timer.config
import org.junit.Assert.*
import org.junit.Test

internal class Callbacks : TimerScheduling {
    class Ticket(val delay: Long, val run: () -> Unit)
    val pending = mutableListOf<Ticket>()

    override fun after(delayMs: Long, callback: () -> Unit): () -> Unit {
        val ticket = Ticket(delayMs, callback)
        pending += ticket
        return { pending.remove(ticket) }
    }

    fun fire(ticket: Ticket = pending.first()) {
        pending.remove(ticket)
        ticket.run()
    }
}

class TimerHostTest {
    private class Harness {
        var clock = 0L
        val callbacks = Callbacks()
        val host = TimerHost("test-process", callbacks)
        val replies = mutableListOf<Result<TimerReply>>()
        val launches = mutableListOf<Long>()

        fun submit(kind: CommandKind, observed: TimerPublication = host.state) {
            host.submit(TimerRequest(observed.authority, observed.snapshot.sessionId, kind,
                observed.snapshot.revision, observed.snapshot.phase?.index?.toLong(), config(2, 0, 4, 4)),
                launches::add, replies::add)
        }

        fun activate(): TimerHost.ServicePort {
            val request = checkNotNull(host.claim(launches.last()))
            val port = object : TimerHost.ServicePort {
                val run = TimerRun({ clock }, callbacks, { throw it }) { update, _ ->
                    val finish = update.signals.find { it.type == SignalType.FINISHED }
                    host.publish(this, update.snapshot, finish?.let { it.scheduledAtMs + it.validForMs })
                }
                override fun dispatch(command: TimerCommand, source: String): CommandResult =
                    checkNotNull(run.dispatch(command, source).commandResult)
                override fun refresh() { run.refresh() }
            }
            assertTrue(host.attach(request, port))
            host.started(request, port.dispatch(TimerCommand(CommandKind.START, request.id, null, 0,
                config = request.config), "start"))
            return port
        }

        fun reply() = replies.last().getOrThrow()
    }

    @Test
    fun onlyOneLaunchWhilePreloadingAndOnlyOneClaim() {
        val h = Harness()
        h.submit(CommandKind.START)
        h.submit(CommandKind.START)
        assertEquals(CommandResult.UNAVAILABLE, h.reply().result)
        assertEquals(listOf(1L), h.launches)
        h.activate()
        assertNull(h.host.claim(1))
        assertEquals(CommandResult.APPLIED, h.reply().result)
        assertEquals(1L, h.reply().state.snapshot.sessionId)
        assertEquals(1, h.callbacks.pending.size)
        h.submit(CommandKind.START)
        assertEquals(CommandResult.UNAVAILABLE, h.reply().result)
        assertEquals(3L, h.reply().commandId)
    }

    @Test
    fun launchFailureAndMissingDeliveryClearMailboxForRetry() {
        val h = Harness()
        val state = h.host.state
        val request = TimerRequest(state.authority, null, CommandKind.START, 0, config = config(1, 0, 1, 0))
        h.host.submit(request, { throw IllegalStateException("Start refused") }, h.replies::add)
        assertEquals("serviceStartFailed", (h.replies.last().exceptionOrNull() as NativeTimerFailure).code)
        assertTrue(h.callbacks.pending.isEmpty())
        assertNull(h.host.claim(1))
        h.submit(CommandKind.START)
        h.callbacks.fire()
        assertEquals("serviceStartTimeout", (h.replies.last().exceptionOrNull() as NativeTimerFailure).code)
        assertNull(h.host.claim(2))
        h.submit(CommandKind.START)
        h.activate()
        assertEquals(3L, h.reply().state.snapshot.sessionId)
    }

    @Test
    fun audioPreloadFailureLeavesPreviousSnapshotAndNoService() {
        val h = Harness()
        h.submit(CommandKind.START)
        val start = checkNotNull(h.host.claim(1))
        h.host.failStart(start, NativeTimerFailure("audioLoadFailed"))
        assertEquals("audioLoadFailed", (h.replies.last().exceptionOrNull() as NativeTimerFailure).code)
        assertEquals(TimerStatus.IDLE, h.host.synchronize().snapshot.status)
        assertTrue(h.callbacks.pending.isEmpty())
        h.submit(CommandKind.START)
        h.activate()
        assertEquals(CommandResult.APPLIED, h.reply().result)
    }

    @Test
    fun sameArbiterForNotificationAndBridgeAndAUsedTicketCannotApplyAfterResume() {
        val h = Harness()
        h.submit(CommandKind.START)
        h.activate()
        val pause = NotificationTicket.from(h.host.state)!!
        h.clock = 200
        assertEquals(CommandResult.APPLIED, h.host.notification(pause))
        assertEquals(TimerStatus.PAUSED, h.host.state.snapshot.status)
        assertEquals(CommandResult.STALE_COMMAND, h.host.notification(pause))
        val resume = NotificationTicket.from(h.host.state)!!
        h.submit(CommandKind.RESUME)
        assertEquals(3L, h.reply().commandId)
        assertEquals(CommandResult.APPLIED, h.reply().result)
        assertEquals(CommandResult.STALE_COMMAND, h.host.notification(pause))
        assertEquals(CommandResult.STALE_COMMAND, h.host.notification(resume))
        h.submit(CommandKind.PAUSE)
        assertEquals(4L, h.reply().commandId)
        assertEquals(3_800L, h.host.state.snapshot.phaseRemainingMs)
    }

    @Test
    fun notificationAtBoundaryPausesTheReachedPhase() {
        val h = Harness()
        h.submit(CommandKind.START)
        h.activate()
        val pause = NotificationTicket.from(h.host.state)!!
        h.clock = 4_000
        assertEquals(CommandResult.APPLIED, h.host.notification(pause))
        val paused = h.host.state.snapshot
        assertEquals(TimerStatus.PAUSED, paused.status)
        assertEquals(1, paused.phase?.index)
        assertEquals(4_000L, paused.phaseRemainingMs)
        assertEquals(1L, paused.signalEpoch)
    }

    @Test
    fun previousServiceAndNotificationCannotChangeNewSession() {
        val h = Harness()
        h.submit(CommandKind.START)
        val oldPort = h.activate()
        val old = h.host.state
        val oldAction = NotificationTicket.from(old)!!
        h.submit(CommandKind.STOP)
        val terminal = h.host.state
        h.host.detach(oldPort)
        assertSame(terminal, h.host.synchronize())
        h.submit(CommandKind.START)
        h.activate()
        val fresh = h.host.state
        assertEquals(1L, fresh.snapshot.revision)
        assertTrue(fresh.sequence > terminal.sequence)
        assertNotEquals(old.authority, fresh.authority)
        assertEquals(CommandResult.WRONG_SESSION, h.host.notification(oldAction))
        h.submit(CommandKind.STOP, old)
        assertEquals(CommandResult.WRONG_SESSION, h.reply().result)
        h.host.publish(oldPort, old.snapshot)
        assertSame(fresh, h.host.synchronize())
    }

    @Test
    fun reconnectReadsInOrderAndUnexpectedDestructionReturnsIdleWithAnError() {
        val h = Harness()
        h.submit(CommandKind.START)
        val port = h.activate()
        val old = h.host.state
        h.clock += 350
        val observed = mutableListOf<TimerPublication>()
        val listener: (TimerPublication) -> Unit = { observed += it }
        h.host.subscribe(listener)
        val current = h.host.synchronize()
        assertEquals(listOf(current), observed)
        assertEquals(3_650L, current.snapshot.phaseRemainingMs)
        h.host.detach(port, "serviceInterrupted")
        assertEquals("serviceInterrupted", observed.last().failure)
        assertEquals(TimerStatus.IDLE, observed.last().snapshot.status)
        assertNotEquals(old.authority, observed.last().authority)
        h.host.unsubscribe(listener)
        h.submit(CommandKind.START)
        h.activate()
        assertEquals(2, observed.size)
    }

    @Test
    fun finishMarkerIsPublishedOnceAndNeverStoredInTheMirror() {
        val h = Harness()
        val observed = mutableListOf<TimerPublication>()
        h.host.subscribe { observed += it }
        h.submit(CommandKind.START)
        val port = h.activate()
        h.clock = 12_000
        val finished = h.host.synchronize()
        assertEquals(TimerStatus.FINISHED, finished.snapshot.status)
        assertEquals(finished.sequence, observed.last().sequence)
        assertEquals(12_250L, observed.last().finishUntilElapsedMs)
        assertNull(finished.finishUntilElapsedMs)
        assertEquals(1, observed.count { it.finishUntilElapsedMs != null })
        h.host.detach(port)
        assertSame(finished, h.host.synchronize())
    }

    @Test
    fun wakeupBelongsToOneScheduleAndCannotFireAfterStopOrClose() {
        var now = 0L
        val callbacks = Callbacks()
        val updates = mutableListOf<TimerStatus>()
        val run = TimerRun({ now }, callbacks, { throw it }) { update, _ -> updates += update.snapshot.status }
        run.dispatch(TimerCommand(CommandKind.START, 1, null, 0, config = config(2, 0, 4, 4)), "start")
        val obsolete = callbacks.pending.single()
        now = 200
        run.refresh()
        assertSame(obsolete, callbacks.pending.single())
        run.dispatch(TimerCommand(CommandKind.PAUSE, 2, 1), "notification")
        assertTrue(callbacks.pending.isEmpty())
        obsolete.run()
        assertEquals(TimerStatus.PAUSED, updates.last())
        now = 10_000
        run.dispatch(TimerCommand(CommandKind.RESUME, 3, 1), "bridge")
        val resumed = callbacks.pending.single()
        assertEquals(800L, resumed.delay)
        run.close()
        resumed.run()
        assertTrue(callbacks.pending.isEmpty())
        assertEquals(4, updates.size)
    }

    @Test
    fun runtimeWakeFailureReleasesTheSchedule() {
        val callbacks = Callbacks()
        var now = 0L
        var issue: RuntimeException? = null
        lateinit var run: TimerRun
        run = TimerRun({ now }, callbacks, {
            issue = it
            run.close()
        }) { _, wake ->
            if (wake.source == "deadline") throw IllegalStateException("test failure")
        }
        run.dispatch(TimerCommand(CommandKind.START, 1, null, 0, config = config(1, 0, 1, 0)), "start")
        now = callbacks.pending.single().delay
        callbacks.fire()
        assertEquals("test failure", issue?.message)
        assertTrue(callbacks.pending.isEmpty())
    }
}
