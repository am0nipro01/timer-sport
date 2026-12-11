import type { Language } from "../jhl/language.ts"
import type { CommandResult, TimerSnapshot } from "../timer/timer.ts"
import type { TimerConfig } from "../timer/plan.ts"

export type TimerView = Readonly<{
  authority: string
  sequence: number
  snapshot: TimerSnapshot
  failure: string | null
}>

type ObservedSession = Readonly<{ authority: string; sessionId: number | null }>

export type TimerRequest = ObservedSession & (
  | Readonly<{ type: "start"; observedRevision: number; config: TimerConfig }>
  | Readonly<{ type: "skip"; observedPhaseIndex: number }>
  | Readonly<{ type: "pause" | "resume" | "confirmStop" }>
)

export type TimerReply = Readonly<{ commandId: number; result: CommandResult; state: TimerView }>

export interface TimerClient {
  readonly platform: "web" | "android"
  subscribe(listener: (state: TimerView) => void): () => void
  synchronize(): Promise<TimerView>
  dispatch(request: TimerRequest): Promise<TimerReply>
  setLanguage?(language: Language): Promise<void>
  cancelAudioPreparation?(): void
  dispose(): void
}
