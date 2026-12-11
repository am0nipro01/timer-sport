package org.example.intervaltimer.dev.diagnostic

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import org.example.intervaltimer.dev.R

class DiagnosticService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private val notifications by lazy { getSystemService(NotificationManager::class.java) }
    private val power by lazy { getSystemService(PowerManager::class.java) }
    private val keyguard by lazy { getSystemService(KeyguardManager::class.java) }
    private var runId: Long? = null
    private var foreground = false
    private var useCpuLock = false
    private var player: NativeCuePlayer? = null
    private var timeline: PrototypeTimeline? = null
    private var currentSnapshot: TimelineSnapshot? = null
    private var wakeup: Runnable? = null
    private var loadTimeout: Runnable? = null
    private var cpuLock: PowerManager.WakeLock? = null
    private var lockAcquiredAt = 0L
    private var lockBudgetMs = 0L
    private var heldMs = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        guarded {
            when {
                intent?.action == START && runId == null -> startRun(intent)
                intent != null && runId != null && intent.getLongExtra(EXTRA_RUN, -1) == runId -> {
                    when (intent.action) {
                        PAUSE -> if (timeline != null) process(RunCommand.PAUSE, "pause")
                        RESUME -> if (timeline != null) process(RunCommand.RESUME, "resume")
                        STOP -> if (timeline == null) release("Arrêté au chargement") else {
                            if (currentSnapshot?.status != RunStatus.FINISHED) process(RunCommand.CONFIRM_STOP, "stop")
                        }
                    }
                }
            }
        }
        if (runId == null) stopSelf(startId)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        release("Service détruit", stop = false)
        super.onDestroy()
    }

    private fun startRun(intent: Intent) {
        val preset = DiagnosticPreset.valueOf(intent.getStringExtra(EXTRA_PRESET) ?: DiagnosticPreset.SHORT.name)
        runId = SystemClock.elapsedRealtimeNanos()
        useCpuLock = intent.getBooleanExtra(EXTRA_CPU, false)
        heldMs = 0
        event("start", "preset=" + preset.name + " cpu_option=$useCpuLock notifications=" +
            notifications.areNotificationsEnabled() + " sdk=" + Build.VERSION.SDK_INT +
            " target=" + applicationInfo.targetSdkVersion)

        val channel = NotificationChannel(CHANNEL_ID, getString(R.string.m02_label), NotificationManager.IMPORTANCE_LOW)
        channel.setSound(null, null)
        channel.enableVibration(false)
        notifications.createNotificationChannel(channel)
        val notification = notification(null)
        when {
            Build.VERSION.SDK_INT >= 34 ->
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            Build.VERSION.SDK_INT >= 29 ->
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_NONE)
            else -> startForeground(NOTIFICATION_ID, notification)
        }
        foreground = true
        event("foreground", "active=true")
        sampleEnvironment("foreground")
        DiagnosticUpdates.publish(DiagnosticStatus(runId, active = true, foreground = true, message = "Chargement audio"))

        val cuePlayer = NativeCuePlayer(this, handler, ::audioEvent)
        player = cuePlayer
        val timeout = Runnable { release("Échec du préchargement audio") }
        loadTimeout = timeout
        handler.postDelayed(timeout, 7000)
        cuePlayer.load(onReady = {
            guarded {
                cancelLoadTimeout()
                timeline = PrototypeTimeline(preset.scenario, SystemClock::elapsedRealtime)
                process(RunCommand.TICK, "start")
            }
        }, onFailure = { release("Échec du préchargement audio") })
    }

    private fun process(command: RunCommand, trigger: String, scheduledMs: Long? = null) {
        val clock = SystemClock.elapsedRealtime()
        val uptime = SystemClock.uptimeMillis()
        cancelWakeup()
        val update = checkNotNull(timeline).update(command)
        val snapshot = update.snapshot
        currentSnapshot = snapshot
        when (snapshot.status) {
            RunStatus.RUNNING -> acquireCpuLock(snapshot.remainingMs)
            RunStatus.PAUSED, RunStatus.STOPPED -> {
                player?.cancel("control")
                releaseCpuLock()
            }
            RunStatus.FINISHED -> Unit
        }

        DiagnosticUpdates.publish(DiagnosticUpdates.current.copy(
            timeline = snapshot, cpuLock = cpuLock?.isHeld == true, message = when (snapshot.status) {
                RunStatus.RUNNING -> "En cours"
                RunStatus.PAUSED -> "En pause"
                RunStatus.FINISHED -> "Terminé"
                RunStatus.STOPPED -> "Arrêté"
            },
        ))
        val published = SystemClock.elapsedRealtime()
        if (scheduledMs != null) event("callback", "wake=$scheduledMs callback=$clock uptime=$uptime published=$published")
        for (transition in update.transitions) {
            event("transition", "trigger=$trigger reason=" + transition.reason + " state=" + transition.status +
                " phase=" + transition.phaseIndex + " kind=" + transition.kind + " planned=" + transition.atMs +
                " callback=$clock uptime=$uptime published=$published")
        }
        for ((cue, reason) in update.discarded) {
            event("cue_discarded", "id=" + cue.id + " planned=" + cue.atMs + " reason=$reason")
        }
        val cue = update.signal
        val submitted = if (cue != null) {
            DiagnosticUpdates.publish(DiagnosticUpdates.current.copy(lastCue = cue.id))
            event("cue_delivered", "id=" + cue.id + " planned=" + cue.atMs +
                " delivered=" + SystemClock.elapsedRealtime())
            val finish = if (snapshot.status == RunStatus.FINISHED) ({ release("Terminé") }) else null
            player?.play(cue, { currentSnapshot?.isCurrent(cue, SystemClock.elapsedRealtime()) == true }, finish) == true
        } else false

        if (update.transitions.isNotEmpty()) observeScreen()
        when (snapshot.status) {
            RunStatus.FINISHED -> if (!submitted && update.transitions.isNotEmpty()) release("Terminé")
            RunStatus.STOPPED -> release("Arrêté")
            RunStatus.RUNNING, RunStatus.PAUSED -> {
                if (update.transitions.isNotEmpty() && notifications.areNotificationsEnabled()) {
                    notifications.notify(NOTIFICATION_ID, notification(snapshot))
                }
                snapshot.nextWakeAtMs?.let { schedule(it) }
            }
        }
    }

    private fun schedule(wakeAtMs: Long) {
        val callback = Runnable {
            wakeup = null
            guarded { process(RunCommand.TICK, "handler", wakeAtMs) }
        }
        wakeup = callback
        // Handler waits in uptime. Only the optional CPU lock addresses deep sleep.
        handler.postDelayed(callback, maxOf(0, wakeAtMs - SystemClock.elapsedRealtime()))
    }

    private fun notification(snapshot: TimelineSnapshot?): Notification {
        val content = PendingIntent.getActivity(this, 0, Intent(this, DiagnosticActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE)
        val builder = Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(getString(R.string.m02_label))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(content)
            .setCategory(Notification.CATEGORY_STOPWATCH)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
        if (Build.VERSION.SDK_INT >= 31) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        }
        val id = checkNotNull(runId)
        when (snapshot?.status) {
            RunStatus.RUNNING -> {
                builder.setContentText(phaseLabel(snapshot) + " · série " + snapshot.series)
                builder.addAction(action("Pause", PAUSE, id))
            }
            RunStatus.PAUSED -> {
                builder.setContentText("En pause · série " + snapshot.series)
                builder.addAction(action("Reprendre", RESUME, id))
            }
            else -> builder.setContentText("Chargement audio")
        }
        return builder.build()
    }

    private fun action(label: String, action: String, id: Long): Notification.Action {
        val intent = controlIntent(this, action, id).setData(Uri.parse("intervaltimer://m02/$id/$action"))
        val pending = PendingIntent.getService(this, 0, intent, PendingIntent.FLAG_IMMUTABLE)
        return Notification.Action.Builder(null, label, pending).build()
    }

    private fun acquireCpuLock(remainingMs: Long) {
        if (!useCpuLock || cpuLock?.isHeld == true) return
        releaseCpuLock()
        val lock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, packageName + ":M02")
        lock.setReferenceCounted(false)
        lockAcquiredAt = SystemClock.elapsedRealtime()
        lockBudgetMs = remainingMs + 1000
        lock.acquire(lockBudgetMs)
        cpuLock = lock
        event("cpu_lock_acquired", "timeout_ms=$lockBudgetMs acquired=$lockAcquiredAt")
    }

    private fun releaseCpuLock() {
        val lock = cpuLock ?: return
        cpuLock = null
        val held = lock.isHeld
        if (held) lock.release()
        val duration = minOf(SystemClock.elapsedRealtime() - lockAcquiredAt, lockBudgetMs)
        heldMs += duration
        event("cpu_lock_released", "interval_ms=$duration total_ms=$heldMs was_held=$held")
    }

    private fun release(message: String, stop: Boolean = true) {
        if (runId == null) {
            if (stop) stopSelf()
            return
        }
        cancelWakeup()
        cancelLoadTimeout()
        runCatching { player?.close() }.onFailure { Log.w(TAG, "Libération audio", it) }
        player = null
        runCatching { releaseCpuLock() }.onFailure { Log.w(TAG, "Libération du verrou CPU", it) }
        if (foreground) {
            runCatching { sampleEnvironment("release") }.onFailure { Log.w(TAG, "Mesure batterie", it) }
            stopForeground(STOP_FOREGROUND_REMOVE)
        }
        foreground = false
        timeline = null
        DiagnosticUpdates.publish(DiagnosticUpdates.current.copy(
            active = false, foreground = false, timeline = currentSnapshot, cpuLock = false, audio = "libéré",
            message = message,
        ))
        event("resources_released", "cpu_ms=$heldMs wake_pending=false foreground=false message=" +
            message.replace(' ', '_'))
        currentSnapshot = null
        runId = null
        if (stop) stopSelf()
    }

    private fun cancelWakeup() {
        wakeup?.let { handler.removeCallbacks(it) }
        wakeup = null
    }

    private fun cancelLoadTimeout() {
        loadTimeout?.let { handler.removeCallbacks(it) }
        loadTimeout = null
    }

    private fun guarded(action: () -> Unit) {
        try {
            action()
        } catch (error: Exception) {
            Log.e(TAG, "Échec du diagnostic M02", error)
            event("error", "class=" + error.javaClass.simpleName)
            release("Erreur · " + error.javaClass.simpleName)
        }
    }

    private fun audioEvent(type: String, fields: String) {
        event(type, fields)
        if (type in AUDIO_STATUS) {
            DiagnosticUpdates.publish(DiagnosticUpdates.current.copy(audio = (type + " " + fields).trim()))
        }
    }

    private fun observeScreen() {
        event("screen", "interactive=" + power.isInteractive + " device_locked=" + keyguard.isDeviceLocked +
            " idle=" + power.isDeviceIdleMode)
    }

    private fun sampleEnvironment(stage: String) {
        val battery = getSystemService(BatteryManager::class.java)
        val batteryState = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryState?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryState?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
        val plugged = batteryState?.getIntExtra(BatteryManager.EXTRA_PLUGGED, -1) ?: -1
        val temp = batteryState?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1
        val charge = battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER)
        event("battery", "stage=$stage level=$level scale=$scale plugged=$plugged temperature_tenths=$temp " +
            "charge_uah=$charge saver=" + power.isPowerSaveMode)
    }

    private fun event(type: String, fields: String) {
        Log.i(TAG, "run=$runId type=$type at=" + SystemClock.elapsedRealtime() + " " + fields)
    }

    internal companion object {
        const val TAG = "IntervalM02"
        private const val CHANNEL_ID = "qualification_m02"
        private const val NOTIFICATION_ID = 2
        private const val START = "start-m02"
        const val PAUSE = "pause-m02"
        const val RESUME = "resume-m02"
        const val STOP = "stop-m02"
        private const val EXTRA_RUN = "run"
        private const val EXTRA_PRESET = "preset"
        private const val EXTRA_CPU = "cpu"
        private val AUDIO_STATUS = setOf("samples_ready", "focus_request", "focus_loss", "focus_released",
            "source_rejected", "audio_released")

        fun startIntent(context: Context, preset: DiagnosticPreset, useCpuLock: Boolean) =
            Intent(context, DiagnosticService::class.java).setAction(START)
                .putExtra(EXTRA_PRESET, preset.name).putExtra(EXTRA_CPU, useCpuLock)

        fun controlIntent(context: Context, action: String, id: Long) =
            Intent(context, DiagnosticService::class.java).setAction(action).putExtra(EXTRA_RUN, id)
    }
}

internal fun phaseLabel(snapshot: TimelineSnapshot): String = when (snapshot.kind) {
    PhaseKind.PREPARATION -> "Préparation"
    PhaseKind.WORK -> "Effort"
    PhaseKind.REST -> "Repos"
}
