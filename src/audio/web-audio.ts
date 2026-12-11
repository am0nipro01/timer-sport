import { isSignalCurrent } from "../timer/signals.ts"
import type { SignalType, TimerSignal } from "../timer/signals.ts"
import type { MonotonicClock, TimerSnapshot } from "../timer/timer.ts"

export const CUE_FILES = {
  prepCountdown: "prep_countdown.wav",
  workStarted: "work_started.wav",
  workCountdown: "work_countdown.wav",
  restStarted: "rest_started.wav",
  restCountdown: "rest_countdown.wav",
  finalWorkCountdown: "final_work_countdown.wav",
  finished: "finished.wav",
} satisfies Record<SignalType, string>

export async function loadCueBuffers(
  baseUrl: string,
  fetchAsset: typeof fetch = globalThis.fetch,
  decoder: Pick<BaseAudioContext, "decodeAudioData"> = new OfflineAudioContext(1, 1, 48_000),
  signal?: AbortSignal,
): Promise<ReadonlyMap<SignalType, AudioBuffer>> {
  const types = Object.keys(CUE_FILES) as SignalType[]
  const entries = await Promise.all(types.map(async type => {
    const file = CUE_FILES[type]
    const response = await fetchAsset(baseUrl + "sounds/" + file, signal ? { signal } : undefined)
    if (!response.ok) throw new Error(file + " · HTTP " + response.status)
    try {
      const encoded = await response.arrayBuffer()
      signal?.throwIfAborted()
      return [type, await decoder.decodeAudioData(encoded)] as const
    } catch (error) {
      throw new Error(file + " · décodage impossible", { cause: error })
    }
  }))
  return new Map(entries)
}

type PlaybackResult = "submitted" | "ended" | "canceled" | "expired" | "invalidated"
  | "duplicate" | "unavailable" | "error"

export type WebPlaybackObservation = Readonly<{
  id: string
  result: PlaybackResult
  atMs: number
  audioContextTimeS: number | null
}>

type ActiveCue = { signal: TimerSignal; source: AudioBufferSourceNode }

type WebCuePlayerOptions = {
  buffers: ReadonlyMap<SignalType, AudioBuffer>
  nowMs: MonotonicClock
  createContext?: () => AudioContext
  onPlayback?: (observation: WebPlaybackObservation) => void
  onState?: (state: string) => void
}

export class WebCuePlayer {
  readonly #options: WebCuePlayerOptions
  readonly #seen = new Set<string>()
  #context: AudioContext | null = null
  #snapshot: TimerSnapshot | null = null
  #active: ActiveCue | null = null

  constructor(options: WebCuePlayerOptions) {
    this.#options = options
  }

  // Invoke directly in the gesture handler before awaiting anything.
  async unlock(): Promise<boolean> {
    let context = this.#context
    try {
      if (!context || context.state === "closed") {
        context = this.#options.createContext?.() ?? new AudioContext({ latencyHint: "interactive" })
        this.#context = context
        context.addEventListener("statechange", this.#onStateChange)
      }
      if (context.state !== "running") await context.resume()
      if (this.#context !== context) return false
      this.#onStateChange()
      return context.state === "running"
    } catch {
      if (this.#context === context) {
        this.#closeContext("error")
        this.#options.onState?.("error")
      }
      return false
    }
  }

  updateSnapshot(snapshot: TimerSnapshot): void {
    const previous = this.#snapshot
    if (snapshot.sessionId !== previous?.sessionId) this.#seen.clear()
    this.#snapshot = snapshot
    const signal = this.#active?.signal
    const phaseIndex = snapshot.status === "finished" ? (snapshot.plan?.phases.length ?? 0) - 1 : snapshot.phase?.index
    if (signal && (signal.sessionId !== snapshot.sessionId || signal.signalEpoch !== snapshot.signalEpoch
      || signal.phaseIndex !== phaseIndex || (snapshot.status === "finished" && signal.type !== "finished"))) {
      this.#stopActive()
    }
    if ((snapshot.status === "paused" || snapshot.status === "stopped")
      && (snapshot.status !== previous?.status || snapshot.signalEpoch !== previous.signalEpoch)) {
      this.#closeContext()
    }
  }

  play(signal: TimerSignal): void {
    if (this.#seen.has(signal.id)) {
      this.#observe(signal, "duplicate")
      return
    }

    const rejection = this.#invalidReason(signal)
    if (rejection) {
      this.#observe(signal, rejection)
      return
    }

    this.#seen.add(signal.id)
    const context = this.#context
    const buffer = this.#options.buffers.get(signal.type)
    if (!context || context.state !== "running" || !buffer) {
      this.#observe(signal, "unavailable")
      return
    }

    this.#stopActive()
    let source: AudioBufferSourceNode | undefined
    try {
      source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)

      // Connecting the node can take time. Recheck using the current monotonic time.
      const rejectionBeforeStart = this.#invalidReason(signal)
      if (rejectionBeforeStart) {
        source.disconnect()
        this.#observe(signal, rejectionBeforeStart)
        return
      }

      const cue = { signal, source }
      source.onended = () => {
        if (this.#active !== cue) return
        this.#active = null
        cue.source.disconnect()
        this.#observe(signal, "ended")
        if (this.#snapshot?.status === "finished") this.#closeContext()
      }
      const audioContextTimeS = context.currentTime
      source.start()
      this.#active = cue
      this.#observe(signal, "submitted", audioContextTimeS)
    } catch {
      source?.disconnect()
      this.#observe(signal, "error")
    }
  }

  finish(): void {
    if (this.#active?.signal.type !== "finished") this.#closeContext()
  }

  dispose(): void {
    this.#closeContext()
    this.#seen.clear()
    this.#snapshot = null
  }

  #invalidReason(signal: TimerSignal): "expired" | "invalidated" | null {
    const nowMs = this.#options.nowMs()
    if (nowMs > signal.scheduledAtMs + signal.validForMs) return "expired"
    return this.#snapshot && isSignalCurrent(signal, this.#snapshot, nowMs) ? null : "invalidated"
  }

  #onStateChange = (): void => {
    const state = this.#context?.state
    if (!state) return
    if (state !== "running") this.#stopActive()
    this.#options.onState?.(state)
    if (state !== "running" && this.#snapshot?.status === "finished") this.#closeContext()
  }

  #closeContext(onClose: "closed" | "error" = "closed"): void {
    this.#stopActive()
    const context = this.#context
    if (!context) return
    this.#context = null
    context.removeEventListener("statechange", this.#onStateChange)
    if (context.state === "closed") {
      this.#options.onState?.(onClose)
      return
    }
    void context.close().then(
      () => { if (!this.#context) this.#options.onState?.(onClose) },
      () => { if (!this.#context) this.#options.onState?.("error") },
    )
  }

  #stopActive(): void {
    const cue = this.#active
    if (!cue) return
    this.#active = null
    cue.source.onended = null
    try {
      cue.source.stop()
    } finally {
      cue.source.disconnect()
      this.#observe(cue.signal, "canceled")
    }
  }

  #observe(signal: TimerSignal, result: PlaybackResult, audioContextTimeS: number | null = null): void {
    this.#options.onPlayback?.({ id: signal.id, result, atMs: this.#options.nowMs(), audioContextTimeS })
  }
}
