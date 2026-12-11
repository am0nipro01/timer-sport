package org.example.intervaltimer.dev.diagnostic

internal enum class DiagnosticPreset(val label: String, val scenario: PrototypeScenario) {
    SHORT("Phases de 1 s · 2 min 02 s", PrototypeScenario.short),
    LONG("Séance longue · 60 min 35 s", PrototypeScenario.long),
}

internal data class DiagnosticStatus(
    val runId: Long? = null,
    val active: Boolean = false,
    val foreground: Boolean = false,
    val timeline: TimelineSnapshot? = null,
    val cpuLock: Boolean = false,
    val audio: String = "—",
    val lastCue: String = "—",
    val message: String = "Prêt",
)

// This in-process observable mirrors the service. It never advances the timer.
internal object DiagnosticUpdates {
    var current = DiagnosticStatus()
        private set
    var listener: ((DiagnosticStatus) -> Unit)? = null

    fun publish(status: DiagnosticStatus) {
        current = status
        listener?.invoke(status)
    }
}
