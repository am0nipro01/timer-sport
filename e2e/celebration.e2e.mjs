import { expect, test } from "@playwright/test"
import { configure, freeze, pause, phase, resume, setup, start, stop } from "./helpers.mjs"

const confetti = page => page.locator("[data-confetti]")
const success = page => page.getByRole("heading", { name: "Séance terminée" })
const back = page => page.getByRole("button", { name: "Retour à la configuration" })

async function prepare(page) {
  await page.addInitScript(() => {
    const trace = window.celebrationTrace = { finishes: [], bursts: [], frames: 0 }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args)
      if (this.buffer.duration > 0.3) trace.finishes.push(window.performance.now())
    }
    const seen = new WeakSet()
    const clear = window.CanvasRenderingContext2D.prototype.clearRect
    window.CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.hasAttribute("data-confetti")) {
        trace.frames++
        if (!seen.has(this.canvas)) {
          seen.add(this.canvas)
          trace.bursts.push(window.performance.now())
        }
      }
      clear.apply(this, args)
    }
  })
  await freeze(page)
  await setup(page)
  await configure(page, { series: 2, work: [0, 0, 2], rest: [0, 0, 1] })
}

const trace = page => page.evaluate(() => window.celebrationTrace)

test.describe("M07-TER en mouvement", () => {
  test.use({ reducedMotion: "no-preference" })

  test("fin visible hors ligne, départ commun avec audio et libération après deux séances", async ({ page, context }) => {
    await prepare(page)
    for (const index of [0, 1]) {
      await context.setOffline(false)
      await start(page).click()
      await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
      await context.setOffline(true)
      await page.clock.runFor(9_900)
      await expect(phase(page)).toHaveAttribute("data-phase", "work")
      await expect(confetti(page)).toHaveCount(0)
      await page.clock.runFor(180)
      await expect(success(page)).toBeVisible()
      await expect(confetti(page)).toHaveCSS("pointer-events", "none")
      await expect(back(page)).toBeEnabled()
      const active = await trace(page)
      expect(active.finishes).toHaveLength(index + 1)
      expect(active.bursts).toHaveLength(index + 1)
      expect(Math.abs(active.bursts[index] - active.finishes[index])).toBeLessThanOrEqual(50)

      if (index === 0) {
        await page.clock.runFor(3_000)
        await expect(confetti(page)).toHaveCount(0)
        await expect(success(page)).toBeVisible()
      }
      await back(page).click()
      await expect(start(page)).toBeEnabled()
      await expect(confetti(page)).toHaveCount(0)
      const complete = await trace(page)
      await page.clock.runFor(1_000)
      expect(await trace(page)).toEqual(complete)
    }
  })

  test("pause, saut et arrêt confirmé ne célèbrent pas", async ({ page }) => {
    await prepare(page)
    await start(page).click()
    await page.clock.runFor(5_100)
    await pause(page).click()
    await page.getByRole("button", { name: "Passer à l’effort suivant" }).click()
    await page.clock.runFor(5_000)
    await expect(phase(page)).toHaveAttribute("data-timer-status", "paused")
    await expect(confetti(page)).toHaveCount(0)
    await resume(page).click()
    await stop(page).click()
    await page.getByRole("button", { name: "Confirmer l’arrêt" }).click()
    await page.clock.runFor(5_000)
    await expect(start(page)).toBeEnabled()
    await expect(success(page)).toHaveCount(0)
    expect(await trace(page)).toEqual({ finishes: [], bursts: [], frames: 0 })
  })

  test("une fin périmée après suspension affiche la réussite sans rejouer la célébration", async ({ page }) => {
    await prepare(page)
    await start(page).click()
    await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
    await page.clock.runFor(9_000)
    await page.evaluate(() => Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" }))
    await page.clock.fastForward(10_000)
    await expect(success(page)).toBeVisible()
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" })
      document.dispatchEvent(new window.Event("visibilitychange"))
    })
    await page.clock.runFor(500)
    await expect(confetti(page)).toHaveCount(0)
    expect(await trace(page)).toEqual({ finishes: [], bursts: [], frames: 0 })
  })
})

test("M07-TER avec mouvement réduit, écran de réussite et audio seuls", async ({ page }) => {
  await prepare(page)
  await start(page).click()
  await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
  await page.clock.runFor(10_200)
  await expect(success(page)).toBeVisible()
  await expect(confetti(page)).toHaveCount(0)
  expect((await trace(page)).finishes).toHaveLength(1)
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.clock.runFor(500)
  expect(await trace(page)).toMatchObject({ bursts: [], frames: 0 })
})
