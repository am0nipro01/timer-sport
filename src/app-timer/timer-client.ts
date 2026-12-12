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

// The optional deadline uses performance.now() and only accompanies a live finish.
export type TimerListener = (state: TimerView, finishByMs?: number) => void

export interface TimerClient {
  readonly platform: "web" | "android"
  subscribe(listener: TimerListener): () => void
  synchronize(): Promise<TimerView>
  dispatch(request: TimerRequest): Promise<TimerReply>
  setLanguage?(language: Language): Promise<void>
  cancelAudioPreparation?(): void
  dispose(): void
}
