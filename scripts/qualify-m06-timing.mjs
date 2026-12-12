/* global AudioBufferSourceNode, BaseAudioContext, Response, console, document, navigator, performance, process, window */
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { chromium } from "playwright"
import { expect } from "@playwright/test"
import { configure, setup, start, total } from "../e2e/helpers.mjs"

const [origin, output, scenario = "long"] = process.argv.slice(2)
assert.ok(origin && output && ["long", "short", "stall", "hidden", "load"].includes(scenario))
const long = scenario === "long"
const plan = long ? { series: 8, work: 180, rest: 60 } : { series: 3, work: 3, rest: 2 }
const totalMs = (5 + plan.series * plan.work + (plan.series - 1) * plan.rest) * 1000

// Diagnostic du build distribué via l'API DevTools de React et les appels réels de Web Audio.
function observeSession() {
  const trace = { transitions: [], audio: [], visibility: [], commits: 0 }
  window.jhlM06 = trace
  const readVisibility = () => trace.visibility.push([Math.round(performance.now()), document.visibilityState])
  document.addEventListener("visibilitychange", readVisibility)
  readVisibility()

  function findSnapshot(fiber) {
    for (let node = fiber; node; node = node.sibling) {
      const state = node.memoizedProps?.view?.state
      if (state?.authority === "web" && state.snapshot) return state.snapshot
      const inChild = findSnapshot(node.child)
      if (inChild) return inChild
    }
  }

  let previous
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    inject: () => 1,
    onCommitFiberRoot(_id, root) {
      trace.commits++
      const snapshot = findSnapshot(root.current)
      if (!snapshot) return
      const key = `${snapshot.status}/${snapshot.phase?.index}`
      if (key === previous) return
      previous = key
      trace.transitions.push({ atMs: performance.now(), phase: snapshot.phase?.kind ?? snapshot.status,
        series: snapshot.phase?.series ?? null, deadlineMs: snapshot.deadlineMs, elapsedMs: snapshot.elapsedActiveMs })
    },
  }

  const names = new WeakMap()
  const decoded = new WeakMap()
  const read = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function (...args) {
    const data = await read.apply(this, args)
    const file = /\/sounds\/([^/]+)\.wav$/.exec(this.url)?.[1]
    if (file) names.set(data, file)
    return data
  }
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = async function (data, ...args) {
    const buffer = await decode.call(this, data, ...args)
    const name = names.get(data)
    if (name) decoded.set(buffer, name)
    return buffer
  }
  const play = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    play.apply(this, args)
    trace.audio.push({ atMs: performance.now(), cue: decoded.get(this.buffer) ?? null })
  }
}

function timeline(startMs) {
  const phases = []
  const audio = []
  let next = startMs
  function append(phase, series, seconds, cue, countdown) {
    const atMs = next
    next += seconds * 1000
    phases.push({ atMs, phase, series, deadlineMs: next })
    if (cue) audio.push({ atMs, cue })
    for (let n = Math.min(3, seconds - 1); n > 0; n--) audio.push({ atMs: next - n * 1000, cue: countdown })
  }
  append("preparation", 1, 5, null, "prep_countdown")
  for (let i = 1; i <= plan.series; i++) {
    append("work", i, plan.work, "work_started", i === plan.series ? "final_work_countdown" : "work_countdown")
    if (i !== plan.series) append("rest", i, plan.rest, "rest_started", "rest_countdown")
  }
  phases.push({ atMs: next, phase: "finished", series: null, deadlineMs: null })
  audio.push({ atMs: next, cue: "finished" })
  return { phases, audio }
}

function stats(values) {
  const sorted = values.toSorted((a, b) => a - b)
  const at = p => Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(2))
  return { median: at(0.5), p95: at(0.95), max: at(1) }
}

await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: false, args: ["--mute-audio"] })
try {
  const context = await browser.newContext({ baseURL: origin, viewport: { width: 390, height: 844 }, colorScheme: "light" })
  await context.addInitScript(observeSession)
  for (let repeat = 1; repeat <= (scenario === "short" ? 3 : 1); repeat++) {
    const page = await context.newPage()
    const exceptions = []
    page.on("pageerror", error => exceptions.push(error.message))
    await setup(page)
    if (!long) await configure(page, { series: plan.series, work: [0, 0, plan.work], rest: [0, 0, plan.rest] })
    else await expect(total(page)).toHaveText("31:05")
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await start(page).click()
    const begun = await page.waitForFunction(() => window.jhlM06.transitions[0]?.deadlineMs)
    const startMs = (await begun.jsonValue()) - 5000
    const expected = timeline(startMs)
    console.log(scenario, repeat, "démarrée", new Date().toISOString())
    if (scenario === "load") {
      await page.evaluate(() => {
        const canvas = document.createElement("canvas")
        canvas.width = 780
        canvas.height = 1688
        canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;opacity:.25;pointer-events:none;z-index:20"
        document.body.append(canvas)
        const ctx = canvas.getContext("2d")
        function draw(now) {
          if (window.jhlM06.transitions.at(-1)?.phase === "finished") { canvas.remove(); return }
          for (let i = 0; i < 1800; i++) {
            ctx.fillStyle = i % 2 ? "#24599c" : "#63c050"
            ctx.fillRect((i * 13 + now) % 780, (i * 35 + now) % 1688, 75, 120)
          }
          window.requestAnimationFrame(draw)
        }
        window.requestAnimationFrame(draw)
      })
    }
    if (scenario === "stall") {
      await page.evaluate(() => {
        const deadline = window.jhlM06.transitions[0].deadlineMs
        return new Promise(resolve => window.setTimeout(() => {
          while (performance.now() < deadline + 450) { /* surcharge volontaire */ }
          resolve()
        }, Math.max(0, deadline - performance.now() - 150)))
      })
    }
    if (scenario === "hidden") {
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" })
        document.dispatchEvent(new window.Event("visibilitychange"))
      })
      await page.waitForTimeout(6200)
      await page.evaluate(() => {
        Reflect.deleteProperty(document, "visibilityState")
        document.dispatchEvent(new window.Event("visibilitychange"))
      })
    }
    await expect(page.getByRole("heading", { name: "Séance terminée" })).toBeVisible({ timeout: totalMs + 10_000 })
    const trace = await page.evaluate(() => window.jhlM06)
    const transitions = trace.transitions.slice(1).map((actual, index) => ({
      ...actual, referenceMs: expected.phases[index + 1]?.atMs,
      errorMs: actual.atMs - expected.phases[index + 1]?.atMs,
    }))
    const result = {
      browser: browser.version(), scenario, repeat, plan, totalMs, offline: true,
      observation: "React commit consuming the authority snapshot and Web Audio source.start returns",
      transitions: transitions.length, transitionMs: stats(transitions.map(row => row.errorMs)),
      lastTransitionErrorMs: Number(transitions.at(-1).errorMs.toFixed(2)),
      deadlineDriftMs: Math.max(...trace.transitions.slice(0, -1).map((row, i) => Math.abs(row.deadlineMs - expected.phases[i].deadlineMs))),
      modelElapsedMs: trace.transitions.at(-1).elapsedMs,
      audio: { expected: expected.audio.length, submitted: trace.audio.length,
        sameSequence: JSON.stringify(trace.audio.map(row => row.cue)) === JSON.stringify(expected.audio.map(row => row.cue)) },
      visibility: trace.visibility.map(([, value]) => value), commits: trace.commits, exceptions: exceptions.length,
    }
    await writeFile(join(output, `${scenario}-${repeat}.raw.json`), JSON.stringify({ trace, transitions, expected }) + "\n")
    await writeFile(join(output, `${scenario}-${repeat}.json`), JSON.stringify(result, null, 2) + "\n")
    console.log(JSON.stringify(result))
    assert.deepEqual(exceptions, [])
    assert.deepEqual(trace.transitions.map(({ phase, series, deadlineMs }) => ({ phase, series, deadlineMs })),
      expected.phases.map(({ phase, series, deadlineMs }) => ({ phase, series, deadlineMs })))
    assert.equal(result.modelElapsedMs, totalMs)
    if (long || scenario === "short") {
      assert.deepEqual(result.visibility, ["visible"])
      assert.ok(result.audio.sameSequence)
      assert.ok(result.transitionMs.p95 <= 100 && result.transitionMs.max <= 250)
    }
    if (scenario === "hidden") assert.deepEqual(result.visibility, ["visible", "hidden", "visible"])
    await context.setOffline(false)
    await page.close()
  }
} finally {
  await browser.close()
}
