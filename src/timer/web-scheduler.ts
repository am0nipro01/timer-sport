import type { WebCuePlayer } from "../audio/web-audio.ts"
import type { TimerSignal } from "./signals.ts"
import { TimerEngine } from "./timer.ts"
import type { MonotonicClock, TimerCommand, TimerUpdate } from "./timer.ts"
import { webNowMs } from "./web-clock.ts"

export type WebTimerObservation = Readonly<{
  trigger: "command" | "timeout" | "visible" | "snapshot"
  wakeAtMs: number | null
  callbackAtMs: number
  publishedAtMs: number
}>

type WebSchedulerOptions = {
  nowMs?: MonotonicClock
  callbacks?: {
    schedule: (callback: () => void, delayMs: number) => number
    cancel: (id: number) => void
  }
  visibility?: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">
  audio: Pick<WebCuePlayer, "updateSnapshot" | "play" | "finish" | "dispose">
  publish: (update: TimerUpdate, observation: WebTimerObservation) => void
  onDelivery?: (signal: TimerSignal, atMs: number) => void
}

export class WebTimerScheduler {
  readonly #options: WebSchedulerOptions
  readonly #nowMs: MonotonicClock
  readonly #engine: TimerEngine
  readonly #visibility: NonNullable<WebSchedulerOptions["visibility"]>
  readonly #callbacks: NonNullable<WebSchedulerOptions["callbacks"]>
  #wakeup: number | null = null
  #generation = 0
  #listening = false
  #disposed = false

  constructor(options: WebSchedulerOptions) {
    this.#options = options
    this.#nowMs = options.nowMs ?? webNowMs
    this.#engine = new TimerEngine(this.#nowMs)
    this.#visibility = options.visibility ?? document
    this.#callbacks = options.callbacks ?? {
      schedule: (callback, delayMs) => window.setTimeout(callback, delayMs),
      cancel: id => window.clearTimeout(id),
    }
  }

  getSnapshot() {
    return this.#engine.getSnapshot()
  }

  refresh(): TimerUpdate {
    if (this.#disposed) throw new Error("Planificateur fermé")
    return this.#run("snapshot", null, () => this.#engine.refresh())
  }

  dispatch(command: TimerCommand): TimerUpdate {
    if (this.#disposed) throw new Error("Planificateur fermé")
    return this.#run("command", null, () => this.#engine.dispatch(command))
  }

  dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#cancelWakeup()
    this.#listen(false)
    this.#options.audio.dispose()
  }

  #run(trigger: WebTimerObservation["trigger"], wakeAtMs: number | null, operation: () => TimerUpdate): TimerUpdate {
    const callbackAtMs = this.#nowMs()
    this.#cancelWakeup()
    const generation = this.#generation
    const update = operation()
    const { audio, publish, onDelivery } = this.#options

    publish(update, { trigger, wakeAtMs, callbackAtMs, publishedAtMs: this.#nowMs() })
    if (generation !== this.#generation) return update
    audio.updateSnapshot(update.snapshot)
    for (const signal of update.signals) {
      onDelivery?.(signal, this.#nowMs())
      audio.play(signal)
    }
    if (update.snapshot.status === "finished") audio.finish()
    if (generation === this.#generation) this.#schedule(update.snapshot.nextWakeAtMs)
    return update
  }

  #schedule(wakeAtMs: number | null): void {
    this.#listen(wakeAtMs !== null)
    if (wakeAtMs === null) return

    const generation = this.#generation
    const delayMs = Math.max(0, wakeAtMs - this.#nowMs())
    this.#wakeup = this.#callbacks.schedule(() => {
      if (generation !== this.#generation) return
      this.#wakeup = null
      this.#run("timeout", wakeAtMs, () => this.#engine.refresh())
    }, delayMs)
  }

  #cancelWakeup(): void {
    this.#generation += 1
    if (this.#wakeup === null) return
    this.#callbacks.cancel(this.#wakeup)
    this.#wakeup = null
  }

  #listen(active: boolean): void {
    if (active === this.#listening) return
    this.#listening = active
    if (active) this.#visibility.addEventListener("visibilitychange", this.#onVisibility)
    else this.#visibility.removeEventListener("visibilitychange", this.#onVisibility)
  }

  #onVisibility = (): void => {
    if (!this.#listening || this.#visibility.visibilityState !== "visible") return
    this.#run("visible", null, () => this.#engine.refresh())
  }
}
