import { loadCueBuffers, WebCuePlayer } from "../audio/web-audio.ts"
import { createScreenWakeLock } from "../pwa/screen-wake-lock.ts"
import { createPlan } from "../timer/plan.ts"
import type { SignalType } from "../timer/signals.ts"
import type { TimerSnapshot } from "../timer/timer.ts"
import { webNowMs } from "../timer/web-clock.ts"
import { WebTimerScheduler } from "../timer/web-scheduler.ts"
import type { TimerClient, TimerListener, TimerView } from "./timer-client.ts"

export const WEB_AUDIO_TIMEOUT_MS = 3_000

class AudioPreparationError extends Error {
  constructor(readonly code: "audioUnavailable" | "audioTimeout" | "audioCanceled", cause?: unknown) {
    super(code, { cause })
  }
}

export function createWebClient(): TimerClient {
  const buffers = new Map<SignalType, AudioBuffer>()
  const audio = new WebCuePlayer({ buffers, nowMs: webNowMs })
  const screen = createScreenWakeLock(document, navigator.wakeLock)
  const listeners = new Set<TimerListener>()
  let disposed = false
  let audioAttempt: AbortController | undefined
  let commandId = 0

  const scheduler = new WebTimerScheduler({
    audio,
    publish(update) {
      const finish = update.signals.find(signal => signal.type === "finished")
      publish(update.snapshot, finish && finish.scheduledAtMs + finish.validForMs)
    },
  })
  let state: TimerView = { authority: "web", sequence: 0, snapshot: scheduler.getSnapshot(), failure: null }

  function publish(snapshot: TimerSnapshot, finishByMs?: number) {
    if (state.snapshot === snapshot) return
    screen.setActive(snapshot.deadlineMs !== null)
    state = { ...state, sequence: state.sequence + 1, snapshot }
    for (const listener of listeners) listener(state, finishByMs)
  }

  function cancelAudioPreparation() {
    audioAttempt?.abort(new AudioPreparationError("audioCanceled"))
  }

  async function prepareAudio() {
    const attempt = new AbortController()
    const { signal } = attempt
    audioAttempt = attempt
    const canceled = new Promise<never>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true })
    })
    const deadline = setTimeout(() => attempt.abort(new AudioPreparationError("audioTimeout")), WEB_AUDIO_TIMEOUT_MS)
    // WebKit requires this call directly in the user gesture, before waiting for asset reads.
    const unlocked = audio.unlock().then(ready => {
      if (!ready) throw new AudioPreparationError("audioUnavailable")
    })
    try {
      const loaded = buffers.size === 0
        ? loadCueBuffers(import.meta.env.BASE_URL, undefined, undefined, signal)
        : Promise.resolve(undefined)
      const [cues] = await Promise.race([Promise.all([loaded, unlocked]), canceled])
      signal.throwIfAborted()
      if (cues) for (const [type, buffer] of cues) buffers.set(type, buffer)
    } catch (error) {
      attempt.abort(error)
      audio.dispose()
      if (error instanceof AudioPreparationError) throw error
      throw new AudioPreparationError("audioUnavailable", error)
    } finally {
      clearTimeout(deadline)
      audioAttempt = undefined
    }
  }

  return {
    platform: "web",
    subscribe(listener) {
      listeners.add(listener)
      listener(state)
      return () => { listeners.delete(listener) }
    },
    async synchronize() {
      scheduler.refresh()
      return state
    },
    async dispatch(request) {
      if (disposed) throw new Error("Timer client disposed")
      const id = ++commandId
      const { snapshot } = state
      if (request.authority !== state.authority) return { commandId: id, result: "wrongSession", state }
      if (audioAttempt) return { commandId: id, result: "unavailable", state }
      const canStart = snapshot.status === "idle" || snapshot.status === "finished" || snapshot.status === "stopped"
      const shouldUnlock = request.sessionId === snapshot.sessionId && (
        (request.type === "start" && canStart && request.observedRevision === snapshot.revision && createPlan(request.config))
        || (request.type === "resume" && snapshot.status === "paused")
      )
      if (shouldUnlock) await prepareAudio()
      if (disposed) throw new AudioPreparationError("audioCanceled")

      const update = scheduler.dispatch({ ...request, commandId: id })
      if (shouldUnlock && update.commandResult !== "applied" && update.snapshot.deadlineMs === null) {
        audio.dispose()
      }
      return { commandId: id, result: update.commandResult!, state }
    },
    cancelAudioPreparation,
    dispose() {
      disposed = true
      cancelAudioPreparation()
      screen.dispose()
      scheduler.dispose()
      listeners.clear()
    },
  }
}
