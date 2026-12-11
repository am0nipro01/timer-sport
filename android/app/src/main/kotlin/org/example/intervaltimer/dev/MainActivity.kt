package org.example.intervaltimer.dev

import android.Manifest
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import org.example.intervaltimer.dev.runtime.JhlPreferences
import org.example.intervaltimer.dev.runtime.shouldRequestNotificationPermission
import com.getcapacitor.BridgeActivity
import com.getcapacitor.WebViewListener
import org.example.intervaltimer.dev.runtime.TimerPublication
import org.example.intervaltimer.dev.runtime.TimerRuntime

class MainActivity : BridgeActivity() {
    private val preferences by lazy { JhlPreferences(this) }
    private var darkBars: Boolean? = null
    private val notificationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) TimerRuntime.host.refreshNotification()
    }

    private fun requestNotificationsOnStart() {
        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) return
        val granted = checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        if (shouldRequestNotificationPermission(Build.VERSION.SDK_INT, granted, preferences.notificationAsked)) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            preferences.notificationAsked = true
        }
    }

    private val screen: (TimerPublication) -> Unit = { publication ->
        if (publication.snapshot.deadlineMs != null) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            requestNotificationsOnStart()
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    private val renderer = object : WebViewListener() {
        override fun onRenderProcessGone(webView: WebView, detail: RenderProcessGoneDetail): Boolean {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.destroy()
            if (!isFinishing && !isDestroyed) recreate()
            return true
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        registerPlugin(IntervalTimerPlugin::class.java)
        super.onCreate(savedInstanceState)
        bridge?.addWebViewListener(renderer)
        enableEdgeToEdge()
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = bridge?.webView
                if (TimerRuntime.host.state.snapshot.phase == null && webView?.canGoBack() == true) {
                    webView.goBack()
                    return
                }
                // At the root and during a session, let Android handle Back.
                isEnabled = false
                try {
                    onBackPressedDispatcher.onBackPressed()
                } finally {
                    isEnabled = true
                }
            }
        })
        volumeControlStream = AudioManager.STREAM_MUSIC
    }

    override fun onStart() {
        super.onStart()
        TimerRuntime.host.subscribe(screen)
        screen(TimerRuntime.host.state)
    }

    internal fun applyTheme(dark: Boolean) {
        darkBars = dark
        val decor = window.decorView
        decor.setBackgroundColor(getColor(if (dark) R.color.jhl_background_dark else R.color.jhl_background_light))
        WindowCompat.getInsetsController(window, decor).apply {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        darkBars?.let(::applyTheme)
    }

    override fun onPostResume() {
        super.onPostResume()
        if (TimerRuntime.host.state.snapshot.deadlineMs != null) requestNotificationsOnStart()
    }

    override fun onDestroy() {
        bridge?.removeWebViewListener(renderer)
        super.onDestroy()
    }

    override fun onStop() {
        TimerRuntime.host.unsubscribe(screen)
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        super.onStop()
    }
}
