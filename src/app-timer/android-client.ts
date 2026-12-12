import type { Language } from "../jhl/language.ts"
import type { PluginListenerHandle } from "@capacitor/core"
import { SIGNAL_VALID_FOR_MS } from "../timer/signals.ts"
import type { TimerClient, TimerListener, TimerReply, TimerRequest, TimerView } from "./timer-client.ts"

type AndroidPublication = TimerView & Readonly<{ finishUntilEpochMs?: number }>

export interface AndroidTimerPlugin {
  start(request: TimerRequest): Promise<TimerReply>
  pause(request: TimerRequest): Promise<TimerReply>
  resume(request: TimerRequest): Promise<TimerReply>
  skip(request: TimerRequest): Promise<TimerReply>
  confirmStop(request: TimerRequest): Promise<TimerReply>
  getSnapshot(): Promise<TimerView>
  addListener(event: "snapshot", listener: (state: AndroidPublication) => void): Promise<PluginListenerHandle>
  setTheme(options: { dark: boolean }): Promise<void>
  setLanguage(options: { language: Language }): Promise<void>
}

export function createAndroidClient(plugin: AndroidTimerPlugin): TimerClient {
  const listeners = new Set<TimerListener>()
  let subscription: Promise<PluginListenerHandle> | undefined
  let latest: TimerView | undefined
  let disposed = false

  function accept(state: TimerView, finishByMs?: number): TimerView {
    if (disposed) return state
    if (!state?.snapshot || typeof state.authority !== "string"
      || !Number.isSafeInteger(state.sequence) || state.sequence < 0
      || !Number.isSafeInteger(state.snapshot.revision) || state.snapshot.revision < 0) {
      throw new Error("Publication Android invalide")
    }
    if (latest && (state.sequence <= latest.sequence
      || (state.authority === latest.authority && state.snapshot.revision <= latest.snapshot.revision))) {
      return latest
    }
    const sameFinishedSession = latest?.snapshot.status === "finished" && latest.authority === state.authority
      && latest.snapshot.sessionId === state.snapshot.sessionId
    latest = state
    for (const listener of listeners) listener(state, sameFinishedSession ? undefined : finishByMs)
    return state
  }

  async function connect() {
    if (disposed) throw new Error("Bridge Android fermé")
    subscription ??= plugin.addListener("snapshot", ({ finishUntilEpochMs, ...state }) => {
      const remaining = (finishUntilEpochMs ?? 0) - Date.now()
      // The WebView and service share wall time only for the bridge hop. Keep the remaining budget monotonic in JS.
      const finishByMs = remaining >= 0 && remaining <= SIGNAL_VALID_FOR_MS ? performance.now() + remaining : undefined
      accept(state, finishByMs)
    }).catch((error: unknown) => {
      subscription = undefined
      throw error
    })
    await subscription
    if (disposed) throw new Error("Bridge Android fermé")
  }

  return {
    platform: "android",
    subscribe(listener) {
      listeners.add(listener)
      if (latest) listener(latest)
      return () => { listeners.delete(listener) }
    },
    async synchronize() {
      // Capacitor forwards addListener before getSnapshot on the same plugin queue.
      await connect()
      return accept(await plugin.getSnapshot())
    },
    async dispatch(request) {
      await connect()
      const reply = await plugin[request.type](request)
      accept(reply.state)
      return reply
    },
    setLanguage: language => plugin.setLanguage({ language }),
    dispose() {
      if (disposed) return
      disposed = true
      listeners.clear()
      void subscription?.then(handle => handle.remove()).catch(() => undefined)
    },
  }
}
