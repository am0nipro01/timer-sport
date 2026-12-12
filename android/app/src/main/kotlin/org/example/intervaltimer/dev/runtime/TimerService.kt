package org.example.intervaltimer.dev.runtime

import android.app.KeyguardManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import org.example.intervaltimer.dev.BuildConfig
import org.example.intervaltimer.dev.timer.CommandKind
import org.example.intervaltimer.dev.timer.CommandResult
import org.example.intervaltimer.dev.timer.SignalType
import org.example.intervaltimer.dev.timer.TimerCommand
import org.example.intervaltimer.dev.timer.TimerStatus
import org.example.intervaltimer.dev.timer.TimerUpdate
import java.util.UUID

internal object TimerRuntime {
    val main = Handler(Looper.getMainLooper())
    val scheduling = TimerScheduling { delay, task ->
        val callback = Runnable(task)
        check(main.postDelayed(callback, delay))
        val cancel: () -> Unit = { main.removeCallbacks(callback) }
        cancel
    }
    val host = TimerHost(UUID.randomUUID().toString(), scheduling)
}

internal class TimerService : Service(), TimerHost.ServicePort {
    private val host get() = TimerRuntime.host
    private val now = SystemClock::elapsedRealtime
    private val power by lazy { getSystemService(PowerManager::class.java) }
    private val keyguard by lazy { getSystemService(KeyguardManager::class.java) }
    private val notification by lazy { TimerNotification(this) }
    private var start: TimerHost.Start? = null
    private var startId = 0
    private var run: TimerRun? = null
    private var player: CuePlayback? = null
    private var cancelLoadTimeout: (() -> Unit)? = null
    private var foreground = false
    private var cpu: PowerManager.WakeLock? = null
    private var cpuAcquiredMs = 0L
    private var cpuBudgetMs = 0L
    private var cpuHeldTotalMs = 0L
    private var sessionId: Long? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, id: Int): Int {
        startId = id
        if (start == null && run == null) {
            val request = intent?.takeIf { it.action == START }?.getLongExtra(TOKEN, 0)?.let(host::claim)
            if (request == null) stopSelfResult(id) else prepare(request)
        }
        return START_NOT_STICKY
    }

    private fun prepare(request: TimerHost.Start) {
        start = request
        sessionId = request.id
        cpuHeldTotalMs = 0
        try {
            val first = notification.setup()
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(TimerNotification.ID, first, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(TimerNotification.ID, first)
            }
            foreground = true
            event("foreground", "cpu_option=${BuildConfig.TIMER_CPU_LOCK} notifications=${notification.enabled()}")
            sampleBattery("start")
        } catch (error: RuntimeException) {
            release(NativeTimerFailure("serviceStartFailed", error))
            return
        }

        try {
            val output = AndroidCueOutput(this, TimerRuntime.main)
            val audio = CuePlayback(output, now, TimerRuntime.scheduling) { type, data -> event(type, data) }
            player = audio
            cancelLoadTimeout = TimerRuntime.scheduling.after(7_000) {
                release(NativeTimerFailure("audioLoadTimeout"))
            }
            output.load(onRouteLost = { audio.cancel("output_removed") }) { loaded ->
                if (start !== request) return@load
                if (loaded) activate(request) else release(NativeTimerFailure("audioLoadFailed"))
            }
        } catch (error: RuntimeException) {
            release(NativeTimerFailure("audioLoadFailed", error))
        }
    }

    private fun activate(request: TimerHost.Start) {
        cancelLoadTimeout?.invoke()
        cancelLoadTimeout = null
        if (!host.attach(request, this)) {
            release(NativeTimerFailure("serviceStartFailed"))
            return
        }
        run = TimerRun(now, TimerRuntime.scheduling, { release(NativeTimerFailure("serviceFailed", it)) }, ::process)
        try {
            val result = dispatch(TimerCommand(CommandKind.START, request.id, null, 0, config = request.config),
                "start")
            start = null
            host.started(request, result)
        } catch (_: NativeTimerFailure) {
            // dispatch and the pending mailbox already released the failed start.
        }
    }

    override fun dispatch(command: TimerCommand, source: String): CommandResult = guarded {
        val result = checkNotNull(run).dispatch(command, source)
        checkNotNull(result.commandResult).also {
            event("command", "source=$source id=${command.commandId} kind=${command.kind?.wire} result=${it.wire}", result.snapshot.sessionId)
        }
    }

    override fun refresh() { guarded { run?.refresh() } }

    override fun refreshNotification() {
        if (foreground) {
            runCatching { notification.update(host.state) }
                .onFailure { Log.w(TAG, "Notification refresh failed", it) }
        }
    }

    private fun process(update: TimerUpdate, wake: TimerWake) {
        val snapshot = update.snapshot
        sessionId = snapshot.sessionId
        val finish = update.signals.find { it.type == SignalType.FINISHED }
        host.publish(this, snapshot, finish?.let { it.scheduledAtMs + it.validForMs })
        val published = now()
        if (wake.scheduledAtMs != null) {
            event("callback", "wake=${wake.scheduledAtMs} callback=${wake.wokeAtMs} " +
                "elapsed_minus_uptime=${published - SystemClock.uptimeMillis()}")
        }
        for (transition in update.transitions) {
            event("transition", "trigger=${wake.source} reason=${transition.cause} state=${transition.status.wire} " +
                "phase=${transition.phaseIndex} planned=${transition.atMs} callback=${wake.wokeAtMs} " +
                "published=$published interactive=${power.isInteractive} device_locked=${keyguard.isDeviceLocked}")
        }
        for ((signal, reason) in update.discarded) {
            event("cue_discarded", "id=${signal.id} planned=${signal.scheduledAtMs} reason=$reason")
        }

        val audio = checkNotNull(player)
        audio.update(snapshot)
        if (snapshot.deadlineMs != null) acquireCpu(snapshot.remainingMs) else releaseCpu()

        var sourceAccepted = false
        for (signal in update.signals) {
            event("cue_delivered", "id=${signal.id} planned=${signal.scheduledAtMs} delivered=${now()}")
            val completed = if (snapshot.status == TimerStatus.FINISHED) ({
                if (host.state.snapshot.sessionId == snapshot.sessionId &&
                    host.state.snapshot.status == TimerStatus.FINISHED) release()
            }) else null
            sourceAccepted = audio.play(signal, completed)
        }

        if (update.transitions.isEmpty()) return
        when (snapshot.status) {
            TimerStatus.FINISHED -> {
                if (update.signals.isEmpty() || !sourceAccepted) release()
                else notification.finish()
            }
            TimerStatus.STOPPED -> release()
            else -> notification.update(host.state)
        }
    }

    private fun acquireCpu(remainingMs: Long) {
        if (!BuildConfig.TIMER_CPU_LOCK || cpu?.isHeld == true) return
        releaseCpu()
        val lock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "$packageName:session")
        lock.setReferenceCounted(false)
        cpuAcquiredMs = now()
        cpuBudgetMs = remainingMs + 1_000
        lock.acquire(cpuBudgetMs)
        cpu = lock
        event("cpu_lock_acquired", "timeout_ms=$cpuBudgetMs")
    }

    private fun releaseCpu() {
        val lock = cpu ?: return
        cpu = null
        if (lock.isHeld) lock.release()
        cpuHeldTotalMs += minOf(now() - cpuAcquiredMs, cpuBudgetMs)
        event("cpu_lock_released", "held_total_ms=$cpuHeldTotalMs")
    }

    private fun release(failure: NativeTimerFailure? = null, stopping: Boolean = true) {
        val request = start
        start = null
        cancelLoadTimeout?.invoke()
        cancelLoadTimeout = null
        run?.close()
        run = null
        cleanup("audio") { player?.close() }
        player = null
        cleanup("cpu") { releaseCpu() }
        if (foreground) {
            cleanup("battery") { sampleBattery("release") }
            cleanup("notification") { notification.close() }
            cleanup("foreground") { stopForeground(STOP_FOREGROUND_REMOVE) }
            foreground = false
        }
        host.detach(this, failure?.code)
        if (failure != null) {
            Log.w(TAG, "Erreur de séance ${failure.code}", failure.cause)
            if (request != null) host.failStart(request, failure)
        }
        if (sessionId != null) event("resources_released", "cpu_ms=$cpuHeldTotalMs wake_pending=false")
        sessionId = null
        if (stopping) stopSelfResult(startId)
    }

    private fun cleanup(resource: String, action: () -> Unit) {
        runCatching(action).onFailure { Log.w(TAG, "Libération $resource", it) }
    }

    private fun <T> guarded(action: () -> T): T = try {
        action()
    } catch (error: RuntimeException) {
        val failure = NativeTimerFailure("serviceFailed", error)
        release(failure)
        throw failure
    }

    override fun onDestroy() {
        val failure = if (run != null || start != null) NativeTimerFailure("serviceInterrupted") else null
        release(failure, stopping = false)
        super.onDestroy()
    }

    private fun sampleBattery(stage: String) {
        val status = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = status?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val plugged = status?.getIntExtra(BatteryManager.EXTRA_PLUGGED, -1)
        val temp = status?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1)
        val charge = getSystemService(BatteryManager::class.java).getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER)
        event("battery", "stage=$stage level=$level plugged=$plugged temperature_tenths=$temp " +
            "charge_uah=$charge saver=${power.isPowerSaveMode}")
    }

    private fun event(type: String, data: String, id: Long? = sessionId) {
        Log.i(TAG, "session=$id type=$type at=${now()} $data")
    }

    internal companion object {
        const val TAG = "IntervalM03"
        private const val START = "org.example.intervaltimer.START"
        private const val TOKEN = "launchToken"

        fun intent(context: Context, token: Long) = Intent(context, TimerService::class.java)
            .setAction(START).putExtra(TOKEN, token)
    }
}
