import { loadCueBuffers, WebCuePlayer } from "../audio/web-audio.ts"
import { createPlan } from "../timer/plan.ts"
import type { SignalType } from "../timer/signals.ts"
import type { TimerSnapshot } from "../timer/timer.ts"
import { webNowMs } from "../timer/web-clock.ts"
import { WebTimerScheduler } from "../timer/web-scheduler.ts"
import type { TimerClient, TimerView } from "./timer-client.ts"

export function createWebClient(): TimerClient {
  const buffers = new Map<SignalType, AudioBuffer>()
  const audio = new WebCuePlayer({ buffers, nowMs: webNowMs })
  const listeners = new Set<(state: TimerView) => void>()
  let disposed = false
  let preparing = false
  let commandId = 0

  const scheduler = new WebTimerScheduler({ audio, publish: update => publish(update.snapshot) })
  let state: TimerView = { authority: "web", sequence: 0, snapshot: scheduler.getSnapshot(), failure: null }

  function publish(snapshot: TimerSnapshot) {
    if (state.snapshot === snapshot) return
    state = { ...state, sequence: state.sequence + 1, snapshot }
    for (const listener of listeners) listener(state)
  }

  async function prepareAudio() {
    // Unlock immediately in the user gesture, including the first start before the buffers arrive.
    const unlocked = audio.unlock()
    try {
      if (buffers.size === 0) {
        const [loaded, ready] = await Promise.all([loadCueBuffers(import.meta.env.BASE_URL), unlocked])
        if (!ready) throw new Error("Audio Web indisponible")
        for (const [type, buffer] of loaded) buffers.set(type, buffer)
      } else if (!await unlocked) {
        throw new Error("Audio Web indisponible")
      }
    } catch (error) {
      audio.dispose()
      throw error
    } finally {
      if (disposed) audio.dispose()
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
      const id = ++commandId
      const { snapshot } = state
      if (request.authority !== state.authority) return { commandId: id, result: "wrongSession", state }
      if (preparing) return { commandId: id, result: "unavailable", state }
      const canStart = snapshot.status === "idle" || snapshot.status === "finished" || snapshot.status === "stopped"
      const shouldUnlock = request.sessionId === snapshot.sessionId && (
        (request.type === "start" && canStart && request.observedRevision === snapshot.revision && createPlan(request.config))
        || (request.type === "resume" && snapshot.status === "paused")
      )
      if (shouldUnlock) {
        preparing = true
        try {
          await prepareAudio()
        } finally {
          preparing = false
        }
      }
      const update = scheduler.dispatch({ ...request, commandId: id })
      if (shouldUnlock && update.commandResult !== "applied" && update.snapshot.deadlineMs === null) {
        audio.dispose()
      }
      return { commandId: id, result: update.commandResult!, state }
    },
    dispose() {
      disposed = true
      scheduler.dispose()
      listeners.clear()
    },
  }
}
