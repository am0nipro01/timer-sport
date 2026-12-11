import { useEffect, useState } from "react"
import { ArrowLeft, Check, CirclePause, Pause, Play, SkipForward, Square, Timer, TimerReset, Zap } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import type { TimerRequest } from "../../app-timer/timer-client.ts"
import type { TimerSnapshot } from "../../timer/timer.ts"
import { clockText } from "../configuration.ts"
import type { Translate } from "../translations.ts"
import type { ReceivedView } from "../use-timer.ts"

const MotionButton = motion.create(Button)
const phaseIcons = { preparation: Timer, work: Zap, rest: TimerReset }

function useDisplayedTime(snapshot: TimerSnapshot, receivedAt: number) {
  const [now, setNow] = useState(receivedAt)
  const running = snapshot.deadlineMs !== null
  useEffect(() => {
    if (!running) return
    let interval: number | undefined
    const updateVisibility = () => {
      window.clearInterval(interval)
      if (document.visibilityState === "visible") interval = window.setInterval(() => setNow(performance.now()), 100)
    }
    updateVisibility()
    document.addEventListener("visibilitychange", updateVisibility)
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility)
      window.clearInterval(interval)
    }
  }, [running])

  // Only interpolates displayed text from the receipt time in this WebView/browser.
  // Stop interpolating at the current phase boundary until the authority publishes again.
  const passed = running ? Math.min(snapshot.phaseRemainingMs, Math.max(0, now - receivedAt)) : 0
  return {
    phase: Math.ceil((snapshot.phaseRemainingMs - passed) / 1000),
    elapsed: Math.floor((snapshot.elapsedActiveMs + passed) / 1000),
    remaining: Math.ceil((snapshot.remainingMs - passed) / 1000),
  }
}

export function WorkoutScreen({ view, t, pending, onCommand, onBack }: {
  view: ReceivedView
  t: Translate
  pending: boolean
  onCommand: (request: TimerRequest) => void
  onBack: () => void
}) {
  const { snapshot, authority } = view.state
  const [stopRequest, setStopRequest] = useState<TimerRequest>()
  const time = useDisplayedTime(snapshot, view.receivedAt)
  const reduced = useReducedMotion()
  const { plan, phase, sessionId } = snapshot

  if (!plan) return null
  if (snapshot.status === "finished") {
    return (
      <>
        <h1 className="screen-title workout-heading" tabIndex={-1}>{t("workout")}</h1>
        <section className="workout-stage success-stage">
          <div className="workout-background" aria-hidden="true" />
          <div className="success-content">
            <div className="success-mark" aria-hidden="true"><Check size={42} /></div>
            <h2>{t("finished")}</h2>
            <p>{t("completedSeries", { count: plan.series })}</p>
            <Button size="large" onClick={onBack}><ArrowLeft size={17} aria-hidden="true" />{t("back")}</Button>
          </div>
        </section>
      </>
    )
  }
  if (!phase) return null

  const paused = snapshot.status === "paused"
  const first = phase.kind === "preparation"
  const phaseProgress = first ? 0 : phase.series / plan.series
  const nextPhase = plan.phases[phase.index + 1]
  const PhaseIcon = phaseIcons[phase.kind]
  const hourDisplay = phase.durationMs >= 3_600_000
  const skipLabel = t(first ? "firstWork" : "skip")

  return (
    <>
      <h1 className="screen-title workout-heading" tabIndex={-1}>{t("workout")}</h1>
      <section className="workout-stage" data-timer-status={snapshot.status} data-phase={phase.kind}>
        <div className="workout-background" data-series-level={phaseProgress} aria-hidden="true" />
        <div className="workout-stage-content">
          <div className="phase-labels" role="status">
            <motion.h2 className="phase-tag" key={phase.kind}
              initial={reduced ? false : { opacity: 0.65, y: 3 }}
              animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }}>
              <PhaseIcon size={17} aria-hidden="true" />{t(phase.kind)}
            </motion.h2>
            {paused && <span className="paused-tag"><CirclePause size={15} aria-hidden="true" />{t("paused")}</span>}
          </div>
          <time className="workout-clock numbers" data-hours={hourDisplay} role="timer" aria-label={t("phaseRemaining")}
            dateTime={"PT" + time.phase + "S"}>
            {clockText(time.phase, hourDisplay)}
          </time>
          <motion.p key={first ? "preparation" : phase.series} className="workout-series"
            initial={reduced ? false : { opacity: 0.65 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }}>
            {first ? t(plan.series === 1 ? "preparationOne" : "preparationSeries", { count: plan.series })
              : t("currentSeries", { current: phase.series, count: plan.series })}
          </motion.p>
          <div className="series-progress" role="progressbar" aria-label={t("progression")}
            aria-valuemin={0} aria-valuemax={plan.series} aria-valuenow={first ? 0 : phase.series}>
            <span style={{ width: (100 * phaseProgress) + "%" }} />
          </div>
        </div>
      </section>
      <dl className="workout-details">
        <div><dt>{t("activeTime")}</dt><dd className="numbers">{clockText(time.elapsed)}</dd></div>
        <div><dt>{t("sessionRemaining")}</dt><dd className="numbers">{clockText(time.remaining)}</dd></div>
        <div><dt>{t("next")}</dt><dd>{t(nextPhase?.kind ?? "nextFinish")}</dd></div>
      </dl>
      <div className="workout-controls">
        <AlertDialog open={stopRequest !== undefined} onOpenChange={open => { if (!open) setStopRequest(undefined) }}>
          <AlertDialogTrigger asChild>
            <Button className="workout-icon-button" size="icon" variant="outline" disabled={pending}
              aria-label={t("stop")} title={t("stop")}
              onClick={() => setStopRequest({ type: "confirmStop", authority, sessionId })}>
              <Square size={19} aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>{t("stopTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("stopDescription")}</AlertDialogDescription>
            <div className="dialog-actions">
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={() => { if (stopRequest) onCommand(stopRequest) }}>{t("confirmStop")}</AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
        <MotionButton className="workout-main-button" size="large" disabled={pending}
          whileTap={reduced ? undefined : { scale: 0.97 }}
          onClick={() => onCommand({ type: paused ? "resume" : "pause", authority, sessionId })}>
          {paused ? <Play size={20} fill="currentColor" aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}
          {t(paused ? "resume" : "pause")}
        </MotionButton>
        <Button className="workout-icon-button" size="icon" variant="outline" aria-label={skipLabel} title={skipLabel}
          disabled={!snapshot.canSkip || pending}
          onClick={() => onCommand({ type: "skip", authority, sessionId, observedPhaseIndex: phase.index })}>
          <SkipForward size={21} aria-hidden="true" />
        </Button>
      </div>
    </>
  )
}
