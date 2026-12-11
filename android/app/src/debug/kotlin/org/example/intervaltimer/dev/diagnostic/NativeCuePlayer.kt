package org.example.intervaltimer.dev.diagnostic

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.SoundPool
import android.os.Handler
import android.os.SystemClock
import android.util.Log

internal class NativeCuePlayer(
    private val context: Context,
    private val handler: Handler,
    private val event: (type: String, fields: String) -> Unit,
) : AutoCloseable {
    private val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    private val audioManager = context.getSystemService(AudioManager::class.java)
    private val pool = SoundPool.Builder().setMaxStreams(1).setAudioAttributes(attributes).build()
    private val samples = mutableMapOf<CueType, Int>()
    private var streamId = 0
    private var focus: AudioFocusRequest? = null
    private var focusGeneration = 0
    private var tail: Runnable? = null
    private var onFinished: (() -> Unit)? = null
    private var registeredDevices = false
    private var closed = false

    private val devices = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(added: Array<out AudioDeviceInfo>) {
            logDevices("outputs_added", added)
        }

        override fun onAudioDevicesRemoved(removed: Array<out AudioDeviceInfo>) {
            if (logDevices("outputs_removed", removed)) cancel("output_removed")
        }
    }

    fun load(onReady: () -> Unit, onFailure: () -> Unit) {
        val remaining = mutableSetOf<Int>()
        pool.setOnLoadCompleteListener { _, id, status ->
            if (!closed && remaining.remove(id)) {
                if (status != 0) {
                    event("sample_load_failed", "sample=$id status=$status")
                    onFailure()
                } else if (remaining.isEmpty()) {
                    event("samples_ready", "count=" + samples.size)
                    onReady()
                }
            }
        }
        audioManager.registerAudioDeviceCallback(devices, handler)
        registeredDevices = true
        for (type in CueType.entries) {
            val sample = context.assets.openFd("public/sounds/" + type.file).use { pool.load(it, 1) }
            check(sample != 0) { "SoundPool ne peut pas charger " + type.file }
            samples[type] = sample
            remaining += sample
        }
    }

    fun play(cue: Cue, isCurrent: () -> Boolean, onTail: (() -> Unit)? = null): Boolean {
        if (closed || !isCurrent()) return reject(cue, "invalidated")
        cancel("new_cue")
        val generation = ++focusGeneration
        return try {
            val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(attributes)
                .setWillPauseWhenDucked(true)
                .setOnAudioFocusChangeListener({ change ->
                    if (generation == focusGeneration && change < 0) {
                        event("focus_loss", "id=" + cue.id + " change=$change")
                        cancel("focus_loss")
                    }
                }, handler)
                .build()
            val result = audioManager.requestAudioFocus(request)
            event("focus_request", "id=" + cue.id + " result=$result")
            if (result != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) return reject(cue, "focus_refused")
            focus = request

            if (!isCurrent()) {
                cancel("obsolete")
                val reason = if (SystemClock.elapsedRealtime() > cue.atMs + CUE_FRESHNESS_MS) "expired" else "invalidated"
                return reject(cue, reason)
            }

            val atMs = SystemClock.elapsedRealtime()
            streamId = pool.play(samples.getValue(cue.type), 1f, 1f, 1, 0, 1f)
            if (streamId == 0) {
                cancel("soundpool_rejected")
                return reject(cue, "soundpool_rejected")
            }
            event("source_submitted", "id=" + cue.id + " planned=" + cue.atMs + " call=$atMs accepted=" +
                SystemClock.elapsedRealtime() + " stream=$streamId")

            // SoundPool exposes no end callback. This is a focus-release deadline, not proof of output.
            onFinished = onTail
            val release = Runnable { cancel("clip_budget") }
            tail = release
            handler.postDelayed(release, cue.type.durationMs + 100)
            true
        } catch (error: RuntimeException) {
            Log.w(TAG, "Erreur de lecture M02", error)
            cancel("audio_error")
            reject(cue, "audio_error")
        }
    }

    fun cancel(reason: String) = endPlayback(reason, notifyCompletion = true)

    override fun close() {
        if (closed) return
        closed = true
        endPlayback("closing", notifyCompletion = false)
        if (registeredDevices) audioManager.unregisterAudioDeviceCallback(devices)
        pool.setOnLoadCompleteListener(null)
        pool.release()
        samples.clear()
        event("audio_released", "")
    }

    private fun endPlayback(reason: String, notifyCompletion: Boolean) {
        tail?.let { handler.removeCallbacks(it) }
        tail = null
        val completion = onFinished
        onFinished = null
        focusGeneration++
        val stream = streamId
        streamId = 0
        val request = focus
        focus = null
        if (stream != 0) runCatching { pool.stop(stream) }
            .onFailure { Log.w(TAG, "Arrêt du flux SoundPool", it) }
        if (request != null) {
            runCatching { audioManager.abandonAudioFocusRequest(request) }
                .onSuccess { event("focus_released", "reason=$reason result=$it") }
                .onFailure { Log.w(TAG, "Libération du focus", it) }
        }
        if (notifyCompletion) completion?.invoke()
    }

    private fun reject(cue: Cue, reason: String): Boolean {
        event("source_rejected", "id=" + cue.id + " planned=" + cue.atMs + " reason=$reason")
        return false
    }

    private fun logDevices(type: String, devices: Array<out AudioDeviceInfo>): Boolean {
        val outputs = devices.filter { it.isSink }.map { it.type }.distinct()
        if (outputs.isEmpty()) return false
        event(type, "types=" + outputs.joinToString(","))
        return true
    }

    private companion object {
        const val TAG = "IntervalM02"
    }
}
