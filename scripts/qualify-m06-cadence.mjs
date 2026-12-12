/* global document, performance, process, window */
import assert from "node:assert/strict"
import { writeFile } from "node:fs/promises"
import { chromium } from "playwright"
import { expect } from "@playwright/test"
import { phase, setup, start } from "../e2e/helpers.mjs"

const [origin, output] = process.argv.slice(2)
assert.ok(origin && output)

function controlFrames() {
  const callbacks = new Map()
  const realNow = performance.now.bind(performance)
  let time = realNow()
  let withinFrame = false
  let id = 0
  Object.defineProperty(performance, "now", { value: () => withinFrame ? time : realNow(), configurable: true })
  window.requestAnimationFrame = callback => { callbacks.set(++id, callback); return id }
  window.cancelAnimationFrame = key => callbacks.delete(key)
  window.jhlM06Step = delta => {
    time += delta
    withinFrame = true
    const queued = [...callbacks.values()]
    callbacks.clear()
    try { for (const callback of queued) callback(time) } finally { withinFrame = false }
    const svg = document.querySelector(".workout-background")
    if (!svg) return null
    const path = svg.querySelector("path").getAttribute("d")
    const pathY = [...path.matchAll(/[ML][\d.]+ (-?[\d.]+)/g)].slice(0, 32).map(match => Number(match[1]))
    const center = pathY.reduce((sum, y) => sum + y, 0) / pathY.length
    const angle = pathY.length === 32 ? Math.atan2(pathY[0] - center, pathY[8] - center) : null
    return { level: 1 - center / svg.clientHeight, angle,
      paletteReady: window.getComputedStyle(svg).backgroundColor === "rgb(76, 149, 63)" &&
        window.getComputedStyle(svg.querySelector("rect")).fill === "rgb(99, 192, 80)" }
  }
}

const after = (hz, ms) => Array.from({ length: Math.round(hz * ms / 1000) }, () => 1000 / hz)
const scenarios = {
  hz60: after(60, 1000), hz120: after(120, 1000),
  hz60to120: [...after(60, 400), ...after(120, 600)],
  late33ms: [...after(60, 200), 1000 / 30, ...after(60, 1000 - 200 - 1000 / 30)],
  late80ms: [...after(60, 200), 80, ...after(60, 1000 - 280)],
}

const browser = await chromium.launch()
const results = {}
try {
  for (const [label, deltas] of Object.entries(scenarios)) {
    const page = await browser.newPage({ baseURL: origin, viewport: { width: 390, height: 844 } })
    await page.addInitScript(controlFrames)
    await setup(page)
    await page.evaluate(() => { for (let n = 0; n < 20; n++) window.jhlM06Step(1000 / 60) })
    await start(page).click({ force: true })
    await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
    await page.getByRole("button", { name: "Passer au premier effort" }).click({ force: true })
    await expect(phase(page)).toHaveAttribute("data-phase", "work")
    // Let the passive subscription mount before stepping the shared animation loop.
    await page.waitForTimeout(100)
    results[label] = await page.evaluate(steps => {
      const seed = window.jhlM06Step(1000 / 60)
      let elapsed = 1000 / 60
      let colorSettledMs = seed.paletteReady ? elapsed : null
      let sample400ms
      let last = seed
      for (const delta of steps) {
        elapsed += delta
        last = window.jhlM06Step(delta)
        if (last.paletteReady && colorSettledMs === null) colorSettledMs = elapsed
        if (Math.abs(elapsed - 1000 / 60 - 400) < 0.0001) sample400ms = last
      }
      return { elapsedMs: elapsed, colorSettledMs, seed, sample400ms, last }
    }, deltas)
    await page.close()
  }
  await writeFile(output, JSON.stringify({ browser: browser.version(), synthetic: true, results }, null, 2) + "\n")
  for (const variant of ["hz120", "hz60to120", "late33ms"]) {
    for (const state of ["sample400ms", "last"]) {
      assert.ok(Math.abs(results.hz60[state].level - results[variant][state].level) < 0.0001, variant)
      assert.ok(Math.abs(results.hz60[state].angle - results[variant][state].angle) < 0.003, variant)
    }
    assert.ok(results[variant].colorSettledMs >= 260 && results[variant].colorSettledMs <= 277, variant)
  }
} finally {
  await browser.close()
}
