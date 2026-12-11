export type DurationInput = Readonly<{
  hours: number
  minutes: number
  seconds: number
}>

export type TimerConfig = Readonly<{
  series: number
  preparation?: DurationInput
  work: DurationInput
  rest: DurationInput
}>

export type PhaseKind = "preparation" | "work" | "rest"

export type Phase = Readonly<{
  index: number
  kind: PhaseKind
  series: number
  startsAtMs: number
  durationMs: number
}>

export type TimerPlan = Readonly<{
  series: number
  plannedMs: number
  phases: readonly Phase[]
}>

export const MAX_PLANNED_MS = 24 * 60 * 60 * 1000
const DEFAULT_PREPARATION_MS = 5000

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
}

function durationMs(value: unknown): number | null {
  if (!isRecord(value)) return null

  const { hours, minutes, seconds } = value
  if (!isIntegerInRange(hours, 0, 23)
    || !isIntegerInRange(minutes, 0, 59)
    || !isIntegerInRange(seconds, 0, 59)) return null

  return ((hours * 60 + minutes) * 60 + seconds) * 1000
}

export function createPlan(config: unknown): TimerPlan | null {
  if (!isRecord(config) || !isIntegerInRange(config.series, 1, 99)) return null

  const { series } = config
  const preparation = config.preparation === undefined ? DEFAULT_PREPARATION_MS : durationMs(config.preparation)
  const work = durationMs(config.work)
  const rest = durationMs(config.rest)
  if (preparation === null || work === null || work === 0 || rest === null) return null

  const plannedMs = preparation + series * work + (series - 1) * rest
  if (plannedMs > MAX_PLANNED_MS) return null

  const phases: Phase[] = []
  let startsAtMs = 0
  function addPhase(kind: PhaseKind, series: number, durationMs: number) {
    phases.push(Object.freeze({ index: phases.length, kind, series, startsAtMs, durationMs }))
    startsAtMs += durationMs
  }

  if (preparation > 0) addPhase("preparation", 1, preparation)
  for (let round = 1; round <= series; round += 1) {
    addPhase("work", round, work)
    if (round < series && rest > 0) addPhase("rest", round, rest)
  }

  return Object.freeze({ series, plannedMs, phases: Object.freeze(phases) })
}
