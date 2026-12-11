import { WebCuePlayer, loadCueBuffers } from "../audio/web-audio.ts"
import type { WebPlaybackObservation } from "../audio/web-audio.ts"
import type { TimerConfig } from "../timer/plan.ts"
import type { TimerSignal } from "../timer/signals.ts"
import { webNowMs } from "../timer/web-clock.ts"
import { WebTimerScheduler } from "../timer/web-scheduler.ts"
import type { WebTimerObservation } from "../timer/web-scheduler.ts"
import type { TimerSnapshot, TimerTransition } from "../timer/timer.ts"

function element<T extends HTMLElement>(id: string): T {
  const match = document.getElementById(id)
  if (!match) throw new Error("Élément du diagnostic introuvable · " + id)
  return match as T
}

const start = element<HTMLButtonElement>("start")
const pause = element<HTMLButtonElement>("pause")
const resume = element<HTMLButtonElement>("resume")
const skip = element<HTMLButtonElement>("skip")
const stop = element<HTMLButtonElement>("stop")
const sound = element<HTMLButtonElement>("sound")
const scenario = element<HTMLSelectElement>("scenario")
const phase = element("phase")
const deadline = element("deadline")
const lastSignal = element("signal")
const audioStateLabel = element("audio-state")

const seconds = (value: number) => ({ hours: 0, minutes: 0, seconds: value })
const short: TimerConfig = { series: 60, preparation: seconds(3), work: seconds(1), rest: seconds(1) }
const long: TimerConfig = { series: 61, preparation: seconds(5), work: seconds(30), rest: seconds(30) }

type TimedUpdate = WebTimerObservation & { transitions: readonly TimerTransition[] }
const updates: TimedUpdate[] = []
const deliveries: { signal: TimerSignal; atMs: number }[] = []
const playback: WebPlaybackObservation[] = []
const audioStates: { state: string; atMs: number }[] = []

async function setUpDiagnostic() {
  const buffers = await loadCueBuffers(import.meta.env.BASE_URL)
  let commandId = 0
  let activating = false
  let audioState = "ready"
  let disposed = false

  const audio = new WebCuePlayer({
    buffers,
    nowMs: webNowMs,
    onPlayback: observation => playback.push(observation),
    onState(state) {
      audioState = state
      audioStates.push({ state, atMs: webNowMs() })
      audioStateLabel.textContent = "Audio · " + state
      render(scheduler.getSnapshot())
    },
  })
  const scheduler = new WebTimerScheduler({
    audio,
    publish(update, observation) {
      updates.push({ ...observation, transitions: update.transitions })
      render(update.snapshot)
    },
    onDelivery(signal, atMs) {
      deliveries.push({ signal, atMs })
      lastSignal.textContent = signal.id
    },
  })

  function render(snapshot: TimerSnapshot) {
    const running = snapshot.deadlineMs !== null
    const paused = snapshot.status === "paused"
    phase.textContent = snapshot.status + (snapshot.phase ? " · série " + snapshot.phase.series : "")
    deadline.textContent = snapshot.deadlineMs?.toString() ?? "—"
    start.disabled = activating || running || paused
    scenario.disabled = start.disabled
    pause.disabled = !running
    resume.disabled = activating || !paused
    skip.disabled = !snapshot.canSkip
    stop.disabled = !(running || paused)
    sound.disabled = activating || !running || audioState === "running"
  }

  // A blocked audio context must not leave the diagnostic controls waiting for a promise indefinitely.
  async function activateAudio(action: () => void) {
    activating = true
    render(scheduler.getSnapshot())
    let timeout: number | undefined
    try {
      const ready = await Promise.race([
        audio.unlock(),
        new Promise<boolean>(resolve => { timeout = window.setTimeout(() => resolve(false), 1500) }),
      ])
      if (disposed) return
      if (!ready) {
        audio.dispose()
        audioStateLabel.textContent = "Audio indisponible · utilisez Réactiver le son"
      }
      action()
    } finally {
      window.clearTimeout(timeout)
      activating = false
      if (!disposed) render(scheduler.getSnapshot())
    }
  }

  start.addEventListener("click", () => {
    updates.length = deliveries.length = playback.length = audioStates.length = 0
    lastSignal.textContent = "—"
    const config = scenario.value === "long" ? long : short
    void activateAudio(() => {
      const { sessionId, revision } = scheduler.getSnapshot()
      scheduler.dispatch({ type: "start", commandId: ++commandId, sessionId, observedRevision: revision, config })
    })
  })
  pause.addEventListener("click", () => {
    scheduler.dispatch({ type: "pause", commandId: ++commandId, sessionId: scheduler.getSnapshot().sessionId })
  })
  resume.addEventListener("click", () => {
    const { sessionId } = scheduler.getSnapshot()
    void activateAudio(() => scheduler.dispatch({ type: "resume", commandId: ++commandId, sessionId }))
  })
  skip.addEventListener("click", () => {
    const snapshot = scheduler.getSnapshot()
    if (snapshot.phase) scheduler.dispatch({
      type: "skip", commandId: ++commandId, sessionId: snapshot.sessionId, observedPhaseIndex: snapshot.phase.index,
    })
  })
  stop.addEventListener("click", () => {
    const { sessionId } = scheduler.getSnapshot()
    if (window.confirm("Arrêter cette séance ?")) {
      scheduler.dispatch({ type: "confirmStop", commandId: ++commandId, sessionId })
    }
  })
  sound.addEventListener("click", () => { void activateAudio(() => {}) })
  window.addEventListener("pagehide", event => {
    if (!event.persisted) {
      disposed = true
      scheduler.dispose()
    }
  })

  Object.assign(window, {
    m02Trace: () => ({ updates, deliveries, playback, audioStates, snapshot: scheduler.getSnapshot() }),
  })
  audioStateLabel.textContent = "Sons locaux prêts"
  render(scheduler.getSnapshot())
}

void setUpDiagnostic().catch(error => {
  audioStateLabel.textContent = "Audio indisponible · " + (error instanceof Error ? error.message : String(error))
})
