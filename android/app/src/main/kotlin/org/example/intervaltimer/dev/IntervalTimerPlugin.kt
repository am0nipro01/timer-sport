package org.example.intervaltimer.dev

import android.Manifest
import android.app.NotificationManager
import android.os.Build
import androidx.lifecycle.Lifecycle
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.example.intervaltimer.dev.runtime.NativeTimerFailure
import org.example.intervaltimer.dev.runtime.TimerPublication
import org.example.intervaltimer.dev.runtime.TimerRuntime
import org.example.intervaltimer.dev.runtime.TimerService
import org.example.intervaltimer.dev.runtime.readTimerRequest
import org.example.intervaltimer.dev.runtime.toJson
import org.example.intervaltimer.dev.timer.CommandKind

@CapacitorPlugin(
    name = "IntervalTimer",
    permissions = [Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])],
)
class IntervalTimerPlugin : Plugin() {
    private val host get() = TimerRuntime.host
    @Volatile private var destroyed = false
    private val listener: (TimerPublication) -> Unit = { publication ->
        bridge.execute {
            if (!destroyed) notifyListeners("snapshot", JSObject.fromJSONObject(publication.toJson()))
        }
    }

    override fun load() {
        TimerRuntime.main.post { if (!destroyed) host.subscribe(listener) }
    }

    override fun handleOnResume() {
        onMain {
            try {
                listener(host.synchronize())
            } catch (_: NativeTimerFailure) {
                // A failed refresh has already published the interrupted native state.
            }
        }
    }

    override fun handleOnDestroy() {
        destroyed = true
        TimerRuntime.main.post { host.unsubscribe(listener) }
    }

    @PluginMethod fun start(call: PluginCall) = command(call, CommandKind.START)
    @PluginMethod fun pause(call: PluginCall) = command(call, CommandKind.PAUSE)
    @PluginMethod fun resume(call: PluginCall) = command(call, CommandKind.RESUME)
    @PluginMethod fun skip(call: PluginCall) = command(call, CommandKind.SKIP)
    @PluginMethod fun confirmStop(call: PluginCall) = command(call, CommandKind.STOP)

    @PluginMethod
    fun getSnapshot(call: PluginCall) = onMain {
        try {
            call.resolve(JSObject.fromJSONObject(host.synchronize().toJson()))
        } catch (error: RuntimeException) {
            reject(call, error)
        }
    }

    @PluginMethod
    fun requestNotificationPermission(call: PluginCall) = onMain {
        val supported = Build.VERSION.SDK_INT >= 33
        if (!supported || notificationsEnabled()) notificationsResult(call)
        else requestPermissionForAlias("notifications", call, "notificationsResult")
    }

    @PermissionCallback
    private fun notificationsResult(call: PluginCall) {
        call.resolve(JSObject().put("enabled", notificationsEnabled()))
    }

    private fun notificationsEnabled(): Boolean =
        context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()

    private fun command(call: PluginCall, kind: CommandKind) {
        val request = readTimerRequest(kind, call.data)
        if (request == null) {
            call.reject("Commande de minuteur mal formée", "invalidCommand")
            return
        }
        onMain {
            host.submit(request, launch = { id ->
                check(activity.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
                    "Le minuteur doit démarrer depuis l’activité visible"
                }
                context.startForegroundService(TimerService.intent(context, id))
            }) { result ->
                if (!destroyed) {
                    result.fold(
                        onSuccess = { call.resolve(JSObject.fromJSONObject(it.toJson())) },
                        onFailure = { reject(call, it) },
                    )
                }
            }
        }
    }

    private fun reject(call: PluginCall, error: Throwable) {
        val code = (error as? NativeTimerFailure)?.code ?: "nativeTimerFailed"
        call.reject("Le minuteur Android a rencontré une erreur", code)
    }

    private fun onMain(action: () -> Unit) {
        TimerRuntime.main.post { if (!destroyed) action() }
    }
}
