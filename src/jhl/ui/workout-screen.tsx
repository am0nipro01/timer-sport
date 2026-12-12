import { useEffect, useState } from "react"
import { ArrowLeft, ArrowRight, Check, Pause, Play, X } from "lucide-react"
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
import { WorkoutConfetti } from "./workout-confetti.tsx"
import { useWorkoutVisible, WorkoutWave } from "./workout-wave.tsx"

const MotionButton = motion.create(Button)

function useDisplayedTime(snapshot: TimerSnapshot, receivedAt: number, visible: boolean) {
  const [now, setNow] = useState(receivedAt)
  const running = snapshot.deadlineMs !== null
  useEffect(() => {
    if (!running || !visible) return
    const interval = window.setInterval(() => setNow(performance.now()), 100)
    return () => window.clearInterval(interval)
  }, [running, visible])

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
  const visible = useWorkoutVisible()
  const time = useDisplayedTime(snapshot, view.receivedAt, visible)
  const reduced = useReducedMotion()
  const { plan, phase, sessionId } = snapshot

  if (!plan) return null
  if (snapshot.status === "finished") {
    return (
      <section className="workout-stage success-stage">
        <WorkoutWave phase="work" target={1} paused={false} finished visible={visible} />
        {view.finishByMs !== undefined && <WorkoutConfetti finishByMs={view.finishByMs} />}
        <h1 className="sr-only" tabIndex={-1}>{t("workout")}</h1>
        <motion.div className="success-content"
          initial={reduced || !visible ? false : { opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduced || !visible ? 0 : 0.28 }}>
          <div className="success-mark" aria-hidden="true"><Check size={42} strokeWidth={2.2} /></div>
          <div role="status">
            <h2>{t("finished")}</h2>
            <p>{t("completedSeries", { count: plan.series })}</p>
          </div>
          <Button size="large" className="workout-main-button" onClick={onBack}>
            <ArrowLeft size={18} aria-hidden="true" />{t("back")}
          </Button>
        </motion.div>
      </section>
    )
  }
  if (!phase) return null

  const paused = snapshot.status === "paused"
  const first = phase.kind === "preparation"
  const phaseProgress = first ? 0 : phase.series / plan.series
  const nextPhase = plan.phases[phase.index + 1]
  const hourDisplay = phase.durationMs >= 3_600_000
  const skipLabel = t(first ? "firstWork" : "skip")

  return (
    <section className="workout-stage" data-timer-status={snapshot.status} data-phase={phase.kind}>
      <WorkoutWave phase={phase.kind} target={phaseProgress} paused={paused} visible={visible} />
      <h1 className="sr-only" tabIndex={-1}>{t("workout")}</h1>
      <header className="workout-header">
        <AlertDialog open={stopRequest !== undefined} onOpenChange={open => { if (!open) setStopRequest(undefined) }}>
          <AlertDialogTrigger asChild>
            <Button className="workout-side-button" size="icon" variant="ghost" disabled={pending} aria-label={t("stop")}
              onClick={() => setStopRequest({ type: "confirmStop", authority, sessionId })}>
              <X size={25} aria-hidden="true" />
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
        <dl className="workout-total">
          <dt>{t("sessionRemaining")}</dt>
          <dd className="numbers">{clockText(time.remaining)}</dd>
        </dl>
      </header>
      <div className="workout-center">
        <div className="phase-labels" role="status">
          <motion.h2 className="phase-label" key={phase.kind + phase.series}
            initial={reduced || !visible || paused ? false : { opacity: 0.72, y: 3 }}
            animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced || !visible || paused ? 0 : 0.16 }}>
            {t(phase.kind)}
            {!first && <span className="phase-index numbers" aria-hidden="true">{phase.series}/{plan.series}</span>}
            <span className="sr-only">
              {" "}{first ? t(plan.series === 1 ? "preparationOne" : "preparationSeries", { count: plan.series })
                : t("currentSeries", { current: phase.series, count: plan.series })}
            </span>
          </motion.h2>
          {paused && <p className="workout-paused">{t("paused")}</p>}
        </div>
        <time className="workout-clock numbers" data-hours={hourDisplay} role="timer" aria-label={t("phaseRemaining")}
          dateTime={"PT" + time.phase + "S"}>
          {clockText(time.phase, hourDisplay)}
        </time>
        <div className="sr-only" role="progressbar" aria-label={t("progression")}
          aria-valuemin={0} aria-valuemax={plan.series} aria-valuenow={first ? 0 : phase.series} />
      </div>
      <footer className="workout-footer">
        <dl className="workout-details">
          <div><dt>{t("activeTime")}</dt><dd className="numbers">{clockText(time.elapsed)}</dd></div>
          <div><dt>{t("next")}</dt><dd>{t(nextPhase?.kind ?? "nextFinish")}</dd></div>
        </dl>
        <div className="workout-controls">
          <MotionButton className="workout-main-button" size="large" disabled={pending}
            whileTap={reduced ? undefined : { scale: 0.975 }}
            onClick={() => onCommand({ type: paused ? "resume" : "pause", authority, sessionId })}>
            {paused ? <Play size={19} fill="currentColor" aria-hidden="true" /> : <Pause size={19} fill="currentColor" aria-hidden="true" />}
            {t(paused ? "resume" : "pause")}
          </MotionButton>
          <Button className="workout-side-button workout-skip" size="icon" variant="ghost" aria-label={skipLabel}
            disabled={!snapshot.canSkip || pending}
            onClick={() => onCommand({ type: "skip", authority, sessionId, observedPhaseIndex: phase.index })}>
            <ArrowRight size={25} aria-hidden="true" />
          </Button>
        </div>
      </footer>
    </section>
  )
}
