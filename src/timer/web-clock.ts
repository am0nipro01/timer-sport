import { TimerEngine } from "./timer.ts"

export function webNowMs(): number {
  return Math.floor(performance.now())
}

export function createWebTimer(): TimerEngine {
  return new TimerEngine(webNowMs)
}
