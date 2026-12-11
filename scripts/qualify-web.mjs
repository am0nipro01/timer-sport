import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import console from "node:console"
import { mkdir, mkdtemp, open, readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import process from "node:process"
import { preview } from "vite"

const mode = process.argv[2]
assert.ok(["long", "short", "controls"].includes(mode), "Argument attendu · long, short ou controls")
assert.ok(process.env.M02_CHROMIUM, "Indiquer le binaire Chromium dans M02_CHROMIUM")
const headful = process.env.M02_HEADFUL === "1"
const reports = resolve(process.env.M02_REPORT_DIR ?? ".reports/m02")
await mkdir(reports, { recursive: true })
const profile = await mkdtemp(resolve(reports, "chromium-"))
const browserLog = await open(resolve(profile, "chromium.log"), "w")
const server = await preview({ preview: { host: "127.0.0.1", port: 0 }, logLevel: "error" })
const address = server.resolvedUrls.local[0] + "diagnostic-m02.html"
const chrome = spawn(process.env.M02_CHROMIUM, [
  ...(headful ? [] : ["--headless"]),
  ...(process.env.M02_NO_SANDBOX === "1" ? ["--no-sandbox"] : []),
  "--disable-gpu", "--disable-background-networking", "--no-first-run",
  "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
  "--user-data-dir=" + profile, "about:blank",
], { stdio: ["ignore", browserLog.fd, browserLog.fd] })

const requests = []
const exceptions = []
let socket
let dialog
const commands = new Map()
let commandId = 0
let visit = 0

async function until(read, timeoutMs, intervalMs = 100) {
  const end = globalThis.performance.now() + timeoutMs
  do {
    const value = await read()
    if (value) return value
    await delay(intervalMs)
  } while (globalThis.performance.now() < end)
  throw new Error("Délai dépassé après " + timeoutMs + " ms")
}

function cdp(method, params = {}) {
  const id = ++commandId
  return new Promise((accept, reject) => {
    commands.set(id, { accept, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await cdp("Runtime.evaluate", {
    expression, returnByValue: true, awaitPromise: true,
  })
  assert.equal(exceptionDetails, undefined, JSON.stringify(exceptionDetails))
  return result.value
}

async function click(id, release = true) {
  const point = await evaluate("(() => { const r = document.getElementById(" + JSON.stringify(id)
    + ").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()")
  await cdp("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, ...point })
  const pending = cdp("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, ...point })
  return release ? pending : { pending }
}

async function prepare() {
  await cdp("Network.emulateNetworkConditions", {
    offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
  })
  const url = address + "?run=" + ++visit
  await cdp("Page.navigate", { url })
  try {
    await until(() => evaluate('typeof window.m02Trace === "function" && navigator.onLine && location.href === '
      + JSON.stringify(url)), 10_000)
  } catch (error) {
    const state = await evaluate("({ url: location.href, online: navigator.onLine, audio: "
      + "document.getElementById('audio-state')?.textContent })")
    throw new Error("Initialisation du diagnostic · " + JSON.stringify(state), { cause: error })
  }
  await evaluate("window.m02Visibility = [document.visibilityState];"
    + 'document.addEventListener("visibilitychange", () => window.m02Visibility.push(document.visibilityState))')
  const before = requests.length
  await cdp("Network.emulateNetworkConditions", {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
  })
  await until(() => evaluate("!navigator.onLine && document.visibilityState === 'visible'"), 3000)
  return before
}

function stats(values) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return {
    n: sorted.length,
    min: sorted[0],
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
    max: sorted.at(-1),
  }
}

function expectedTimeline(name, start) {
  const durations = name === "long" ? { preparation: 5, work: 30, rest: 30, series: 61 }
    : { preparation: 3, work: 1, rest: 1, series: 60 }
  const transitions = []
  const cues = []
  let from = start.atMs
  let phaseIndex = 0
  function cue(type, marker, atMs, phase = phaseIndex) {
    cues.push({ id: [start.sessionId, phase, type, marker].join(":"), atMs })
  }
  function phase(kind, duration, final = false) {
    const to = from + duration * 1000
    if (kind !== "prep") cue(kind + "Started", 0, from)
    const type = final ? "finalWorkCountdown" : kind + "Countdown"
    for (let seconds = Math.min(3, duration - (kind === "prep" ? 0 : 1)); seconds > 0; seconds--) {
      cue(type, seconds, to - seconds * 1000)
    }
    transitions.push(to)
    from = to
    phaseIndex++
  }
  phase("prep", durations.preparation)
  for (let series = 1; series <= durations.series; series++) {
    phase("work", durations.work, series === durations.series)
    if (series < durations.series) phase("rest", durations.rest)
  }
  cue("finished", 0, from, phaseIndex - 1)
  return { transitions, cues, elapsedMs: from - start.atMs }
}

async function nominal(name, repeat) {
  const since = await prepare()
  await evaluate('document.querySelector("#scenario").value = ' + JSON.stringify(name))
  await click("start")
  await until(() => evaluate("window.m02Trace().snapshot.sessionId"), 3000)
  console.log("Séance", name, repeat, "démarrée", new Date().toISOString())
  await until(() => evaluate("window.m02Trace().snapshot.status === 'finished'"),
    name === "long" ? 3_690_000 : 128_000, 2000)
  await until(() => evaluate("window.m02Trace().audioStates.at(-1)?.state === 'closed'"), 3000)

  const trace = await evaluate("window.m02Trace()")
  const transitionRows = trace.updates.flatMap(row => row.transitions.map(transition => ({ row, transition })))
  const expected = expectedTimeline(name, transitionRows[0].transition)
  const deadlines = transitionRows.filter(item => item.transition.cause === "deadline")
  const published = trace.deliveries
  const byId = new Map(published.map(event => [event.signal.id, event]))
  const expectedIds = new Set(expected.cues.map(cue => cue.id))
  const submitted = trace.playback.filter(event => event.result === "submitted")
  const ended = trace.playback.filter(event => event.result === "ended")
  const audioDrops = trace.playback.filter(event => event.result !== "submitted" && event.result !== "ended")
  const newRequests = requests.slice(since)
  const visibility = await evaluate("window.m02Visibility")
  const driftMs = deadlines.map((item, index) => item.transition.atMs - expected.transitions[index])
  const transitionCallbackMs = stats(deadlines.map(({ transition, row }) => row.callbackAtMs - transition.atMs))
  const result = {
    scenario: name, repeat, elapsedMs: trace.snapshot.elapsedActiveMs,
    transitionCallbackMs,
    transitionPublishedMs: stats(deadlines.map(({ transition, row }) => row.publishedAtMs - transition.atMs)),
    allTimeoutsMs: stats(trace.updates.filter(row => row.trigger === "timeout")
      .map(row => row.callbackAtMs - row.wakeAtMs)),
    signalDeliveryMs: stats(published.map(({ signal, atMs }) => atMs - signal.scheduledAtMs)),
    sourceStartCallMs: stats(submitted.map(({ id, atMs }) => atMs - byId.get(id).signal.scheduledAtMs)),
    signalFromDeliveryToStartCallMs: stats(submitted.map(({ id, atMs }) => atMs - byId.get(id).atMs)),
    maxModelDriftMs: Math.max(...driftMs.map(Math.abs)),
    finalModelDriftMs: driftMs.at(-1),
    signals: {
      expected: expected.cues.length, emitted: published.length, submitted: submitted.length,
      ended: ended.length,
      missing: expected.cues.filter(cue => !byId.has(cue.id)).length,
      unexpected: published.filter(event => !expectedIds.has(event.signal.id)).length,
      duplicate: published.length - byId.size,
      expired: audioDrops.filter(event => event.result === "expired").length,
      otherPlayerDrops: audioDrops.filter(event => event.result !== "expired").length,
    },
    visibility, externalRequestsInSession: newRequests.filter(url => !url.startsWith(server.resolvedUrls.local[0])).length,
    allRequestsInSession: newRequests.length,
    offlineInSession: await evaluate("!navigator.onLine"),
    contextClosed: true,
  }
  await writeFile(resolve(reports, "raw-web-" + name + "-" + repeat + ".json"), JSON.stringify(trace))
  console.log(JSON.stringify(result))
  assert.deepEqual(deadlines.map(({ transition }) => transition.atMs), expected.transitions)
  assert.deepEqual(published.map(event => ({ id: event.signal.id, atMs: event.signal.scheduledAtMs })), expected.cues)
  assert.deepEqual(submitted.map(event => event.id), expected.cues.map(cue => cue.id))
  assert.deepEqual(ended.map(event => event.id), expected.cues.map(cue => cue.id))
  assert.equal(audioDrops.length, 0)
  assert.equal(trace.snapshot.elapsedActiveMs, expected.elapsedMs)
  assert.deepEqual(visibility, ["visible"])
  assert.equal(newRequests.length, 0)
  assert.ok(result.offlineInSession)
  assert.ok(transitionCallbackMs.p95 <= 100 && transitionCallbackMs.max <= 250)
  assert.ok(result.transitionPublishedMs.p95 <= 100 && result.transitionPublishedMs.max <= 250)
  return result
}

async function controls() {
  const since = await prepare()
  await click("start")
  await until(() => evaluate("window.m02Trace().deliveries.length"), 3000)
  await click("pause")
  const count = await evaluate("window.m02Trace().deliveries.length")
  await click("skip")
  await delay(1100)
  assert.equal(await evaluate("window.m02Trace().deliveries.length"), count)
  assert.equal(await evaluate("window.m02Trace().snapshot.status"), "paused")
  await click("resume")
  await until(() => evaluate("window.m02Trace().deliveries.at(-1).signal.type === 'workStarted'"), 3000)

  for (const accept of [false, true]) {
    const { pending } = await click("stop", false)
    await until(() => dialog, 1500)
    assert.equal(dialog.type, "confirm")
    dialog = null
    await cdp("Page.handleJavaScriptDialog", { accept })
    await pending
    if (!accept) assert.notEqual(await evaluate("window.m02Trace().snapshot.status"), "stopped")
  }

  const before = await evaluate("window.m02Trace().updates.length")
  await delay(1100)
  const trace = await evaluate("window.m02Trace()")
  assert.equal(trace.snapshot.status, "stopped")
  assert.equal(trace.snapshot.nextWakeAtMs, null)
  assert.equal(trace.updates.length, before)
  assert.equal(trace.audioStates.at(-1).state, "closed")
  assert.equal(requests.length, since)

  await prepare()
  await click("start")
  await until(() => evaluate("window.m02Trace().deliveries.length"), 3000)
  await evaluate("(() => { const start = window.m02Trace().updates[0].transitions[0].atMs;"
    + "while (performance.now() < start + 3350) {} })()")
  await until(() => evaluate("window.m02Trace().deliveries.some(event => event.signal.type === 'restStarted')"), 3000)
  const delayed = await evaluate("window.m02Trace()")
  const lateTransition = delayed.updates.find(row => row.transitions.some(item => item.cause === "deadline"))
  assert.ok(lateTransition)
  assert.deepEqual(delayed.deliveries.map(event => event.signal.type), ["prepCountdown", "restStarted"])
  const callbackLatenessMs = lateTransition.callbackAtMs - lateTransition.transitions[0].atMs
  assert.ok(callbackLatenessMs > 250)

  await prepare()
  await click("start")
  await until(() => evaluate("window.m02Trace().deliveries.length"), 3000)
  const { targetId } = await cdp("Target.createTarget", { url: "about:blank" })
  let visibilityResult
  try {
    await until(() => evaluate("document.visibilityState === 'hidden'"), 3000)
    await delay(1200)
    await cdp("Page.bringToFront")
    await until(() => evaluate("window.m02Trace().updates.some(row => row.trigger === 'visible')"), 3000)
    const visibility = await evaluate("window.m02Visibility")
    const returned = await evaluate("window.m02Trace()")
    assert.deepEqual(visibility, ["visible", "hidden", "visible"])
    const ids = returned.deliveries.map(row => row.signal.id)
    assert.equal(new Set(ids).size, ids.length)
    visibilityResult = { states: visibility, refreshed: true, duplicate: 0 }
  } finally {
    await cdp("Target.closeTarget", { targetId })
  }
  return {
    controls: { pausedSkipSilent: true, resumedWithWorkStarted: true, stopConfirmation: true,
      noWakeAfterStop: true, contextClosed: true },
    stall: { callbackLatenessMs, publicationLatenessMs: lateTransition.publishedAtMs - lateTransition.transitions[0].atMs,
      emitted: 2, missedAndExpiredOnFirstRefresh: 3, duplicate: 0 },
    visibility: visibilityResult,
  }
}

try {
  const port = await until(async () => {
    if (chrome.exitCode !== null) throw new Error("Chromium arrêté · " + profile)
    try {
      return (await readFile(resolve(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]
    } catch (error) {
      if (error.code !== "ENOENT") throw error
      return false
    }
  }, 10_000)
  const debuggingUrl = "http://127.0.0.1:" + port
  const meta = await globalThis.fetch(debuggingUrl + "/json/version").then(response => response.json())
  const pages = await globalThis.fetch(debuggingUrl + "/json/list").then(response => response.json())
  socket = new globalThis.WebSocket(pages.find(target => target.type === "page").webSocketDebuggerUrl)
  await new Promise((accept, reject) => {
    socket.addEventListener("open", accept, { once: true })
    socket.addEventListener("error", reject, { once: true })
  })
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data)
    if (message.id) {
      const command = commands.get(message.id)
      commands.delete(message.id)
      if (message.error) command?.reject(new Error(message.error.message))
      else command?.accept(message.result)
    } else if (message.method === "Network.requestWillBeSent") {
      requests.push(message.params.request.url)
    } else if (message.method === "Runtime.exceptionThrown") {
      exceptions.push(message.params.exceptionDetails.text)
    } else if (message.method === "Page.javascriptDialogOpening") {
      dialog = message.params
    }
  })
  socket.addEventListener("close", () => {
    for (const command of commands.values()) command.reject(new Error("Chromium déconnecté"))
    commands.clear()
  })
  for (const domain of ["Network", "Runtime", "Page"]) await cdp(domain + ".enable")
  console.log(meta.Browser, headful ? "fenêtre graphique" : "headless", "·", mode)
  const results = mode === "controls" ? await controls()
    : mode === "short" ? [await nominal("short", 1), await nominal("short", 2)] : [await nominal("long", 1)]
  assert.deepEqual(exceptions, [])
  const summary = { browser: meta.Browser, headful, results, javascriptExceptions: exceptions.length }
  await writeFile(resolve(reports, "web-" + mode + ".json"), JSON.stringify(summary, null, 2) + "\n")
  console.log("Vérifications Chromium réussies")
} finally {
  socket?.close()
  chrome.kill()
  await browserLog.close()
  await server.close()
}
