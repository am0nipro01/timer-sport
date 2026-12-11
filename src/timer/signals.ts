import type { Phase } from "./plan.ts"
import type { TimerSnapshot } from "./timer.ts"

export const SIGNAL_VALID_FOR_MS = 250

export type SignalType =
  | "prepCountdown"
  | "workStarted"
  | "workCountdown"
  | "restStarted"
  | "restCountdown"
  | "finalWorkCountdown"
  | "finished"

export type CountdownSeconds = 1 | 2 | 3

export type SignalMarker = Readonly<{
  type: SignalType
  countdownSeconds: CountdownSeconds | null
  remainingMs: number
}>

export type TimerSignal = Readonly<{
  id: string
  sessionId: number
  revision: number
  signalEpoch: number
  phaseIndex: number
  type: SignalType
  countdownSeconds: CountdownSeconds | null
  scheduledAtMs: number
  validForMs: number
}>

export function phaseSignalMarkers(phase: Phase, final: boolean): SignalMarker[] {
  const markers: SignalMarker[] = []
  let countdown: SignalType
  switch (phase.kind) {
    case "preparation":
      countdown = "prepCountdown"
      break
    case "work":
      markers.push({ type: "workStarted", countdownSeconds: null, remainingMs: phase.durationMs })
      countdown = final ? "finalWorkCountdown" : "workCountdown"
      break
    case "rest":
      markers.push({ type: "restStarted", countdownSeconds: null, remainingMs: phase.durationMs })
      countdown = "restCountdown"
      break
  }

  for (const seconds of [3, 2, 1] as const) {
    const remainingMs = seconds * 1000
    if (remainingMs < phase.durationMs || (remainingMs === phase.durationMs && phase.kind === "preparation")) {
      markers.push({ type: countdown, countdownSeconds: seconds, remainingMs })
    }
  }
  return markers
}

export function isSignalCurrent(signal: TimerSignal, snapshot: TimerSnapshot, nowMs: number): boolean {
  if (!Number.isSafeInteger(nowMs)
    || signal.sessionId !== snapshot.sessionId || signal.signalEpoch !== snapshot.signalEpoch
    || signal.revision > snapshot.revision
    || nowMs < signal.scheduledAtMs || nowMs > signal.scheduledAtMs + signal.validForMs) return false

  if (signal.type === "finished") {
    return snapshot.status === "finished" && snapshot.plan?.phases.length === signal.phaseIndex + 1
  }

  return snapshot.deadlineMs !== null && nowMs < snapshot.deadlineMs
    && snapshot.phase?.index === signal.phaseIndex
}
