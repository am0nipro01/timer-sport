package org.example.intervaltimer.dev.runtime

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.SoundPool
import android.os.Handler
import org.example.intervaltimer.dev.timer.SignalType

internal class AndroidCueOutput(private val context: Context, private val handler: Handler) : CueOutput {
    private val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    private val audio = context.getSystemService(AudioManager::class.java)
    private val pool = SoundPool.Builder().setMaxStreams(1).setAudioAttributes(attributes).build()
    private val samples = mutableMapOf<SignalType, Int>()
    private var devices: AudioDeviceCallback? = null
    private var closed = false

    fun load(onRouteLost: () -> Unit, onResult: (Boolean) -> Unit) {
        val remaining = mutableSetOf<Int>()
        pool.setOnLoadCompleteListener { _, id, status ->
            handler.post {
                if (!closed && remaining.remove(id) && (status != 0 || remaining.isEmpty())) {
                    pool.setOnLoadCompleteListener(null)
                    onResult(status == 0)
                }
            }
        }
        val deviceCallback = object : AudioDeviceCallback() {
            override fun onAudioDevicesRemoved(removed: Array<out AudioDeviceInfo>) {
                if (removed.any { it.isSink }) onRouteLost()
            }
        }
        audio.registerAudioDeviceCallback(deviceCallback, handler)
        devices = deviceCallback
        for (type in SignalType.entries) {
            val file = type.name.lowercase() + ".wav"
            val sample = context.assets.openFd("public/sounds/$file").use { pool.load(it, 1) }
            check(sample != 0) { "Échec de chargement SoundPool pour $file" }
            samples[type] = sample
            remaining += sample
        }
    }

    override fun requestFocus(onLoss: (Int) -> Unit): (() -> Unit)? {
        val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(attributes)
            .setWillPauseWhenDucked(true)
            .setOnAudioFocusChangeListener({ change -> if (change < 0) onLoss(change) }, handler)
            .build()
        if (audio.requestAudioFocus(request) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) return null
        return { check(audio.abandonAudioFocusRequest(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) }
    }

    override fun play(type: SignalType): Int = pool.play(samples.getValue(type), 1f, 1f, 1, 0, 1f)

    override fun stop(stream: Int) { pool.stop(stream) }

    override fun close() {
        if (closed) return
        closed = true
        try {
            devices?.let(audio::unregisterAudioDeviceCallback)
        } finally {
            pool.setOnLoadCompleteListener(null)
            pool.release()
            samples.clear()
        }
    }
}
