package org.example.intervaltimer.dev

import android.media.AudioManager
import android.os.Bundle
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import com.getcapacitor.BridgeActivity
import com.getcapacitor.WebViewListener
import org.example.intervaltimer.dev.runtime.TimerPublication
import org.example.intervaltimer.dev.runtime.TimerRuntime

class MainActivity : BridgeActivity() {
    private val screen: (TimerPublication) -> Unit = { publication ->
        if (publication.snapshot.deadlineMs != null) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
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
        registerPlugin(IntervalTimerPlugin::class.java)
        super.onCreate(savedInstanceState)
        bridge?.addWebViewListener(renderer)
        enableEdgeToEdge()
        volumeControlStream = AudioManager.STREAM_MUSIC
    }

    override fun onStart() {
        super.onStart()
        TimerRuntime.host.subscribe(screen)
        screen(TimerRuntime.host.state)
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
