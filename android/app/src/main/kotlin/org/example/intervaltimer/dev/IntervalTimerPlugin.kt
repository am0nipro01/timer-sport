package org.example.intervaltimer.dev

import android.os.SystemClock
import androidx.lifecycle.Lifecycle
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.example.intervaltimer.dev.runtime.JhlLanguage
import org.example.intervaltimer.dev.runtime.JhlPreferences
import org.example.intervaltimer.dev.runtime.jhlStrings
import org.example.intervaltimer.dev.runtime.NativeTimerFailure
import org.example.intervaltimer.dev.runtime.TimerPublication
import org.example.intervaltimer.dev.runtime.TimerRuntime
import org.example.intervaltimer.dev.runtime.TimerService
import org.example.intervaltimer.dev.runtime.readTimerRequest
import org.example.intervaltimer.dev.runtime.toJson
import org.example.intervaltimer.dev.timer.CommandKind

@CapacitorPlugin(name = "IntervalTimer")
class IntervalTimerPlugin : Plugin() {
    private val host get() = TimerRuntime.host
    @Volatile private var destroyed = false
    private val listener: (TimerPublication) -> Unit = { publication ->
        val finishUntilEpochMs = publication.finishUntilElapsedMs
            ?.takeIf { activity.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) }
            ?.let { it - SystemClock.elapsedRealtime() }
            ?.takeIf { it >= 0 }
            ?.let { System.currentTimeMillis() + it }
        bridge.execute {
            if (!destroyed) {
                val json = publication.toJson()
                if (finishUntilEpochMs != null) json.put("finishUntilEpochMs", finishUntilEpochMs)
                notifyListeners("snapshot", JSObject.fromJSONObject(json))
            }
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
    fun setLanguage(call: PluginCall) = onMain {
        val language = JhlLanguage.fromTag(call.getString("language"))
        if (language == null) {
            call.reject(context.jhlStrings().getString(R.string.timer_language), "invalidLanguage")
        } else {
            val preferences = JhlPreferences(context)
            if (preferences.language != language) {
                preferences.language = language
                host.refreshNotification()
            }
            call.resolve()
        }
    }

    @PluginMethod
    fun setTheme(call: PluginCall) = onMain {
        val dark = call.getBoolean("dark")
        if (dark == null) call.reject(context.jhlStrings().getString(R.string.timer_error), "invalidTheme")
        else {
            (activity as MainActivity).applyTheme(dark)
            call.resolve()
        }
    }

    private fun command(call: PluginCall, kind: CommandKind) {
        val request = readTimerRequest(kind, call.data)
        if (request == null) {
            call.reject(context.jhlStrings().getString(R.string.timer_command), "invalidCommand")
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
        call.reject(context.jhlStrings().getString(R.string.timer_error), code)
    }

    private fun onMain(action: () -> Unit) {
        TimerRuntime.main.post { if (!destroyed) action() }
    }
}
