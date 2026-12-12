/* global AudioContext, document, fetch, indexedDB, navigator, performance, process, window */
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { setTimeout as wait } from "node:timers/promises"
import { chromium } from "playwright"
import { expect } from "@playwright/test"
import { configure, pause, phase, resume, start, stop, total } from "../e2e/helpers.mjs"

const [target, output] = process.argv.slice(2)
assert.ok(["device", "emulator"].includes(target) && output)
const emulator = target === "emulator"
const app = "org.example.intervaltimer.dev"
const activity = app + "/.MainActivity"
const adb = (...args) => execFileSync(process.env.JHL_ADB ?? "adb", [emulator ? "-e" : "-d", ...args], { timeout: 12_000 })
const shell = (...args) => adb("shell", ...args).toString().trim()
const focus = () => shell("dumpsys", "window").split(/\r?\n/).find(line => line.includes("mCurrentFocus"))?.includes(app)
const settings = page => page.evaluate(() => new Promise((resolve, reject) => {
  const request = indexedDB.open("jhl")
  request.onerror = () => reject(request.error)
  request.onsuccess = () => {
    const db = request.result
    const tx = db.transaction(["settings", "programs"], "readonly")
    const config = tx.objectStore("settings").get("configuration")
    const theme = tx.objectStore("settings").get("theme")
    const language = tx.objectStore("settings").get("language")
    const programs = tx.objectStore("programs").count()
    tx.oncomplete = () => { db.close(); resolve({ config: config.result, theme: theme.result, language: language.result, programs: programs.result }) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  }
}))

assert.equal(shell("getprop", "ro.kernel.qemu") === "1", emulator)
assert.doesNotMatch(shell("dumpsys", "window", "policy"), /\bshowing=true\b/, "Déverrouiller l’appareil pour la recette au premier plan")
await mkdir(output, { recursive: true })
shell("am", "start", "-W", "-n", activity)
const pid = shell("pidof", app)
assert.match(pid, /^\d+$/)
const port = adb("forward", "tcp:0", "localabstract:webview_devtools_remote_" + pid).toString().trim()
assert.match(port, /^\d+$/)
const endpoint = "http://127.0.0.1:" + port
let browser
try {
  browser = await chromium.connectOverCDP(endpoint, { noDefaults: true, timeout: 10_000 })
  const page = browser.contexts()[0].pages().find(candidate => candidate.url().startsWith("https://localhost"))
  assert.ok(page)
  const button = name => page.getByRole("button", { name, exact: true })
  const wave = page.locator(".workout-background")
  const snapshot = () => page.evaluate(() => window.Capacitor.Plugins.IntervalTimer.getSnapshot())
  const capture = name => writeFile(join(output, name + ".png"), adb("exec-out", "screencap", "-p"))
  async function showConfiguration() {
    const timer = button("Minuteur")
    const workoutBack = button("Retour à la configuration")
    await expect(timer.or(workoutBack)).toBeVisible()
    if (await workoutBack.isVisible()) await workoutBack.click()
    await timer.click()
    await expect(start(page)).toBeEnabled()
  }
  await page.addInitScript(() => {
    const trace = { events: [], webAudio: 0, wakeRequests: 0 }
    window.jhlM06Android = trace
    for (const type of ["pointerdown", "pointerup", "click"]) document.addEventListener(type, event => {
      trace.events.push({ type, trusted: event.isTrusted, pointer: event.pointerType, atMs: performance.now(),
        onStart: !!event.target.closest(".start-button") })
    }, true)
    window.AudioContext = class extends AudioContext {
      constructor(...args) { super(...args); trace.webAudio++ }
    }
    if (navigator.wakeLock) {
      const request = navigator.wakeLock.request.bind(navigator.wakeLock)
      navigator.wakeLock.request = (...args) => { trace.wakeRequests++; return request(...args) }
    }
  })
  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("lang", "fr")
  await showConfiguration()
  const initial = await settings(page)
  const osMode = () => shell("dumpsys", "display").split(/\r?\n/)
    .map(line => /(?:mActiveSfDisplayMode|mActiveMode)[=:]\s*.*?(?:peakRefreshRate|refreshRate|fps)[=:]\s*([\d.]+)/i.exec(line)?.[1])
    .filter(Boolean).map(Number)
  const result = {
    target, android: shell("getprop", "ro.build.version.release"), api: Number(shell("getprop", "ro.build.version.sdk")),
    hyperOS: shell("getprop", "ro.mi.os.version.incremental") || undefined,
    webView: shell("dumpsys", "webviewupdate").match(/Current WebView package \(name, version\): \([^)]+, ([\d.]+)\)/)?.[1],
    widthHeight: shell("wm", "size").match(/Physical size: (\d+x\d+)/)?.[1],
    dpi: Number(shell("wm", "density").match(/Physical density: (\d+)/)?.[1]),
    css: await page.evaluate(() => ({ viewport: [window.innerWidth, window.innerHeight], dpr: window.devicePixelRatio })),
    lowPower: shell("settings", "get", "global", "low_power"), airplane: shell("cmd", "connectivity", "airplane-mode"),
    batteryPct: Number(shell("dumpsys", "battery").match(/level: (\d+)/)?.[1]),
    batteryTempC: Number(shell("dumpsys", "battery").match(/temperature: (\d+)/)?.[1]) / 10,
    thermalStatus: Number(shell("dumpsys", "thermalservice").match(/Thermal Status: (\d+)/)?.[1]),
    starts: [], cadence: [],
  }
  const recording = () => page.evaluate(() => window.jhlM06Android.events.splice(0))
  async function tap(control) {
    const box = await control.boundingBox()
    assert.ok(box)
    const point = [box.x + box.width / 2, box.y + box.height / 2]
    const matched = await control.evaluate((element, [x, y]) => element.contains(document.elementFromPoint(x, y)), point)
    const targets = await fetch(endpoint + "/json/list").then(response => response.json())
    const { screenX, screenY } = JSON.parse(targets.find(item => item.url.startsWith("https://localhost/")).description)
    const targetPoint = point.map((value, i) => String(Math.round(value * result.css.dpr + [screenX, screenY][i])))
    const hasFocus = focus()
    const enabled = await control.isEnabled()
    const begin = performance.now()
    shell("input", "tap", ...targetPoint)
    return { matched, hasFocus, enabled, injectionMs: Math.round(performance.now() - begin) }
  }
  async function beginWorkout(label) {
    await expect(start(page)).toBeEnabled()
    await recording()
    const initial = await snapshot()
    const injection = await tap(start(page))
    const accepted = await expect(phase(page)).toHaveAttribute("data-phase", "preparation", { timeout: 2500 })
      .then(() => true, () => false)
    const events = await recording()
    const state = await snapshot()
    result.starts.push({ label, ...injection, accepted, newNativeSession: state.snapshot.sessionId !== initial.snapshot.sessionId,
      delivered: events.map(({ type, trusted, pointer, onStart }) => ({ type, trusted, pointer, onStart })) })
    await writeFile(join(output, "android.json"), JSON.stringify(result, null, 2) + "\n")
    assert.ok(accepted, "Injection ADB sur Démarrer")
    assert.notEqual(state.snapshot.sessionId, initial.snapshot.sessionId)
    assert.equal(events.filter(event => event.type === "click" && event.onStart).length, 1)
    assert.notEqual(state.authority, "web")
    return state
  }
  async function sample(label) {
    const observed = await page.evaluate(() => new Promise(resolve => {
      const times = []
      function record(now) {
        times.push(now)
        if (now - times[0] < 1800) window.requestAnimationFrame(record)
        else resolve(times.slice(1).map((value, i) => value - times[i]))
      }
      window.requestAnimationFrame(record)
    }))
    const sorted = observed.toSorted((a, b) => a - b)
    const at = p => Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(2))
    result.cadence.push({ label, intervals: sorted.length, medianMs: at(0.5), p95Ms: at(0.95), p99Ms: at(0.99), maxMs: at(1), displayModesHz: osMode() })
  }
  const finish = page.getByRole("heading", { name: "Séance terminée" })
  async function stopIfRunning() {
    if (await finish.isVisible()) await button("Retour à la configuration").click()
    else if (await stop(page).isVisible()) {
      await stop(page).click()
      await button("Confirmer l’arrêt").click()
    }
    await expect(start(page)).toBeEnabled()
  }
  try {
    await capture("configuration")
    for (let i = 1; i <= 2; i++) {
      await beginWorkout("configuration existante " + i)
      await stopIfRunning()
    }
    await configure(page, { series: 2, work: [0, 0, 9], rest: [0, 0, 5] })
    await expect(total(page)).toHaveText("00:28")
    const begun = await beginWorkout("séance contrôlée")
    await sample("préparation")
    await expect(phase(page)).toHaveAttribute("data-phase", "work", { timeout: 6500 })
    await wait(550)
    await sample("effort 1/2")
    await capture("effort")
    shell("input", "keyevent", "KEYCODE_HOME")
    await expect(wave).toHaveAttribute("data-wave-motion", "still")
    const hidden = await page.evaluate(() => document.visibilityState)
    shell("am", "start", "-W", "-n", activity)
    await expect(wave).toHaveAttribute("data-wave-motion", "running")
    result.background = { hidden, sameSession: (await snapshot()).snapshot.sessionId === begun.snapshot.sessionId }
    await expect(phase(page)).toHaveAttribute("data-phase", "rest", { timeout: 13_000 })
    await wait(400)
    await sample("repos")
    await tap(pause(page))
    await expect(phase(page)).toHaveAttribute("data-timer-status", "paused")
    assert.equal((await snapshot()).snapshot.status, "paused")
    await tap(button("Passer à l’effort suivant"))
    await expect(wave).toHaveAttribute("data-series-level", "1")
    assert.equal((await snapshot()).snapshot.status, "paused")
    await tap(resume(page))
    await expect(phase(page)).toHaveAttribute("data-timer-status", "work")
    await expect(wave.locator("path").last()).toHaveAttribute("d", /^M0 0H[\d.]+V[\d.]+H0Z$/)
    await sample("dernier effort stabilisé")
    await capture("derniere-serie")
    await tap(stop(page))
    await expect(page.getByRole("alertdialog")).toBeVisible()
    await tap(button("Annuler"))
    await expect(page.getByRole("alertdialog")).toHaveCount(0)
    await expect(finish).toBeVisible({ timeout: 12_000 })
    assert.equal((await snapshot()).snapshot.status, "finished")
    await capture("fin")
    result.nativeAuthority = true
    result.controlFlow = { pause: true, skipWhilePaused: true, resume: true, canceledStop: true, naturalFinish: true, confirmedStop: true }
    result.isolation = await page.evaluate(async () => ({ workers: (await navigator.serviceWorker?.getRegistrations() ?? []).length,
      wakeRequests: window.jhlM06Android.wakeRequests, webAudio: window.jhlM06Android.webAudio,
      webModulesAndWav: performance.getEntriesByType("resource").filter(entry => /\/assets\/web-client-|\/sounds\//.test(entry.name)).length }))
    assert.ok(Object.values(result.isolation).every(value => value === 0))
  } finally {
    if (!focus()) shell("am", "start", "-W", "-n", activity)
    await stopIfRunning()
    const current = await settings(page)
    if (JSON.stringify(current.config) !== JSON.stringify(initial.config)) {
      await page.evaluate(config => new Promise((resolve, reject) => {
        const request = indexedDB.open("jhl")
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction("settings", "readwrite")
          const store = tx.objectStore("settings")
          if (config === undefined) store.delete("configuration")
          else store.put(config, "configuration")
          tx.oncomplete = () => { db.close(); resolve() }
          tx.onabort = () => { db.close(); reject(tx.error) }
        }
      }), initial.config)
      await page.reload()
      await showConfiguration()
    }
    result.settingsAndProgramCountPreserved = JSON.stringify(await settings(page)) === JSON.stringify(initial)
    await writeFile(join(output, "android.json"), JSON.stringify(result, null, 2) + "\n")
    assert.ok(result.settingsAndProgramCountPreserved)
  }
} finally {
  await browser?.close().catch(() => undefined)
  adb("forward", "--remove", "tcp:" + port)
}
