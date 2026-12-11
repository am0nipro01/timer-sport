import { useEffect, useRef, useState } from "react"
import type { FormEvent } from "react"
import { Card, CardDescription, CardHeader } from "@/components/ui/card"
import { createTimerClient } from "./app-timer/create-client.ts"
import type { TimerClient, TimerRequest, TimerView } from "./app-timer/timer-client.ts"
import type { TimerSnapshot } from "./timer/timer.ts"

const labels: Record<TimerSnapshot["status"], string> = {
  idle: "Prêt", preparation: "Préparation", work: "Effort", rest: "Repos",
  paused: "En pause", finished: "Terminé", stopped: "Arrêté",
}

const inputClass = "rounded border border-border bg-background px-2 py-1"
const buttonClass = "rounded border border-border px-3 py-2 disabled:opacity-50"

function duration(seconds: number) {
  return { hours: Math.floor(seconds / 3600), minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 }
}

function timeLabel(seconds: number) {
  const values = duration(seconds)
  return [values.hours, values.minutes, values.seconds].map(value => String(value).padStart(2, "0")).join(":")
}

function useDisplayedSeconds(snapshot?: TimerSnapshot, receivedAt?: number) {
  const [now, setNow] = useState(0)
  const running = snapshot?.deadlineMs != null
  useEffect(() => {
    if (!running) return
    let id: number | undefined
    const updateVisibility = () => {
      window.clearInterval(id)
      if (document.visibilityState === "visible") {
        id = window.setInterval(() => setNow(performance.now()), 100)
      }
    }
    updateVisibility()
    document.addEventListener("visibilitychange", updateVisibility)
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility)
      window.clearInterval(id)
    }
  }, [running])

  if (!snapshot) return 0
  // Only an interpolation of the native/Web snapshot using the display clock.
  const passed = running && receivedAt !== undefined ? Math.max(0, now - receivedAt) : 0
  return Math.ceil(Math.max(0, snapshot.phaseRemainingMs - passed) / 1000)
}

function message(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
    return error.code + " · " + (error instanceof Error ? error.message : "Erreur Android")
  }
  return error instanceof Error ? error.message : "Commande indisponible"
}

export function App() {
  const [client, setClient] = useState<TimerClient>()
  const [view, setView] = useState<{ state: TimerView; receivedAt: number }>()
  const [error, setError] = useState("")
  const [permission, setPermission] = useState("")
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const [stop, setStop] = useState<TimerRequest>()
  const [rounds, setRounds] = useState("2")
  const [prep, setPrep] = useState("5")
  const [work, setWork] = useState("10")
  const [rest, setRest] = useState("5")
  const state = view?.state
  const snapshot = state?.snapshot
  const seconds = useDisplayedSeconds(snapshot, view?.receivedAt)

  useEffect(() => {
    let active = true
    let adapter: TimerClient | undefined
    let unsubscribe: (() => void) | undefined
    const report = (error: unknown) => { if (active) setError(message(error)) }
    const synchronize = () => {
      if (document.visibilityState === "visible") void adapter?.synchronize().catch(report)
    }
    void createTimerClient().then(connected => {
      if (!active) {
        connected.dispose()
        return
      }
      adapter = connected
      setClient(connected)
      unsubscribe = connected.subscribe(current => {
        setView({ state: current, receivedAt: performance.now() })
        if (current.failure) setError(current.failure)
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
  }, [])

  async function send(request: TimerRequest) {
    if (!client || busy.current) return
    busy.current = true
    setPending(true)
    setError("")
    try {
      const reply = await client.dispatch(request)
      if (reply.result !== "applied") setError(reply.result)
    } catch (failure) {
      setError(message(failure))
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  const observation = state && { authority: state.authority, sessionId: state.snapshot.sessionId }
  const running = snapshot?.deadlineMs != null
  const paused = snapshot?.status === "paused"

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!state || !observation) return
    void send({ ...observation, type: "start", observedRevision: state.snapshot.revision, config: {
      series: Number(rounds), preparation: duration(Number(prep)), work: duration(Number(work)), rest: duration(Number(rest)),
    } })
  }

  function control(type: "pause" | "resume" | "skip" | "confirmStop") {
    if (!observation) return
    if (type === "confirmStop") setStop({ ...observation, type })
    else if (type === "skip" && snapshot?.phase) {
      void send({ ...observation, type, observedPhaseIndex: snapshot.phase.index })
    } else if (type !== "skip") {
      void send({ ...observation, type })
    }
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center px-6 py-10">
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-semibold">Interval Timer</h1>
          <CardDescription>Intégration M03 {client && "· " + (client.platform === "android" ? "Android" : "Web")}</CardDescription>
        </CardHeader>

        <div className="grid gap-4 px-6 pb-6">
          <form onSubmit={start} className="grid gap-2">
            {([
              ["series", "Séries", rounds, setRounds, 1, 99],
              ["preparation", "Préparation (s)", prep, setPrep, 0, 86399],
              ["work", "Effort (s)", work, setWork, 1, 86399],
              ["rest", "Repos (s)", rest, setRest, 0, 86399],
            ] as const).map(([name, label, value, setValue, min, max]) => (
              <label className="grid grid-cols-2 items-center gap-2" key={label}>
                {label}
                <input className={inputClass} name={name}
                  type="number" value={value} min={min} max={max} required
                  onChange={event => setValue(event.target.value)} />
              </label>
            ))}
            <button type="submit" className={buttonClass} disabled={!state || running || paused || pending}>Démarrer</button>
          </form>

          <section aria-label="Séance" className="grid gap-1">
            <p data-timer-status={snapshot?.status}>{snapshot ? labels[snapshot.status] : "Connexion…"}</p>
            <p>{snapshot?.phase ? labels[snapshot.phase.kind] + " · Série " + snapshot.phase.series + "/" + snapshot.plan?.series : "—"}</p>
            <p aria-label="Temps restant" className="text-3xl tabular-nums">{timeLabel(seconds)}</p>
          </section>

          <div className="flex flex-wrap gap-2">
            <button className={buttonClass} disabled={(!running && !paused) || pending}
              onClick={() => control(paused ? "resume" : "pause")}>{paused ? "Reprendre" : "Pause"}</button>
            <button className={buttonClass} disabled={!snapshot?.canSkip || pending} onClick={() => control("skip")}>Sauter</button>
            <button className={buttonClass} disabled={(!running && !paused) || pending} onClick={() => control("confirmStop")}>Arrêter</button>
            <button className={buttonClass} disabled={!client || pending} onClick={() => {
              setError("")
              void client?.synchronize().catch(failure => setError(message(failure)))
            }}>Relire la séance</button>
          </div>

          {stop && <div role="alertdialog" aria-label="Confirmer l’arrêt" className="grid gap-2">
            <p>Arrêter cette séance ?</p>
            <div className="flex flex-wrap gap-2">
              <button className={buttonClass} onClick={() => setStop(undefined)}>Annuler</button>
              <button className={buttonClass} disabled={pending} onClick={() => {
                setStop(undefined)
                void send(stop)
              }}>Confirmer l’arrêt</button>
            </div>
          </div>}

          {client?.requestNotificationPermission && <button className={buttonClass} onClick={() => {
            void client.requestNotificationPermission?.().then(result => {
              setPermission(result.enabled ? "Notifications autorisées" : "Notifications masquées")
            }).catch(failure => setError(message(failure)))
          }}>Autoriser les notifications</button>}
          {permission && <p role="status">{permission}</p>}
          {error && <p role="alert">{error}</p>}
        </div>
      </Card>
    </main>
  )
}
