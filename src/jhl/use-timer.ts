import { useEffect, useRef, useState } from "react"
import { createTimerClient } from "../app-timer/create-client.ts"
import type { TimerClient, TimerRequest, TimerView } from "../app-timer/timer-client.ts"
import type { Language } from "./language.ts"
import type { MessageKey } from "./translations.ts"

export type ReceivedView = { state: TimerView; receivedAt: number; finishByMs?: number }

function errorKey(error: unknown): MessageKey | undefined {
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined
  switch (code) {
    case "audioCanceled": return undefined
    case "audioTimeout": return "audioTimeout"
    case "audioUnavailable": return "audioUnavailable"
    case "audioLoadTimeout":
    case "audioLoadFailed": return "nativeAudioError"
    case "serviceFailed":
    case "serviceInterrupted": return "nativeFailure"
    default: return "timerUnavailable"
  }
}

export function useTimer(language: Language, languageReady: boolean) {
  const [client, setClient] = useState<TimerClient>()
  const [view, setView] = useState<ReceivedView>()
  const [error, setError] = useState<MessageKey>()
  const [languageFailed, setLanguageFailed] = useState(false)
  const [pending, setPending] = useState<TimerRequest["type"]>()
  const [connection, setConnection] = useState(0)
  const busy = useRef(false)

  useEffect(() => {
    let active = true
    let adapter: TimerClient | undefined
    let unsubscribe: (() => void) | undefined
    const report = (failure: unknown) => { if (active) setError(errorKey(failure)) }
    const synchronize = () => {
      if (document.visibilityState === "visible" && adapter?.platform === "android") {
        void adapter.synchronize().catch(report)
      }
    }
    void createTimerClient().then(connected => {
      if (!active) {
        connected.dispose()
        return
      }
      adapter = connected
      setClient(connected)
      unsubscribe = connected.subscribe((current, finishByMs) => {
        const receivedAt = performance.now()
        const celebrate = current.snapshot.status === "finished" && current.snapshot.sessionId !== null
          && finishByMs !== undefined && receivedAt <= finishByMs && document.visibilityState === "visible"
          && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        setView({ state: current, receivedAt, finishByMs: celebrate ? finishByMs : undefined })
        if (current.failure) setError("nativeFailure")
      })
      return connected.synchronize()
    }).catch(report)
    document.addEventListener("visibilitychange", synchronize)
    return () => {
      active = false
      document.removeEventListener("visibilitychange", synchronize)
      unsubscribe?.()
      adapter?.dispose()
    }
  }, [connection])

  useEffect(() => {
    if (!client?.setLanguage || !languageReady) return
    let active = true
    void client.setLanguage(language)
      .then(() => { if (active) setLanguageFailed(false) })
      .catch(() => { if (active) setLanguageFailed(true) })
    return () => { active = false }
  }, [client, language, languageReady])

  async function send(request: TimerRequest) {
    if (!client || busy.current) return
    busy.current = true
    setPending(request.type)
    setError(undefined)
    try {
      if (request.type === "start" && client.setLanguage && languageReady) {
        await client.setLanguage(language).catch(() => setLanguageFailed(true))
      }
      const reply = await client.dispatch(request)
      if (reply.result !== "applied") {
        setError(reply.result === "invalidConfiguration" ? "configRejected" : "timerChanged")
      }
    } catch (failure) {
      setError(errorKey(failure))
    } finally {
      busy.current = false
      setPending(undefined)
    }
  }

  function reconnect() {
    setError(undefined)
    setView(undefined)
    setClient(undefined)
    setConnection(value => value + 1)
  }

  return {
    view, send, pending, error, languageFailed, reconnect,
    audioPending: client?.platform === "web" && (pending === "start" || pending === "resume"),
    cancelAudio: client?.cancelAudioPreparation,
  }
}
