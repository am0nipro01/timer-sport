import assert from "node:assert/strict"
import test from "node:test"
import { createPlan } from "../src/timer/plan.ts"
import { isSignalCurrent } from "../src/timer/signals.ts"
import { TimerEngine } from "../src/timer/timer.ts"
import { createWebTimer, webNowMs } from "../src/timer/web-clock.ts"

const duration = (seconds, minutes = 0, hours = 0) => ({ hours, minutes, seconds })
const config = (series, prep, work, rest) => ({
  series, preparation: duration(prep), work: duration(work), rest: duration(rest),
})

function harness(initialMs = 0) {
  let nowMs = initialMs
  let reads = 0
  const engine = new TimerEngine(() => {
    reads += 1
    return nowMs
  })
  return {
    engine,
    setTime: atMs => { nowMs = atMs },
    getReads: () => reads,
  }
}

function start(engine, cfg, commandId = 1) {
  const { sessionId, revision } = engine.getSnapshot()
  return engine.dispatch({ type: "start", commandId, sessionId, observedRevision: revision, config: cfg })
}

const invalidValues = [
  ["configuration nulle", null],
  ["configuration absente", undefined],
  ["configuration tableau", []],
  ["séries absentes", { series: undefined }],
  ["zéro série", { series: 0 }],
  ["100 séries", { series: 100 }],
  ["séries fractionnaires", { series: 1.5 }],
  ["séries chaîne", { series: "2" }],
  ["séries NaN", { series: NaN }],
  ["séries infinies", { series: Infinity }],
  ["préparation nulle au sens JSON", { preparation: null }],
  ["préparation négative", { preparation: duration(-1) }],
  ["préparation fractionnaire", { preparation: duration(0.5) }],
  ["effort absent", { work: undefined }],
  ["effort zéro", { work: duration(0) }],
  ["heures hors borne", { work: duration(0, 0, 24) }],
  ["heures négatives", { work: duration(5, 0, -1) }],
  ["minutes hors borne", { work: duration(0, 60) }],
  ["secondes hors borne", { work: duration(60) }],
  ["secondes non numériques", { work: duration("5") }],
  ["repos sans minutes", { rest: { hours: 0, seconds: 1 } }],
  ["repos négatif même pour une seule série", { rest: duration(-1) }],
  ["repos infini", { rest: duration(Infinity) }],
  ["repos NaN", { rest: duration(NaN) }],
  ["calcul bien au-delà du plafond", { series: 99, work: duration(59, 59, 23), rest: duration(59, 59, 23) }],
]

for (const [label, invalid] of invalidValues) {
  test(`Domaine — rejette ${label}`, () => {
    const cfg = invalid == null || Array.isArray(invalid) ? invalid : { ...config(1, 0, 4, 0), ...invalid }
    const { engine } = harness()
    const result = start(engine, cfg)
    assert.equal(result.commandResult, "invalidConfiguration")
    assert.equal(result.snapshot.status, "idle")
    assert.equal(result.snapshot.revision, 0)
    assert.deepEqual(result.transitions, [])
    assert.deepEqual(result.signals, [])
  })
}

test("Domaine — chaque champ accepte 23 h 59 min 59 s", () => {
  const longest = duration(59, 59, 23)
  const oneSecond = duration(1)
  assert.equal(createPlan({ series: 1, preparation: longest, work: oneSecond, rest: longest }).plannedMs, 86400000)
  const plan = createPlan({ series: 1, preparation: duration(0), work: longest, rest: longest })
  assert.equal(plan.plannedMs, 86399000)
  assert.equal(plan.phases.length, 1)
  assert.equal(plan.phases[0].kind, "work")
})

function verifyAbsoluteDeadlines(t, cfg, phaseDurationsMs) {
  const originMs = 637
  const { engine, setTime } = harness(originMs)
  const initial = start(engine, cfg)
  assert.equal(initial.commandResult, "applied")
  assert.equal(initial.snapshot.plan.phases.length, phaseDurationsMs.length)
  assert.equal(initial.snapshot.plan.phases.at(-1).kind, "work")
  assert.equal(initial.snapshot.plan.phases.filter(phase => phase.kind === "work").length, cfg.series)
  assert.equal(initial.snapshot.plan.phases.filter(phase => phase.kind === "rest").length, cfg.series - 1)

  const absoluteErrors = []
  let expectedAtMs = originMs
  for (const [phaseIndex, phaseDurationMs] of phaseDurationsMs.entries()) {
    expectedAtMs += phaseDurationMs
    assert.equal(engine.getSnapshot().deadlineMs, expectedAtMs)
    setTime(expectedAtMs - 1)
    const justBefore = engine.refresh()
    assert.equal(justBefore.snapshot.phase.index, phaseIndex)
    assert.equal(justBefore.snapshot.phaseRemainingMs, 1)
    assert.equal(justBefore.snapshot.phaseRemainingSeconds, 1)
    assert.deepEqual(justBefore.transitions, [])

    const delaysMs = [0, 13, 249, 425]
    setTime(expectedAtMs + delaysMs[phaseIndex % delaysMs.length])
    const result = engine.refresh()
    assert.equal(result.transitions.length, 1)
    const [transition] = result.transitions
    assert.equal(transition.cause, "deadline")
    absoluteErrors.push(Math.abs(transition.atMs - expectedAtMs))
    const isFinal = phaseIndex === phaseDurationsMs.length - 1
    assert.equal(transition.phaseIndex, isFinal ? null : phaseIndex + 1)
    assert.equal(result.snapshot.phase?.index ?? null, transition.phaseIndex)
  }

  const sortedErrors = absoluteErrors.toSorted((a, b) => a - b)
  const p95 = sortedErrors[Math.ceil(sortedErrors.length * 0.95) - 1]
  const max = sortedErrors.at(-1)
  t.diagnostic(`N=${sortedErrors.length}, p95=${p95} ms, max=${max} ms, retards injectés de 0 à 425 ms`)
  assert.equal(max, 0)
  const finished = engine.getSnapshot()
  assert.equal(finished.status, "finished")
  assert.equal(finished.elapsedActiveMs, expectedAtMs - originMs)
  assert.equal(finished.remainingMs, 0)
}

test("Précision — plus de 4 h virtuelles, aux frontières et avec retards", t => {
  verifyAbsoluteDeadlines(t, { ...config(4, 4, 0, 1), work: duration(0, 0, 1) },
    [4000, 3600000, 1000, 3600000, 1000, 3600000, 1000, 3600000])
})

test("Précision — 99 séries et exactement 24 h virtuelles, sans dérive", t => {
  const across24Hours = { ...config(99, 6, 0, 33), work: duration(0, 14) }
  const expectedDurations = [6000]
  for (let series = 1; series < 99; series += 1) expectedDurations.push(840000, 33000)
  expectedDurations.push(840000)
  assert.equal(expectedDurations.reduce((sum, value) => sum + value, 0), 86400000)
  verifyAbsoluteDeadlines(t, across24Hours, expectedDurations)
})

test("Horloge — une lecture par opération, snapshot pur et horloge système indépendante", t => {
  const { engine, setTime, getReads } = harness(850)
  assert.equal(engine.getSnapshot().status, "idle")
  assert.equal(getReads(), 0)
  const wallClock = t.mock.method(Date, "now", () => 1800000000000)
  start(engine, config(1, 0, 2, 0))
  assert.equal(getReads(), 1)
  assert.equal(engine.getSnapshot().deadlineMs, 2850)
  setTime(1450)
  wallClock.mock.mockImplementation(() => 1200000000000)
  assert.equal(engine.getSnapshot().elapsedActiveMs, 0)
  assert.equal(engine.refresh().snapshot.elapsedActiveMs, 600)
  assert.equal(getReads(), 2)
  setTime(2850)
  const result = engine.dispatch({ type: "pause", sessionId: 99, commandId: 2 })
  assert.equal(getReads(), 3)
  assert.equal(wallClock.mock.callCount(), 0)
  assert.equal(result.commandResult, "wrongSession")
  assert.equal(result.snapshot.status, "finished")
  assert.equal(result.transitions[0].atMs, 2850)
})

test("Horloge — refuse les lectures incohérentes et conserve l'état", () => {
  const { engine, setTime } = harness(100)
  const initial = start(engine, config(1, 0, 2, 0)).snapshot
  for (const value of [-1, 99, 100.5, Infinity, NaN, Number.MAX_SAFE_INTEGER]) {
    setTime(value)
    assert.throws(() => engine.refresh(), RangeError)
    assert.equal(engine.getSnapshot(), initial)
  }
  setTime(200)
  assert.equal(engine.refresh().snapshot.elapsedActiveMs, 100)
})

test("Web — performance.now en ms entières et nouvelle instance inactive", t => {
  let performanceValue = 15.875
  t.mock.method(globalThis.performance, "now", () => performanceValue)
  const engine = createWebTimer()
  assert.equal(webNowMs(), 15)
  assert.equal(start(engine, config(1, 0, 1, 0)).snapshot.deadlineMs, 1015)
  performanceValue = 1014.999
  assert.equal(engine.refresh().snapshot.phaseRemainingMs, 1)
  performanceValue = 1015.001
  assert.equal(engine.refresh().snapshot.status, "finished")
  assert.equal(createWebTimer().getSnapshot().status, "idle")
})

test("Commandes — pause des phases de préparation et de repos, avec saut silencieux", () => {
  for (const [atMs, source, destination, expectedSkipped] of [
    [400, 0, 1, 4600],
    [9500, 2, 3, 3500],
  ]) {
    const { engine, setTime } = harness()
    start(engine, config(2, 5, 4, 4))
    setTime(atMs)
    const paused = engine.dispatch({ type: "pause", sessionId: 1, commandId: 2 })
    assert.equal(paused.snapshot.phase.index, source)
    setTime(atMs + 500)
    const skipped = engine.dispatch({ type: "skip", sessionId: 1, commandId: 3, observedPhaseIndex: source })
    assert.equal(skipped.commandResult, "applied")
    assert.equal(skipped.snapshot.status, "paused")
    assert.equal(skipped.snapshot.phase.index, destination)
    assert.equal(skipped.snapshot.phaseRemainingMs, 4000)
    assert.equal(skipped.snapshot.elapsedActiveMs, atMs)
    assert.equal(skipped.snapshot.skippedMs, expectedSkipped)
    assert.deepEqual(skipped.signals, [])
    const resumed = engine.dispatch({ type: "resume", sessionId: 1, commandId: 4 })
    assert.deepEqual(resumed.signals.map(({ type, phaseIndex, scheduledAtMs }) => [type, phaseIndex, scheduledAtMs]),
      [["workStarted", destination, atMs + 500]])
    assert.deepEqual(engine.refresh().signals, [])
  }
})

test("Commandes — deux sauts reçus au même instant pour la même phase", () => {
  const { engine, setTime } = harness()
  start(engine, config(4, 0, 4, 4))
  setTime(4000)
  const first = engine.dispatch({ type: "skip", sessionId: 1, commandId: 2, observedPhaseIndex: 0 })
  const second = engine.dispatch({ type: "skip", sessionId: 1, commandId: 3, observedPhaseIndex: 0 })
  assert.equal(first.commandResult, "stalePhase")
  assert.equal(second.commandResult, "stalePhase")
  assert.equal(first.transitions.length, 1)
  assert.equal(first.snapshot.status, "rest")
  assert.equal(first.snapshot.phase.series, 1)
  assert.equal(second.snapshot, first.snapshot)
  assert.deepEqual(second.transitions, [])
  assert.deepEqual(second.signals, [])

  const onRest = engine.dispatch({ type: "skip", sessionId: 1, commandId: 4, observedPhaseIndex: 1 })
  const repeated = engine.dispatch({ type: "skip", sessionId: 1, commandId: 5, observedPhaseIndex: 1 })
  assert.equal(onRest.commandResult, "applied")
  assert.equal(onRest.snapshot.phase.series, 2)
  assert.equal(repeated.commandResult, "stalePhase")
  assert.equal(repeated.snapshot, onRest.snapshot)
})

test("Commandes — enveloppes invalides, rejet sans consommation de l'identifiant", () => {
  const { engine } = harness()
  const { snapshot } = start(engine, config(1, 0, 4, 0))
  for (const command of [
    undefined, null, {}, { type: "pause", commandId: 2 },
    { type: "pause", commandId: 0, sessionId: 1 }, { type: "pause", commandId: 2.5, sessionId: 1 },
    { type: "pause", commandId: 2, sessionId: Infinity }, { type: "start", commandId: 2, sessionId: 1 },
    { type: "skip", commandId: 2, sessionId: 1, observedPhaseIndex: -1 },
    { type: "requestStop", commandId: 2, sessionId: 1 },
  ]) {
    const result = engine.dispatch(command)
    assert.equal(result.commandResult, "invalidCommand")
    assert.equal(result.snapshot, snapshot)
  }
  assert.equal(engine.dispatch({ type: "pause", sessionId: 1, commandId: 2 }).commandResult, "applied")
})

test("Signaux — expiration et invalidation après pause, reprise, saut, arrêt ou réinitialisation", () => {
  const { engine, setTime } = harness(10)
  const entry = start(engine, config(2, 0, 4, 2))
  const [first] = entry.signals
  assert.equal(isSignalCurrent(first, entry.snapshot, 9), false)
  assert.equal(isSignalCurrent(first, entry.snapshot, 10), true)
  assert.equal(isSignalCurrent(first, entry.snapshot, 260), true)
  assert.equal(isSignalCurrent(first, entry.snapshot, 261), false)
  setTime(50)
  assert.equal(isSignalCurrent(first, engine.refresh().snapshot, 50), true)
  const paused = engine.dispatch({ type: "pause", sessionId: 1, commandId: 2 })
  assert.equal(isSignalCurrent(first, paused.snapshot, 50), false)
  const resumed = engine.dispatch({ type: "resume", sessionId: 1, commandId: 3 })
  assert.equal(isSignalCurrent(first, resumed.snapshot, 50), false)
  assert.deepEqual(resumed.signals, [])

  setTime(1010)
  const [countdown] = engine.refresh().signals
  const skipped = engine.dispatch({ type: "skip", sessionId: 1, commandId: 4, observedPhaseIndex: 0 })
  assert.equal(isSignalCurrent(countdown, skipped.snapshot, 1010), false)
  const [second] = skipped.signals
  const stopped = engine.dispatch({ type: "confirmStop", sessionId: 1, commandId: 5 })
  assert.equal(isSignalCurrent(second, stopped.snapshot, 1010), false)
  const restarted = start(engine, config(1, 0, 1, 0), 6)
  assert.equal(isSignalCurrent(second, restarted.snapshot, 1010), false)
  setTime(2010)
  const finished = engine.refresh()
  const [alarm] = finished.signals
  assert.equal(isSignalCurrent(alarm, finished.snapshot, 2260), true)
  assert.equal(isSignalCurrent(alarm, finished.snapshot, 2261), false)
  assert.equal(isSignalCurrent(alarm, finished.snapshot, NaN), false)
})

test("Signaux — un arrêt confirmé à l'instant d'un repère le rend silencieux", () => {
  const { engine, setTime } = harness()
  start(engine, config(1, 0, 4, 0))
  setTime(1000)
  const stopped = engine.dispatch({ type: "confirmStop", sessionId: 1, commandId: 2 })
  assert.equal(stopped.snapshot.status, "stopped")
  assert.equal(stopped.snapshot.elapsedActiveMs, 1000)
  assert.equal(stopped.snapshot.remainingMs, 3000)
  assert.deepEqual(stopped.signals, [])
  setTime(4000)
  assert.equal(engine.refresh().snapshot, stopped.snapshot)
  assert.deepEqual(engine.refresh().signals, [])
})

test("Isolation — les entrées et les sorties ne peuvent modifier l'état interne", () => {
  const { engine, setTime } = harness()
  const cfg = config(2, 0, 4, 4)
  const result = start(engine, cfg)
  const { snapshot, transitions, signals } = result
  cfg.work.seconds = 59
  cfg.series = 99
  assert.throws(() => { snapshot.remainingMs = 1 }, TypeError)
  assert.throws(() => { snapshot.phase.durationMs = 1 }, TypeError)
  assert.throws(() => { snapshot.plan.phases[1].startsAtMs = 1 }, TypeError)
  assert.throws(() => { snapshot.plan.phases.pop() }, TypeError)
  transitions[0].atMs = 99
  signals[0].phaseIndex = 99
  setTime(4000)
  const updated = engine.refresh()
  assert.equal(updated.snapshot.plan.series, 2)
  assert.equal(updated.snapshot.plannedMs, 12000)
  assert.deepEqual(updated.transitions, [{ sessionId: 1, atMs: 4000, cause: "deadline", status: "rest", phaseIndex: 1 }])
  assert.equal(updated.signals[0].id, "1:1:restStarted:0")
  assert.equal(snapshot.status, "work")
})

function assertInvariants(before, result, atMs, seenSignals, context) {
  const { snapshot, transitions, signals } = result
  for (const value of [snapshot.phaseRemainingMs, snapshot.elapsedActiveMs, snapshot.skippedMs, snapshot.remainingMs]) {
    assert.ok(Number.isInteger(value) && value >= 0, context)
  }
  assert.equal(snapshot.plannedMs, snapshot.elapsedActiveMs + snapshot.skippedMs + snapshot.remainingMs, context)
  assert.equal(snapshot.progressMs, snapshot.elapsedActiveMs + snapshot.skippedMs, context)
  assert.ok(snapshot.progressMs >= before.progressMs && snapshot.progressMs <= snapshot.plannedMs, context)
  assert.ok(snapshot.elapsedActiveMs >= before.elapsedActiveMs, context)
  assert.equal(snapshot.revision, before.revision + (snapshot === before ? 0 : 1), context)
  if (snapshot.phase) {
    const { startsAtMs, durationMs, kind, series } = snapshot.phase
    assert.ok(snapshot.phaseRemainingMs > 0 && snapshot.phaseRemainingMs <= durationMs, context)
    assert.equal(snapshot.progressMs, startsAtMs + durationMs - snapshot.phaseRemainingMs, context)
    assert.equal(snapshot.canSkip,
      snapshot.status !== "stopped" && (kind === "preparation" || series < snapshot.plan.series), context)
  }
  if (snapshot.deadlineMs !== null) {
    assert.equal(snapshot.phaseRemainingMs, snapshot.deadlineMs - atMs, context)
    assert.ok(snapshot.nextWakeAtMs > atMs && snapshot.nextWakeAtMs <= snapshot.deadlineMs, context)
  }
  if (snapshot.status === "finished") assert.equal(snapshot.remainingMs, 0, context)
  if (before.status === "finished" || before.status === "stopped") {
    assert.equal(snapshot, before, context)
    assert.deepEqual(transitions, [], context)
  }

  let phase = before.phase
  for (const transition of transitions) {
    const destination = snapshot.plan.phases[transition.phaseIndex]
    if (transition.cause === "deadline") {
      if (destination) {
        assert.equal(destination.index, phase.index + 1, context)
      } else {
        assert.equal(phase.index, snapshot.plan.phases.length - 1, context)
        assert.equal(transition.status, "finished", context)
      }
    } else if (transition.cause === "skip") {
      assert.equal(transitions.length, 1, context)
      assert.equal(destination.kind, "work", context)
      assert.equal(destination.series, phase.kind === "preparation" ? 1 : phase.series + 1, context)
    } else {
      assert.equal(destination, phase, context)
    }
    phase = destination
  }

  assert.ok(signals.length <= 1, context)
  if (snapshot.status === "paused" || snapshot.status === "stopped") assert.equal(signals.length, 0, context)
  for (const signal of signals) {
    assert.equal(seenSignals.has(signal.id), false, context)
    assert.equal(signal.revision, snapshot.revision, context)
    assert.ok(isSignalCurrent(signal, snapshot, atMs), context)
    seenSignals.add(signal.id)
  }
}

test("Invariants — 256 configurations et séquences de commandes déterministes", t => {
  const seed = 0x4d3031
  let randomState = seed
  const randomInt = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0
    return randomState >>> 8
  }
  let scenarios = 0
  let operations = 0
  for (const series of [1, 2, 7, 99]) {
    for (const preparation of [0, 1, 3, 5]) {
      for (const work of [1, 2, 3, 6]) {
        for (const rest of [0, 1, 3, 6]) {
          const { engine, setTime } = harness()
          const initial = start(engine, config(series, preparation, work, rest))
          assert.equal(initial.commandResult, "applied")
          const { phases } = initial.snapshot.plan
          assert.equal(phases.at(-1).kind, "work")
          assert.equal(phases.filter(phase => phase.kind === "work").length, series)
          assert.equal(phases.filter(phase => phase.kind === "rest").length, rest === 0 ? 0 : series - 1)
          scenarios += 1
          const seenSignals = new Set(initial.signals.map(signal => signal.id))
          let nowMs = 0
          let commandId = 1
          const check = (delayMs, type, observedPhaseIndex, sessionId = 1) => {
            const before = engine.getSnapshot()
            nowMs += delayMs
            setTime(nowMs)
            const result = type
              ? engine.dispatch({ type, commandId: ++commandId, sessionId, observedPhaseIndex })
              : engine.refresh()
            operations += 1
            assertInvariants(before, result, nowMs, seenSignals, `configuration ${scenarios}, opération ${operations}`)
          }

          for (let index = 0; index < 96; index += 1) {
            const phaseIndex = engine.getSnapshot().phase?.index ?? 0
            const action = randomInt() % 7
            const delayMs = randomInt() % 4100
            const type = [null, "pause", "resume", "skip", "skip", "skip", "pause"][action]
            check(delayMs, type, phaseIndex + (action === 5 ? 1 : 0), action === 6 ? 99 : 1)
          }
          check(0, "resume")
          const snapshot = engine.getSnapshot()
          if (scenarios % 2 === 0) {
            check(snapshot.remainingMs + 251, null)
            assert.equal(engine.getSnapshot().status, "finished")
          } else {
            check(0, "confirmStop")
            assert.ok(["finished", "stopped"].includes(engine.getSnapshot().status))
          }
          check(1000, "skip", 0)
        }
      }
    }
  }
  assert.equal(scenarios, 256)
  assert.equal(operations, 25344)
  t.diagnostic(`graine 0x${seed.toString(16)}, ${scenarios} configurations, ${operations} opérations vérifiées après démarrage`)
})
