import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { URL } from "node:url"
import { createPlan } from "../src/timer/plan.ts"
import { TimerEngine } from "../src/timer/timer.ts"

const fixtures = JSON.parse(readFileSync(new URL("./fixtures/temporal-v1.json", import.meta.url), "utf8"))
assert.equal(fixtures.version, 1)

function row(value, fields) {
  return fields.map(field => value[field])
}

for (const fixture of fixtures.cases) {
  test(`Contrat v1 — ${fixture.id}`, () => {
    let nowMs = 0
    const engine = new TimerEngine(() => nowMs)
    const plan = createPlan(fixture.config)
    assert.deepEqual(plan?.phases.map(phase => row(phase, fixtures.planFields)) ?? null, fixture.plan)

    for (const [index, { atMs, command, expect }] of fixture.steps.entries()) {
      nowMs = atMs
      const request = command?.type === "start" ? { ...command, config: fixture.config } : command
      const result = request ? engine.dispatch(request) : engine.refresh()
      const { snapshot, commandResult, transitions, signals } = result
      const context = `${fixture.id}, étape ${index + 1} à ${atMs} ms`

      assert.deepEqual({
        result: commandResult,
        snapshot: row({ ...snapshot, phaseIndex: snapshot.phase?.index ?? null }, fixtures.snapshotFields),
        transitions: transitions.map(transition => row(transition, fixtures.transitionFields)),
        signals: signals.map(signal => row(signal, fixtures.signalFields)),
      }, expect, context)
      assert.deepEqual(snapshot.plan, snapshot.sessionId === null ? null : plan, context)
      if (snapshot.phase !== null) assert.deepEqual(snapshot.phase, plan.phases[snapshot.phase.index], context)
      assert.equal(engine.getSnapshot(), snapshot, context)
    }
  })
}
