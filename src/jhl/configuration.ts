import { createPlan } from "../timer/plan.ts"
import type { DurationInput, TimerConfig } from "../timer/plan.ts"

export type Configuration = Readonly<Pick<TimerConfig, "series" | "work" | "rest">>
export const durationUnits = ["hours", "minutes", "seconds"] as const
export type DurationUnit = typeof durationUnits[number]
export const durationLimits = { hours: 23, minutes: 59, seconds: 59 } as const
export type DurationDraft = Readonly<Record<DurationUnit, string>>
export type ConfigurationDraft = Readonly<{ series: string; work: DurationDraft; rest: DurationDraft }>
export type ConfigurationError = "seriesError" | "durationError" | "workError" | "totalError"

export const defaultConfiguration: Configuration = {
  series: 8,
  work: { hours: 0, minutes: 3, seconds: 0 },
  rest: { hours: 0, minutes: 1, seconds: 0 },
}

export const padDigits = (value: number) => String(value).padStart(2, "0")

export function toDraft(configuration: Configuration): ConfigurationDraft {
  const format = (duration: DurationInput): DurationDraft => ({
    hours: padDigits(duration.hours),
    minutes: padDigits(duration.minutes),
    seconds: padDigits(duration.seconds),
  })
  return { series: padDigits(configuration.series), work: format(configuration.work), rest: format(configuration.rest) }
}

export function asTimerConfig(configuration: Configuration): TimerConfig {
  return { ...configuration, preparation: { hours: 0, minutes: 0, seconds: 5 } }
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined
}

function readDuration(value: unknown): DurationInput | undefined {
  const { hours, minutes, seconds } = record(value) ?? {}
  if (inRange(hours, 0, durationLimits.hours) && inRange(minutes, 0, durationLimits.minutes)
    && inRange(seconds, 0, durationLimits.seconds)) return { hours, minutes, seconds }
}

export function readConfiguration(value: unknown): Configuration | undefined {
  const { series, work: rawWork, rest: rawRest } = record(value) ?? {}
  const work = readDuration(rawWork)
  const rest = readDuration(rawRest)
  if (!inRange(series, 1, 99) || !work || !rest) return
  const config = { series, work, rest }
  return createPlan(asTimerConfig(config)) ? config : undefined
}

export function durationSeconds(duration: DurationInput): number {
  return (duration.hours * 60 + duration.minutes) * 60 + duration.seconds
}

export function validateDraft(draft: ConfigurationDraft) {
  const series = draft.series === "" ? NaN : Number(draft.series)
  if (!inRange(series, 1, 99)) return { error: "seriesError" } as const

  const parse = (input: DurationDraft) => readDuration({
    hours: input.hours === "" ? NaN : Number(input.hours),
    minutes: input.minutes === "" ? NaN : Number(input.minutes),
    seconds: input.seconds === "" ? NaN : Number(input.seconds),
  })
  const work = parse(draft.work)
  const rest = parse(draft.rest)
  if (!work || !rest) return { error: "durationError" } as const
  if (durationSeconds(work) === 0) return { error: "workError" } as const

  const config: Configuration = { series, work, rest }
  const plan = createPlan(asTimerConfig(config))
  return plan ? { config, plan } as const : { error: "totalError" } as const
}

export function splitSeconds(seconds: number): DurationInput {
  return { hours: Math.floor(seconds / 3600), minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 }
}

export function clockText(seconds: number, includeHours = seconds >= 3600): string {
  const { hours, minutes, seconds: remainder } = splitSeconds(seconds)
  const short = padDigits(minutes) + ":" + padDigits(remainder)
  return includeHours ? padDigits(hours) + ":" + short : short
}
