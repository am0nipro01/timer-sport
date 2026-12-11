package org.example.intervaltimer.dev.diagnostic

import android.Manifest
import android.app.AlertDialog
import android.app.NotificationManager
import android.content.pm.PackageManager
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.example.intervaltimer.dev.R

class DiagnosticActivity : ComponentActivity() {
    private lateinit var preset: Spinner
    private lateinit var keepScreen: CheckBox
    private lateinit var cpu: CheckBox
    private lateinit var start: Button
    private lateinit var pause: Button
    private lateinit var resume: Button
    private lateinit var stop: Button
    private lateinit var permission: Button
    private lateinit var details: TextView
    private lateinit var errorText: TextView
    private var visible = false
    private val statusListener: (DiagnosticStatus) -> Unit = ::render
    private val requestNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        render(DiagnosticUpdates.current)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        volumeControlStream = AudioManager.STREAM_MUSIC
        val content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val margin = (16 * resources.displayMetrics.density).toInt()
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            addView(content)
        }
        ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
            val system = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(system.left + margin, system.top + margin, system.right + margin, system.bottom + margin)
            insets
        }
        content.addView(TextView(this).apply {
            setText(R.string.m02_label)
            textSize = 22f
        })
        preset = Spinner(this).apply {
            adapter = ArrayAdapter(this@DiagnosticActivity, android.R.layout.simple_spinner_dropdown_item,
                DiagnosticPreset.entries.map { it.label })
            setSelection(savedInstanceState?.getInt("preset") ?: 0)
        }
        content.addView(preset)
        keepScreen = CheckBox(this).apply {
            text = "Maintenir l’écran allumé en activité visible"
            isChecked = savedInstanceState?.getBoolean("screen") ?: true
            setOnCheckedChangeListener { _, _ -> render(DiagnosticUpdates.current) }
        }
        content.addView(keepScreen)
        cpu = CheckBox(this).apply {
            text = "Verrou CPU partiel pour cette séance"
            isChecked = savedInstanceState?.getBoolean("cpu") ?: false
        }
        content.addView(cpu)
        start = button(content, "Démarrer") {
            val selection = DiagnosticPreset.entries[preset.selectedItemPosition]
            val intent = DiagnosticService.startIntent(this, selection, cpu.isChecked)
            start.isEnabled = false
            try {
                errorText.text = ""
                startForegroundService(intent)
            } catch (error: RuntimeException) {
                errorText.text = "Service non démarré · " + error.javaClass.simpleName
                render(DiagnosticUpdates.current)
            }
        }
        pause = button(content, "Pause") { send(DiagnosticService.PAUSE, DiagnosticUpdates.current.runId) }
        resume = button(content, "Reprendre") { send(DiagnosticService.RESUME, DiagnosticUpdates.current.runId) }
        stop = button(content, "Arrêter") {
            val id = DiagnosticUpdates.current.runId
            AlertDialog.Builder(this).setMessage("Arrêter cette séance ?")
                .setNegativeButton("Annuler", null)
                .setPositiveButton("Arrêter") { _, _ -> send(DiagnosticService.STOP, id) }
                .show()
        }
        permission = button(content, "Autoriser les notifications") {
            if (Build.VERSION.SDK_INT >= 33) requestNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
        details = TextView(this)
        content.addView(details)
        errorText = TextView(this)
        content.addView(errorText)
        setContentView(scroll)
    }

    override fun onStart() {
        super.onStart()
        visible = true
        DiagnosticUpdates.listener = statusListener
        render(DiagnosticUpdates.current)
    }

    override fun onResume() {
        super.onResume()
        render(DiagnosticUpdates.current)
    }

    override fun onStop() {
        visible = false
        if (DiagnosticUpdates.listener === statusListener) DiagnosticUpdates.listener = null
        updateScreenLock(false)
        super.onStop()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putInt("preset", preset.selectedItemPosition)
        outState.putBoolean("screen", keepScreen.isChecked)
        outState.putBoolean("cpu", cpu.isChecked)
        super.onSaveInstanceState(outState)
    }

    private fun button(container: LinearLayout, label: String, onClick: () -> Unit): Button =
        Button(this).apply {
            text = label
            setOnClickListener { onClick() }
            container.addView(this)
        }

    private fun send(action: String, id: Long?) {
        if (id == null || !DiagnosticUpdates.current.active || id != DiagnosticUpdates.current.runId) return
        startService(DiagnosticService.controlIntent(this, action, id))
    }

    private fun render(state: DiagnosticStatus) {
        val snapshot = state.timeline
        val running = state.active && snapshot?.status == RunStatus.RUNNING
        val screenOn = running && visible && keepScreen.isChecked
        updateScreenLock(screenOn)
        start.isEnabled = !state.active
        preset.isEnabled = !state.active
        cpu.isEnabled = !state.active
        pause.isEnabled = running
        resume.isEnabled = state.active && snapshot?.status == RunStatus.PAUSED
        stop.isEnabled = state.active && snapshot?.status != RunStatus.FINISHED
        val notifications = getSystemService(NotificationManager::class.java).areNotificationsEnabled()
        permission.isEnabled = Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        details.text = buildString {
            appendLine(state.message)
            if (snapshot != null) appendLine(phaseLabel(snapshot) + " · série " + snapshot.series)
            appendLine("Échéance monotone (ms) · " + (snapshot?.deadlineMs ?: "—"))
            appendLine("Signal · " + state.lastCue)
            appendLine("Audio · " + state.audio)
            appendLine("Service au premier plan · " + yesNo(state.foreground))
            appendLine("Notifications autorisées · " + yesNo(notifications))
            appendLine("Écran maintenu · " + yesNo(screenOn))
            append("Verrou CPU · " + yesNo(state.cpuLock))
        }
    }

    private fun updateScreenLock(held: Boolean) {
        val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        if (held) window.addFlags(flag) else window.clearFlags(flag)
    }

    private fun yesNo(value: Boolean) = if (value) "oui" else "non"
}
