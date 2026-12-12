import assert from "node:assert/strict"
import test from "node:test"
import { createTimerClient } from "../src/app-timer/create-client.ts"
import { TimerEngine } from "../src/timer/timer.ts"

const idle = new TimerEngine(() => 0).getSnapshot()

function state(sequence, revision, authority = "process:1", extra = {}) {
  return { sequence, authority, failure: null, snapshot: { ...idle, revision, ...extra } }
}

function harness() {
  const calls = []
  let listener
  let removals = 0
  const plugin = {
    async addListener(event, callback) {
      assert.equal(event, "snapshot")
      calls.push("subscribe")
      listener = callback
      return { async remove() { removals++; listener = undefined } }
    },
    async getSnapshot() {
      calls.push("read")
      return state(0, 0)
    },
    async pause(request) {
      calls.push(request)
      return { commandId: 7, result: "applied", state: state(4, 4) }
    },
  }
  return { plugin, calls, publish: value => listener?.(value), removals: () => removals }
}

test("Android ouvre le bridge seul, y compris si un démarrage échoue", async () => {
  const h = harness()
  let webImports = 0
  h.plugin.start = async () => { throw new Error("serviceStartFailed") }
  const client = await createTimerClient("android", h.plugin, async () => { webImports++; throw new Error() })
  const snapshot = await client.synchronize()
  await assert.rejects(client.dispatch({
    type: "start", authority: snapshot.authority, sessionId: null, observedRevision: 0,
    config: { series: 1, work: { hours: 0, minutes: 0, seconds: 1 }, rest: { hours: 0, minutes: 0, seconds: 0 } },
  }), /serviceStartFailed/)
  assert.equal(client.platform, "android")
  assert.equal(webImports, 0)
  client.dispose()
})

test("Web sélectionne son propre adaptateur, les autres plateformes échouent explicitement", async () => {
  const client = { platform: "web" }
  const loadWeb = async () => ({ createWebClient: () => client })
  assert.equal(await createTimerClient("web", undefined, loadWeb), client)
  await assert.rejects(createTimerClient("ios", undefined, loadWeb), /Plateforme non prise en charge/)
})

test("Abonnement avant lecture et réponse concurrente plus ancienne écartée", async () => {
  const h = harness()
  h.plugin.getSnapshot = async () => {
    h.calls.push("read")
    h.publish(state(8, 8))
    return state(7, 7)
  }
  const client = await createTimerClient("android", h.plugin)
  const observed = []
  client.subscribe(value => observed.push(value.sequence))
  assert.equal((await client.synchronize()).sequence, 8)
  h.publish(state(8, 8))
  h.publish(state(6, 6))
  assert.deepEqual(observed, [8])
  assert.deepEqual(h.calls, ["subscribe", "read"])
  client.dispose()
})

test("Recréation du client reprend la séance et rejette la génération remplacée", async () => {
  const h = harness()
  h.plugin.getSnapshot = async () => state(8, 8, "process:1", { sessionId: 3, status: "paused" })
  const first = await createTimerClient("android", h.plugin)
  assert.equal((await first.synchronize()).snapshot.sessionId, 3)
  first.dispose()
  await Promise.resolve()
  assert.equal(h.removals(), 1)

  const recreated = await createTimerClient("android", h.plugin)
  const observed = []
  const unsubscribe = recreated.subscribe(value => observed.push(value))
  assert.equal((await recreated.synchronize()).snapshot.status, "paused")
  h.publish(state(9, 1, "process:2", { sessionId: 5, status: "work" }))
  h.publish(state(8, 50, "process:1"))
  h.publish(state(10, 0, "process:2"))
  assert.deepEqual(observed.map(item => item.snapshot.sessionId), [3, 5])
  unsubscribe()
  h.publish(state(11, 2, "process:2"))
  assert.equal(observed.length, 2)
  recreated.dispose()
})

test("La fin Android fraîche accompagne une seule publication et ne fait pas partie du snapshot", async ({ mock }) => {
  const h = harness()
  mock.method(Date, "now", () => 10_000)
  const work = state(1, 1, "process:1", { sessionId: 3, status: "work" })
  const finish = state(2, 2, "process:1", { sessionId: 3, status: "finished" })
  h.plugin.getSnapshot = async () => work
  const client = await createTimerClient("android", h.plugin)
  await client.synchronize()

  const observations = []
  client.subscribe((state, finishByMs) => observations.push({ state, finishByMs }))
  h.publish({ ...finish, finishUntilEpochMs: 10_200 })
  h.publish({ ...finish, finishUntilEpochMs: 10_200 })
  h.publish({ ...finish, sequence: 3, finishUntilEpochMs: 10_200 })
  assert.equal(observations.length, 2)
  assert.deepEqual(observations[1].state, finish)
  assert.ok(Number.isFinite(observations[1].finishByMs))

  h.publish({ ...state(3, 3, "process:1", { sessionId: 3, status: "finished" }), finishUntilEpochMs: 10_200 })
  assert.equal(observations.length, 3)
  assert.equal(observations[2].finishByMs, undefined)

  client.subscribe((state, finishByMs) => {
    assert.equal(state.snapshot.status, "finished")
    assert.equal(finishByMs, undefined)
  })
  h.publish({ ...state(4, 1, "process:2", { sessionId: 4, status: "finished" }), finishUntilEpochMs: 9_999 })
  assert.equal(observations.at(-1).state.snapshot.status, "finished")
  assert.equal(observations.at(-1).finishByMs, undefined)
  client.dispose()

  h.plugin.getSnapshot = async () => ({ ...finish, finishUntilEpochMs: 10_200 })
  const reconnected = await createTimerClient("android", h.plugin)
  reconnected.subscribe((state, finishByMs) => {
    assert.equal(state.snapshot.status, "finished")
    assert.equal(finishByMs, undefined)
  })
  await reconnected.synchronize()
  reconnected.dispose()
})

test("Une réponse de commande tardive conserve la publication courante", async () => {
  const h = harness()
  const client = await createTimerClient("android", h.plugin)
  await client.synchronize()
  h.publish(state(5, 5))
  const request = { type: "pause", authority: "process:1", sessionId: 3 }
  assert.equal((await client.dispatch(request)).result, "applied")
  assert.deepEqual(h.calls, ["subscribe", "read", request])
  assert.equal((await client.synchronize()).sequence, 5)
  client.dispose()
})

test("Le retrait reste effectif si le bridge finit de s'abonner après la fermeture", async () => {
  let subscribed
  let removals = 0
  const plugin = {
    addListener() { return new Promise(resolve => { subscribed = resolve }) },
    getSnapshot() { throw new Error("lecture inattendue") },
  }
  const client = await createTimerClient("android", plugin)
  const awaiting = client.synchronize()
  client.dispose()
  subscribed({ async remove() { removals++ } })
  await assert.rejects(awaiting, /fermé/)
  assert.equal(removals, 1)
})

test("Un bridge manquant remonte son erreur sans préparer le Web", async () => {
  const plugin = { async addListener() { throw new Error("UNIMPLEMENTED") } }
  const client = await createTimerClient("android", plugin)
  await assert.rejects(client.synchronize(), /UNIMPLEMENTED/)
  await assert.rejects(client.synchronize(), /UNIMPLEMENTED/)
  client.dispose()
})
