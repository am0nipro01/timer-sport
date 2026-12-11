import assert from "node:assert/strict"
import test from "node:test"
import { WebTimerScheduler } from "../src/timer/web-scheduler.ts"

const second = { hours: 0, minutes: 0, seconds: 1 }
const config = { series: 2, preparation: second, work: second, rest: second }

function harness() {
  let now = 0
  let nextId = 0
  let commandId = 0
  const queue = new Map()
  const listeners = new Set()
  const events = []
  const observations = []
  const visibility = {
    visibilityState: "visible",
    addEventListener(_type, callback) { listeners.add(callback) },
    removeEventListener(_type, callback) { listeners.delete(callback) },
  }
  const scheduler = new WebTimerScheduler({
    nowMs: () => now,
    callbacks: {
      schedule(callback, delayMs) {
        const id = ++nextId
        queue.set(id, { callback, atMs: now + delayMs })
        return id
      },
      cancel(id) { queue.delete(id) },
    },
    visibility,
    audio: {
      updateSnapshot(snapshot) { events.push(["audioSnapshot", snapshot.status]) },
      play(signal) { events.push(["play", signal.type]) },
      finish() { events.push(["finish"]) },
      dispose() { events.push(["dispose"]) },
    },
    publish(update, observation) {
      events.push(["publish", update.snapshot.status])
      observations.push({ ...observation, transitions: update.transitions })
    },
    onDelivery(signal, atMs) { events.push(["delivery", signal.type, atMs]) },
  })

  return {
    scheduler, queue, events, observations, listeners,
    start() {
      const { sessionId, revision } = scheduler.getSnapshot()
      return scheduler.dispatch({ type: "start", config, commandId: ++commandId, sessionId, observedRevision: revision })
    },
    dispatch(type) {
      const snapshot = scheduler.getSnapshot()
      return scheduler.dispatch({
        type, commandId: ++commandId, sessionId: snapshot.sessionId, observedPhaseIndex: snapshot.phase.index,
      })
    },
    enterTime(atMs) { now = atMs },
    wake(atMs) {
      now = atMs
      assert.equal(queue.size, 1)
      const [id, wake] = queue.entries().next().value
      queue.delete(id)
      wake.callback()
    },
    setVisible(value) {
      visibility.visibilityState = value ? "visible" : "hidden"
      for (const listener of [...listeners]) listener()
    },
  }
}

function queuedAt(h) {
  return [...h.queue.values()].map(item => item.atMs)
}

function played(h) {
  return h.events.filter(event => event[0] === "play").map(event => event[1])
}

test("Publication avant la remise audio, puis planification sur l'échéance absolue", () => {
  const h = harness()
  h.enterTime(200)
  h.start()
  assert.deepEqual(h.events, [
    ["publish", "preparation"], ["audioSnapshot", "preparation"],
    ["delivery", "prepCountdown", 200], ["play", "prepCountdown"],
  ])
  assert.deepEqual(queuedAt(h), [1200])
  h.wake(1450)
  assert.deepEqual(queuedAt(h), [2200])
  assert.deepEqual(played(h), ["prepCountdown", "workStarted"])
  assert.deepEqual(h.observations.at(-1), {
    trigger: "timeout", wakeAtMs: 1200, callbackAtMs: 1450, publishedAtMs: 1450,
    transitions: [{ sessionId: 1, atMs: 1200, cause: "deadline", status: "work", phaseIndex: 1 }],
  })
})

test("Un callback précoce reprend la même échéance, puis 251 ms omet le signal", () => {
  const h = harness()
  h.start()
  h.wake(999)
  assert.deepEqual(queuedAt(h), [1000])
  h.wake(1251)
  assert.equal(h.scheduler.getSnapshot().status, "work")
  assert.deepEqual(queuedAt(h), [2000])
  assert.deepEqual(played(h), ["prepCountdown"])
})

test("Un thread bloqué traverse plusieurs phases sans rafale et conserve la fin prévue", () => {
  const h = harness()
  h.start()
  h.wake(3030)
  assert.deepEqual(h.observations.at(-1).transitions.map(t => t.atMs), [1000, 2000, 3000])
  assert.deepEqual(queuedAt(h), [4000])
  assert.deepEqual(played(h), ["prepCountdown", "workStarted"])
  h.wake(4000)
  assert.deepEqual(played(h), ["prepCountdown", "workStarted", "finished"])
  assert.deepEqual(h.events.at(-1), ["finish"])
  assert.equal(h.scheduler.getSnapshot().status, "finished")
  assert.equal(h.queue.size, 0)
  assert.equal(h.listeners.size, 0)
})

test("Le retour visible annule le réveil antérieur, même s'il est déjà en file", () => {
  const h = harness()
  h.start()
  const obsolete = h.queue.values().next().value.callback
  h.setVisible(false)
  assert.equal(h.observations.length, 1)
  h.enterTime(2015)
  h.setVisible(true)
  assert.equal(h.observations.at(-1).trigger, "visible")
  assert.equal(h.scheduler.getSnapshot().status, "rest")
  assert.deepEqual(queuedAt(h), [3000])
  obsolete()
  assert.equal(h.observations.length, 2)
  assert.deepEqual(queuedAt(h), [3000])
  assert.deepEqual(played(h), ["prepCountdown", "restStarted"])
})

test("Pause, saut en pause et reprise gardent une seule échéance et un seul départ", () => {
  const h = harness()
  h.start()
  const obsolete = h.queue.values().next().value.callback
  h.enterTime(200)
  h.dispatch("pause")
  assert.equal(h.queue.size, 0)
  assert.equal(h.listeners.size, 0)
  h.enterTime(2220)
  h.dispatch("skip")
  obsolete()
  assert.deepEqual(played(h), ["prepCountdown"])
  h.dispatch("resume")
  assert.deepEqual(queuedAt(h), [3220])
  assert.deepEqual(played(h), ["prepCountdown", "workStarted"])
})

test("Pause ordinaire puis reprise conservent le restant sans rejouer le repère", () => {
  const h = harness()
  h.start()
  h.enterTime(300)
  h.dispatch("pause")
  h.enterTime(10_300)
  h.dispatch("resume")
  assert.deepEqual(queuedAt(h), [11_000])
  assert.deepEqual(played(h), ["prepCountdown"])
  assert.equal(h.listeners.size, 1)
})

test("L'arrêt confirmé et la fermeture libèrent callbacks et écouteur de visibilité", () => {
  const h = harness()
  h.start()
  const obsolete = h.queue.values().next().value.callback
  h.enterTime(600)
  h.dispatch("confirmStop")
  assert.equal(h.scheduler.getSnapshot().status, "stopped")
  assert.equal(h.queue.size, 0)
  assert.equal(h.listeners.size, 0)
  obsolete()
  assert.deepEqual(played(h), ["prepCountdown"])
  h.start()
  h.scheduler.dispose()
  h.scheduler.dispose()
  assert.deepEqual(h.events.at(-1), ["dispose"])
  assert.equal(h.queue.size, 0)
  assert.equal(h.listeners.size, 0)
  assert.throws(() => h.start(), /fermé/)
})
