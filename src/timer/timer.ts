import { createPlan, MAX_PLANNED_MS } from "./plan.ts"
import type { Phase, PhaseKind, TimerConfig, TimerPlan } from "./plan.ts"
import { isSignalCurrent, phaseSignalMarkers, SIGNAL_VALID_FOR_MS } from "./signals.ts"
import type { SignalMarker, TimerSignal } from "./signals.ts"

export type MonotonicClock = () => number
export type TimerStatus = "idle" | PhaseKind | "paused" | "finished" | "stopped"

export type TimerSnapshot = Readonly<{
  sessionId: number | null
  revision: number
  signalEpoch: number
  status: TimerStatus
  plan: TimerPlan | null
  phase: Phase | null
  phaseRemainingMs: number
  phaseRemainingSeconds: number
  plannedMs: number
  elapsedActiveMs: number
  skippedMs: number
  remainingMs: number
  remainingSeconds: number
  progressMs: number
  deadlineMs: number | null
  nextWakeAtMs: number | null
  canSkip: boolean
}>

type CommandEnvelope = Readonly<{ commandId: number; sessionId: number | null }>

export type TimerCommand = CommandEnvelope & (
  | Readonly<{ type: "start"; observedRevision: number; config: TimerConfig }>
  | Readonly<{ type: "pause" | "resume" | "confirmStop" }>
  | Readonly<{ type: "skip"; observedPhaseIndex: number }>
)

export type CommandResult =
  | "applied"
  | "invalidCommand"
  | "invalidConfiguration"
  | "wrongSession"
  | "staleCommand"
  | "staleStart"
  | "stalePhase"
  | "unavailable"

export type TimerTransition = Readonly<{
  sessionId: number
  atMs: number
  cause: TimerCommand["type"] | "deadline"
  status: Exclude<TimerStatus, "idle">
  phaseIndex: number | null
}>

export type TimerUpdate = Readonly<{
  snapshot: TimerSnapshot
  transitions: readonly TimerTransition[]
  signals: readonly TimerSignal[]
  commandResult: CommandResult | null
}>

type Session = {
  id: number
  plan: TimerPlan
  status: Exclude<TimerStatus, "idle">
  phase: Phase | null
  phaseRemainingMs: number
  elapsedActiveMs: number
  skippedMs: number
  deadlineMs: number | null
  markers: readonly SignalMarker[]
  nextMarkerIndex: number
  signalEpoch: number
}

type DueSignal = Pick<TimerSignal, "phaseIndex" | "type" | "countdownSeconds" | "scheduledAtMs">

function isNonNegativeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}

export class TimerEngine {
  readonly #clock: MonotonicClock
  #session: Session | null = null
  #lastCommandId = 0
  #lastObservedMs = 0
  #snapshot = this.#makeSnapshot(0)

  constructor(clock: MonotonicClock) {
    this.#clock = clock
  }

  getSnapshot(): TimerSnapshot {
    return this.#snapshot
  }

  refresh(): TimerUpdate {
    return this.#update(null)
  }

  dispatch(command: TimerCommand): TimerUpdate {
    return this.#update({ command })
  }

  #update(request: { command: TimerCommand } | null): TimerUpdate {
    const nowMs = this.#clock()
    if (!isNonNegativeInteger(nowMs) || nowMs < this.#lastObservedMs
      || nowMs > Number.MAX_SAFE_INTEGER - MAX_PLANNED_MS - SIGNAL_VALID_FOR_MS) {
      throw new RangeError("Horloge monotone invalide")
    }
    this.#lastObservedMs = nowMs

    const transitions: TimerTransition[] = []
    let due = this.#advance(nowMs, transitions)
    const commandResult = request === null ? null : this.#apply(request.command, nowMs, transitions)
    if (commandResult === "applied") {
      due = this.#session ? this.#takeDueSignal(this.#session, nowMs) : null
    }
    const elapsedActiveMs = this.#session?.elapsedActiveMs ?? 0
    if (transitions.length > 0 || elapsedActiveMs !== this.#snapshot.elapsedActiveMs) {
      this.#snapshot = this.#makeSnapshot(this.#snapshot.revision + 1)
    }

    const signals: TimerSignal[] = []
    if (due && this.#session) {
      const { id: sessionId, signalEpoch } = this.#session
      const signal: TimerSignal = {
        ...due,
        id: `${sessionId}:${due.phaseIndex}:${due.type}:${due.countdownSeconds ?? 0}`,
        sessionId,
        signalEpoch,
        revision: this.#snapshot.revision,
        validForMs: SIGNAL_VALID_FOR_MS,
      }
      if (isSignalCurrent(signal, this.#snapshot, nowMs)) signals.push(signal)
    }
    return { snapshot: this.#snapshot, transitions, signals, commandResult }
  }

  #advance(nowMs: number, transitions: TimerTransition[]): DueSignal | null {
    const session = this.#session
    if (!session) return null

    while (session.deadlineMs !== null && session.phase) {
      const deadlineMs = session.deadlineMs
      const index = session.phase.index
      if (nowMs < deadlineMs) {
        const remainingMs = deadlineMs - nowMs
        session.elapsedActiveMs += session.phaseRemainingMs - remainingMs
        session.phaseRemainingMs = remainingMs
        return this.#takeDueSignal(session, nowMs)
      }

      session.elapsedActiveMs += session.phaseRemainingMs
      const nextPhase = session.plan.phases[index + 1]
      if (!nextPhase) {
        session.status = "finished"
        session.phase = null
        session.phaseRemainingMs = 0
        session.deadlineMs = null
        transitions.push(this.#transition(session, "deadline", deadlineMs))
        return { phaseIndex: index, type: "finished", countdownSeconds: null, scheduledAtMs: deadlineMs }
      }
      this.#enter(session, nextPhase, deadlineMs)
      transitions.push(this.#transition(session, "deadline", deadlineMs))
    }
    return null
  }

  #takeDueSignal(session: Session, nowMs: number): DueSignal | null {
    const { deadlineMs, phase } = session
    if (deadlineMs === null || !phase) return null

    // Consuming every reached marker also makes a repeated refresh or a resume silent.
    let due: DueSignal | null = null
    while (session.nextMarkerIndex < session.markers.length) {
      const marker = session.markers[session.nextMarkerIndex]
      const scheduledAtMs = deadlineMs - marker.remainingMs
      if (scheduledAtMs > nowMs) break
      session.nextMarkerIndex += 1
      due = { phaseIndex: phase.index, type: marker.type, countdownSeconds: marker.countdownSeconds, scheduledAtMs }
    }
    return due
  }

  #apply(command: TimerCommand, nowMs: number, transitions: TimerTransition[]): CommandResult {
    if (!command || !Number.isSafeInteger(command.commandId) || command.commandId <= 0
      || (command.sessionId !== null && (!Number.isSafeInteger(command.sessionId) || command.sessionId <= 0))) {
      return "invalidCommand"
    }
    const session = this.#session
    if (command.sessionId !== (session?.id ?? null)) return "wrongSession"
    if (command.commandId <= this.#lastCommandId) return "staleCommand"

    const result = command.type === "start"
      ? this.#start(command, nowMs, transitions)
      : this.#control(command, session, nowMs, transitions)
    if (result !== "invalidCommand") this.#lastCommandId = command.commandId
    return result
  }

  #start(command: Extract<TimerCommand, { type: "start" }>, nowMs: number, transitions: TimerTransition[]): CommandResult {
    if (!isNonNegativeInteger(command.observedRevision)) return "invalidCommand"
    const status = this.#session?.status ?? "idle"
    if (status !== "idle" && status !== "finished" && status !== "stopped") return "unavailable"
    if (transitions.length > 0 || command.observedRevision !== this.#snapshot.revision) return "staleStart"
    const plan = createPlan(command.config)
    if (!plan) return "invalidConfiguration"

    const phase = plan.phases[0]
    this.#session = {
      id: command.commandId,
      plan,
      status: phase.kind,
      phase,
      phaseRemainingMs: phase.durationMs,
      elapsedActiveMs: 0,
      skippedMs: 0,
      deadlineMs: nowMs + phase.durationMs,
      markers: phaseSignalMarkers(phase, plan.phases.length === 1),
      nextMarkerIndex: 0,
      signalEpoch: 0,
    }
    transitions.push(this.#transition(this.#session, "start", nowMs))
    return "applied"
  }

  #control(command: Exclude<TimerCommand, { type: "start" }>, session: Session | null, nowMs: number,
    transitions: TimerTransition[]): CommandResult {
    switch (command.type) {
      case "pause":
        if (!session || session.deadlineMs === null) return "unavailable"
        session.status = "paused"
        session.deadlineMs = null
        session.signalEpoch += 1
        break
      case "resume":
        if (session?.status !== "paused" || !session.phase) return "unavailable"
        session.status = session.phase.kind
        session.deadlineMs = nowMs + session.phaseRemainingMs
        break
      case "skip": {
        if (!isNonNegativeInteger(command.observedPhaseIndex)) return "invalidCommand"
        if (!session?.phase || session.status === "stopped") return "unavailable"
        // An automatic transition in this operation has yet to be published.
        if (transitions.length > 0 || session.phase.index !== command.observedPhaseIndex) return "stalePhase"
        const nextPhase = this.#skipDestination(session)
        if (!nextPhase) return "unavailable"
        const positionMs = session.elapsedActiveMs + session.skippedMs
        session.skippedMs += nextPhase.startsAtMs - positionMs
        this.#enter(session, nextPhase, session.status === "paused" ? null : nowMs)
        break
      }
      case "confirmStop":
        if (!session?.phase || session.status === "stopped") return "unavailable"
        session.status = "stopped"
        session.deadlineMs = null
        session.signalEpoch += 1
        break
      default:
        return "invalidCommand"
    }
    transitions.push(this.#transition(session, command.type, nowMs))
    return "applied"
  }

  #skipDestination({ phase, plan }: Session): Phase | undefined {
    if (!phase) return undefined

    const followingPhase = plan.phases[phase.index + 1]
    return followingPhase?.kind === "rest" ? plan.phases[phase.index + 2] : followingPhase
  }

  #enter(session: Session, phase: Phase, atMs: number | null): void {
    session.phase = phase
    session.phaseRemainingMs = phase.durationMs
    session.status = atMs === null ? "paused" : phase.kind
    session.deadlineMs = atMs === null ? null : atMs + phase.durationMs
    session.markers = phaseSignalMarkers(phase, phase.index === session.plan.phases.length - 1)
    session.nextMarkerIndex = 0
  }

  #transition(session: Session, cause: TimerTransition["cause"], atMs: number): TimerTransition {
    return { sessionId: session.id, cause, atMs, status: session.status, phaseIndex: session.phase?.index ?? null }
  }

  #makeSnapshot(revision: number): TimerSnapshot {
    const session = this.#session
    const plannedMs = session?.plan.plannedMs ?? 0
    const elapsedActiveMs = session?.elapsedActiveMs ?? 0
    const skippedMs = session?.skippedMs ?? 0
    const phaseRemainingMs = session?.phaseRemainingMs ?? 0
    const deadlineMs = session?.deadlineMs ?? null
    const progressMs = elapsedActiveMs + skippedMs
    const remainingMs = plannedMs - progressMs
    const nextMarker = session?.markers[session.nextMarkerIndex]

    return Object.freeze({
      sessionId: session?.id ?? null,
      revision,
      signalEpoch: session?.signalEpoch ?? 0,
      status: session?.status ?? "idle",
      plan: session?.plan ?? null,
      phase: session?.phase ?? null,
      phaseRemainingMs,
      phaseRemainingSeconds: Math.ceil(phaseRemainingMs / 1000),
      plannedMs,
      elapsedActiveMs,
      skippedMs,
      remainingMs,
      remainingSeconds: Math.ceil(remainingMs / 1000),
      progressMs,
      deadlineMs,
      nextWakeAtMs: deadlineMs !== null && nextMarker ? deadlineMs - nextMarker.remainingMs : deadlineMs,
      canSkip: !!session && session.status !== "stopped" && this.#skipDestination(session) !== undefined,
    })
  }
}
