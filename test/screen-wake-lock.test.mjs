/* global Event, EventTarget */

import assert from "node:assert/strict"
import test from "node:test"
import { setImmediate } from "node:timers/promises"
import { createScreenWakeLock } from "../src/pwa/screen-wake-lock.ts"

function fixture() {
  const document = Object.assign(new EventTarget(), { visibilityState: "visible" })
  const requests = []
  const screen = createScreenWakeLock(document, {
    request(type) {
      assert.equal(type, "screen")
      return new Promise((resolve, reject) => requests.push({ resolve, reject }))
    },
  })
  return {
    screen, requests,
    visibility(state) {
      document.visibilityState = state
      document.dispatchEvent(new Event("visibilitychange"))
    },
    async accept(index) {
      const sentinel = Object.assign(new EventTarget(), {
        released: false, releaseCalls: 0,
        async release() {
          this.releaseCalls++
          this.systemRelease()
        },
        systemRelease() {
          this.released = true
          this.dispatchEvent(new Event("release"))
        },
      })
      requests[index].resolve(sentinel)
      await setImmediate()
      return sentinel
    },
  }
}

test("wake lock absent ou refusé, nouvelle demande uniquement lors d’un changement pertinent", async () => {
  const unavailable = createScreenWakeLock(new EventTarget())
  unavailable.setActive(true)
  unavailable.dispose()
  const { screen, requests, visibility, accept } = fixture()
  screen.setActive(true)
  requests[0].reject(new Error("not allowed"))
  await setImmediate()
  screen.setActive(true)
  visibility("visible")
  assert.equal(requests.length, 1)
  screen.setActive(false)
  screen.setActive(true)
  assert.equal(requests.length, 2)
  const lock = await accept(1)
  assert.equal(lock.released, false)
  screen.dispose()
  assert.equal(lock.releaseCalls, 1)
})

test("wake lock visible pendant l’activité, libéré à la pause et en arrière-plan", async () => {
  const { screen, requests, visibility, accept } = fixture()
  visibility("hidden")
  screen.setActive(true)
  assert.equal(requests.length, 0)
  visibility("visible")
  const first = await accept(0)
  assert.equal(first.released, false)
  screen.setActive(false)
  assert.equal(first.releaseCalls, 1)
  visibility("hidden")
  visibility("visible")
  assert.equal(requests.length, 1)
  screen.setActive(true)
  await setImmediate()
  const resumed = await accept(1)
  visibility("hidden")
  assert.equal(resumed.releaseCalls, 1)
  visibility("visible")
  await setImmediate()
  const visible = await accept(2)
  screen.setActive(false)
  assert.equal(visible.releaseCalls, 1)
  screen.dispose()
})

test("wake lock relâché par le système, réacquisition bornée", async () => {
  const { screen, requests, visibility, accept } = fixture()
  screen.setActive(true)
  const first = await accept(0)
  first.systemRelease()
  const second = await accept(1)
  second.systemRelease()
  assert.equal(requests.length, 2)
  visibility("hidden")
  visibility("visible")
  const third = await accept(2)
  screen.dispose()
  assert.equal(third.releaseCalls, 1)
})

test("wake lock tardif, attente de sa libération avant toute autre acquisition", async () => {
  const { screen, requests, visibility, accept } = fixture()
  screen.setActive(true)
  visibility("hidden")
  visibility("visible")
  assert.equal(requests.length, 1)
  const obsolete = await accept(0)
  assert.equal(obsolete.releaseCalls, 1)
  assert.equal(requests.length, 2)
  screen.dispose()
  await accept(1).then(lock => assert.equal(lock.releaseCalls, 1))
  assert.equal(requests.length, 2)
})
