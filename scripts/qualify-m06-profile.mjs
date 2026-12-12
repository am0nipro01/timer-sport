/* global document, navigator, process, window */
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { setTimeout as wait } from "node:timers/promises"
import { chromium } from "playwright"
import { expect } from "@playwright/test"
import { configure, pause, setup, start } from "../e2e/helpers.mjs"

const [origin, output, mode = "instrumented", repetitions = "3"] = process.argv.slice(2)
assert.ok(origin && output && ["instrumented", "external"].includes(mode))
const instrumented = mode === "instrumented"
const windowMs = 2200
const budgetMs = 1000 / 60
const finished = page => page.getByRole("heading", { name: "Séance terminée" })
const nav = (page, name) => page.getByRole("navigation").getByRole("button", { name, exact: true })
const wave = page => page.locator(".workout-background")
const last = page => wave(page).locator("path").last()
const skip = page => page.getByRole("button", { name: "Passer à l’effort suivant", exact: true })

function observe() {
  const counts = { root: 0, app: 0 }
  let appState
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    inject: () => 1,
    onCommitFiberRoot(_id, root) {
      counts.root++
      for (let fiber = root.current; fiber; fiber = fiber.child) {
        if (typeof fiber.memoizedProps?.pwaEnabled !== "boolean") continue
        if (fiber.memoizedState !== appState) counts.app++
        appState = fiber.memoizedState
        break
      }
    },
  }
  window.jhlM06Sample = ms => new Promise(resolve => {
    const intervals = []
    let previous
    let frame
    let pathChanges = 0
    const begin = { ...counts }
    function tick(time) {
      if (previous !== undefined) intervals.push(time - previous)
      previous = time
      frame = window.requestAnimationFrame(tick)
    }
    const svg = document.querySelector(".workout-background")
    const paths = new window.MutationObserver(records => { pathChanges += records.length })
    if (svg) paths.observe(svg, { subtree: true, attributes: true, attributeFilter: ["d"] })
    const longTasks = []
    const observer = new window.PerformanceObserver(list => longTasks.push(...list.getEntries().map(entry => entry.duration)))
    observer.observe({ type: "longtask" })
    frame = window.requestAnimationFrame(tick)
    window.setTimeout(() => {
      window.cancelAnimationFrame(frame)
      paths.disconnect()
      longTasks.push(...observer.takeRecords().map(entry => entry.duration))
      observer.disconnect()
      resolve({ intervals, pathChanges, longTasks, rootCommits: counts.root - begin.root, appCommits: counts.app - begin.app })
    }, ms)
  })
}

function cadence(intervals) {
  if (!intervals.length) return null
  const sorted = intervals.toSorted((a, b) => a - b)
  const at = p => Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(2))
  const delayed = intervals.filter(ms => ms > 1.5 * budgetMs).length
  const missed = intervals.reduce((sum, ms) => sum + Math.max(0, Math.round(ms / budgetMs) - 1), 0)
  return { intervals: intervals.length, hz: Math.round(1000 * intervals.length / intervals.reduce((a, b) => a + b) * 100) / 100,
    medianMs: at(0.5), p95Ms: at(0.95), p99Ms: at(0.99), maxMs: at(1), delayed,
    estimatedMissedSlots: missed, estimatedMissedPercent: Number((100 * missed / (intervals.length + missed)).toFixed(2)) }
}

const metricMap = metrics => Object.fromEntries(metrics.metrics.map(({ name, value }) => [name, value]))
const cpuByType = rows => Object.groupBy(rows, item => item.type)

function summarizeTrace(events, samples) {
  const mainThreads = new Set(events.filter(event => event.name === "thread_name" && event.args?.name === "CrRendererMain")
    .map(event => `${event.pid}:${event.tid}`))
  for (const sample of samples) {
    const main = events.filter(event => event.ph === "X" && mainThreads.has(`${event.pid}:${event.tid}`) &&
      event.ts >= sample.traceStartUs && event.ts < sample.traceEndUs)
    sample.trace = Object.fromEntries(["FireAnimationFrame", "Paint", "PrePaint", "UpdateLayerTree", "CompositeLayers", "RunTask"]
      .map(name => {
        const found = main.filter(event => event.name === name)
        return [name, { count: found.length, ms: Number((found.reduce((sum, event) => sum + (event.dur ?? 0), 0) / 1000).toFixed(3)) }]
      }))
    sample.trace.longMainTasks = main.filter(event => event.name === "RunTask" && event.dur > 50_000).length
    delete sample.traceStartUs
    delete sample.traceEndUs
  }
}

await mkdir(output, { recursive: true })
const results = []
for (let repeat = 1; repeat <= Number(repetitions); repeat++) {
  const browser = await chromium.launch({ headless: false, args: ["--mute-audio"] })
  try {
    const context = await browser.newContext({ baseURL: origin, viewport: { width: 390, height: 844 }, colorScheme: "light" })
    if (instrumented) await context.addInitScript(observe)
    const page = await context.newPage()
    const browserCdp = await browser.newBrowserCDPSession()
    const gpu = (await browserCdp.send("SystemInfo.getInfo")).gpu
    const environment = { browser: browser.version(), drivers: gpu.devices.map(({ vendorString, deviceString }) => [vendorString, deviceString]),
      compositor: gpu.featureStatus?.gpu_compositing, raster: gpu.featureStatus?.rasterization, ...(await page.evaluate(() =>
        ({ dpr: window.devicePixelRatio, viewport: [window.innerWidth, window.innerHeight], screen: [window.screen.width, window.screen.height] }))) }
    const cdp = await context.newCDPSession(page)
    await cdp.send("Performance.enable")
    const samples = []
    const events = []
    const completion = new Promise(resolve => browserCdp.once("Tracing.tracingComplete", resolve))
    browserCdp.on("Tracing.dataCollected", data => events.push(...data.value))
    if (!instrumented) await browserCdp.send("Tracing.start", { categories: "devtools.timeline,toplevel,disabled-by-default-devtools.timeline.frame", transferMode: "ReportEvents" })

    async function sample(state) {
      const before = metricMap(await cdp.send("Performance.getMetrics"))
      const cpusBefore = cpuByType((await browserCdp.send("SystemInfo.getProcessInfo")).processInfo)
      const observed = instrumented ? await page.evaluate(ms => window.jhlM06Sample(ms), windowMs) : await wait(windowMs)
      const cpusAfter = cpuByType((await browserCdp.send("SystemInfo.getProcessInfo")).processInfo)
      const after = metricMap(await cdp.send("Performance.getMetrics"))
      function cpu(kind) {
        const old = new Map((cpusBefore[kind] ?? []).map(item => [item.id, item.cpuTime]))
        return Number(((cpusAfter[kind] ?? []).reduce((sum, item) => sum + (item.cpuTime - (old.get(item.id) ?? item.cpuTime)), 0) * 1000).toFixed(2))
      }
      const sample = { state, ms: (after.Timestamp - before.Timestamp) * 1000,
        mainMs: Object.fromEntries(["TaskDuration", "ScriptDuration", "LayoutDuration", "RecalcStyleDuration"]
          .map(key => [key, Number(((after[key] - before[key]) * 1000).toFixed(3))])),
        cpuMs: { rendererProcesses: cpu("renderer"), gpuProcessCpu: cpu("GPU") },
        heapBytes: after.JSHeapUsedSize }
      if (instrumented) {
        const { intervals, ...rest } = observed
        Object.assign(sample, rest, { cadence: cadence(intervals) })
      } else {
        Object.assign(sample, { traceStartUs: before.Timestamp * 1e6, traceEndUs: after.Timestamp * 1e6 })
      }
      samples.push(sample)
    }

    await setup(page)
    await configure(page, { series: 8, work: [0, 0, 10], rest: [0, 0, 8] })
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await wait(350)
    await sample("configuration")
    for (const [label, state] of [["Programmes", "programmes"], ["Paramètres", "paramètres"]]) {
      await nav(page, label).click()
      await wait(400)
      await sample(state)
    }
    await nav(page, "Minuteur").click()
    await start(page).click()
    await expect(wave(page)).toHaveAttribute("data-series-level", "0")
    await sample("préparation")
    await expect(wave(page)).toHaveAttribute("data-series-level", "0.125", { timeout: 6000 })
    await wait(1800)
    await sample("effort")
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" })
      document.dispatchEvent(new window.Event("visibilitychange"))
    })
    await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
    await sample("masquage simulé en effort")
    await page.evaluate(() => {
      Reflect.deleteProperty(document, "visibilityState")
      document.dispatchEvent(new window.Event("visibilitychange"))
    })
    await expect(wave(page)).toHaveAttribute("data-wave-motion", "running")
    await expect(page.locator(".workout-stage")).toHaveAttribute("data-phase", "rest", { timeout: 10_000 })
    await wait(400)
    await sample("repos")
    await pause(page).click()
    await wait(350)
    await sample("pause")
    await page.getByRole("button", { name: "Reprendre", exact: true }).click()
    for (let level = 2; level <= 8; level++) {
      await skip(page).click()
      await expect(wave(page)).toHaveAttribute("data-series-level", String(level / 8))
    }
    await expect(last(page)).toHaveAttribute("d", /^M0 0H[\d.]+V[\d.]+H0Z$/)
    await wait(350)
    await sample("dernier effort stabilisé")
    await expect(finished(page)).toBeVisible({ timeout: 12_000 })
    await wait(400)
    await sample("terminée")
    await page.getByRole("button", { name: "Retour à la configuration", exact: true }).click()
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.reload()
    await start(page).click()
    await page.getByRole("button", { name: "Passer au premier effort", exact: true }).click()
    await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
    await wait(350)
    await sample("mouvement réduit")

    if (!instrumented) {
      await browserCdp.send("Tracing.end")
      await completion
      summarizeTrace(events, samples)
      await writeFile(join(output, `trace-${repeat}.json`), JSON.stringify({ traceEvents: events }))
    }
    results.push({ repeat, environment, samples })
    await writeFile(join(output, `${mode}.json`), JSON.stringify({ budgetMs, windowMs, results }, null, 2) + "\n")
  } finally {
    await browser.close()
  }
}
