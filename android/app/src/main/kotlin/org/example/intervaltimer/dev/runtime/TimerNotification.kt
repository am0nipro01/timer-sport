package org.example.intervaltimer.dev.runtime

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import org.example.intervaltimer.dev.MainActivity
import org.example.intervaltimer.dev.R
import org.example.intervaltimer.dev.timer.CommandKind
import org.example.intervaltimer.dev.timer.PhaseKind
import java.util.Locale

internal class TimerNotification(private val context: Context) : AutoCloseable {
    private val manager = context.getSystemService(NotificationManager::class.java)
    private var action: PendingIntent? = null
    private var channelName: String? = null

    fun enabled(): Boolean = manager.areNotificationsEnabled() &&
        manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE

    fun setup(): Notification {
        val strings = context.jhlStrings()
        ensureChannel(strings.getString(R.string.timer_channel))
        return builder().setContentText(strings.getString(R.string.timer_audio)).build()
    }

    private fun ensureChannel(name: String) {
        if (channelName == name) return
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_LOW).apply {
                setSound(null, null)
                enableVibration(false)
            },
        )
        channelName = name
    }

    fun update(state: TimerPublication) {
        val ticket = NotificationTicket.from(state) ?: return
        val snapshot = state.snapshot
        val phase = checkNotNull(snapshot.phase)
        val strings = context.jhlStrings()
        ensureChannel(strings.getString(R.string.timer_channel))
        val kind = strings.getString(when (phase.kind) {
            PhaseKind.PREPARATION -> R.string.timer_prep
            PhaseKind.WORK -> R.string.timer_work
            PhaseKind.REST -> R.string.timer_rest
        })
        val series = strings.getString(R.string.timer_series, phase.series, checkNotNull(snapshot.plan).series)
        val paused = strings.getString(R.string.timer_paused)
        val builder = builder().setContentTitle(kind)
        val deadline = snapshot.deadlineMs
        if (deadline != null) {
            val remainingMs = maxOf(0, deadline - SystemClock.elapsedRealtime())
            builder.setContentText(series)
                .setWhen(System.currentTimeMillis() + remainingMs)
                .setShowWhen(true)
                .setUsesChronometer(true)
                .setChronometerCountDown(true)
        } else {
            builder.setContentText("$paused · $series · ${formatRemaining(snapshot.phaseRemainingSeconds)}")
        }
        val label = strings.getString(if (ticket.kind == CommandKind.PAUSE) R.string.timer_pause else R.string.timer_resume)
        action?.cancel()
        val pending = PendingIntent.getBroadcast(context, 0, NotificationControl.intent(context, ticket),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_ONE_SHOT)
        action = pending
        val summary = if (deadline == null) "$kind · $paused" else kind
        builder.setCustomContentView(compactContent(summary, series, label, deadline, snapshot.phaseRemainingSeconds, pending))
        builder.setStyle(Notification.DecoratedCustomViewStyle())
        builder.addAction(Notification.Action.Builder(null, label, pending).build())
        manager.notify(ID, builder.build())
    }

    private fun compactContent(
        phase: String, series: String, label: String, deadline: Long?, seconds: Long, control: PendingIntent,
    ) = RemoteViews(context.packageName, R.layout.notification_timer).apply {
        setTextViewText(R.id.timer_notification_phase, phase)
        setTextViewText(R.id.timer_notification_series, series)
        setTextViewText(R.id.timer_notification_control, label)
        setOnClickPendingIntent(R.id.timer_notification_control, control)
        setViewVisibility(R.id.timer_notification_clock, if (deadline != null) View.VISIBLE else View.GONE)
        setViewVisibility(R.id.timer_notification_paused_time, if (deadline == null) View.VISIBLE else View.GONE)
        if (deadline != null) {
            setChronometer(R.id.timer_notification_clock, deadline, null, true)
            setChronometerCountDown(R.id.timer_notification_clock, true)
        } else {
            setTextViewText(R.id.timer_notification_paused_time, formatRemaining(seconds))
        }
    }

    fun finish() {
        close()
        manager.notify(ID, builder().setContentText(context.jhlStrings().getString(R.string.timer_finish)).build())
    }

    override fun close() {
        action?.cancel()
        action = null
    }

    private fun builder(): Notification.Builder = Notification.Builder(context, CHANNEL)
        .setContentTitle(context.getString(R.string.app_name))
        .setSmallIcon(R.drawable.ic_jhl_notification)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setShowWhen(false)
        .setCategory(Notification.CATEGORY_STOPWATCH)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
        .setContentIntent(PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE))
        .apply {
            if (Build.VERSION.SDK_INT >= 31) {
                setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
            }
        }

    private fun formatRemaining(seconds: Long): String =
        String.format(Locale.ROOT, "%02d:%02d:%02d", seconds / 3600, seconds / 60 % 60, seconds % 60)

    companion object {
        const val ID = 3
        private const val CHANNEL = "interval_session"
    }
}

class NotificationControl : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val parts = intent.data?.pathSegments ?: return
        if (intent.action != ACTION || parts.size != 5) return
        val kind = when (parts[4]) {
            CommandKind.PAUSE.wire -> CommandKind.PAUSE
            CommandKind.RESUME.wire -> CommandKind.RESUME
            else -> return
        }
        val ticket = NotificationTicket(parts[0], parts[1].toLongOrNull() ?: return,
            parts[2].toLongOrNull() ?: return, parts[3].toIntOrNull() ?: return, kind)
        try {
            val outcome = TimerRuntime.host.notification(ticket)
            Log.i(TimerService.TAG, "session=${ticket.sessionId} type=notification_action " +
                "kind=${kind.wire} result=${outcome.wire}")
        } catch (error: NativeTimerFailure) {
            Log.w(TimerService.TAG, "Commande de notification interrompue", error)
        }
    }

    internal companion object {
        private const val ACTION = "org.example.intervaltimer.NOTIFICATION_CONTROL"

        fun intent(context: Context, ticket: NotificationTicket): Intent =
            Intent(context, NotificationControl::class.java).setAction(ACTION)
                .setData(Uri.Builder().scheme("intervaltimer").authority("notification")
                    .appendPath(ticket.authority).appendPath(ticket.sessionId.toString())
                    .appendPath(ticket.signalEpoch.toString()).appendPath(ticket.phaseIndex.toString())
                    .appendPath(ticket.kind.wire).build())
    }
}
