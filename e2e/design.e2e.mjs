import { expect, test } from "@playwright/test"
import { applyDuration, capture, clock, configure, duration, freeze, pause, phase, resume, segment, setup, start, total } from "./helpers.mjs"

const wave = page => page.locator(".workout-background")
const trace = page => wave(page).locator("path").last()
const skip = page => page.getByRole("button", { name: "Passer à l’effort suivant" })

test.describe("vague en mouvement", () => {
  test.use({ reducedMotion: "no-preference" })

  test("couleurs, niveaux de série, pause et retour depuis une page masquée", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 768 })
    await freeze(page)
    await setup(page)
    await configure(page, { series: 8, work: [0, 0, 20], rest: [0, 0, 10] })
    await expect(total(page)).toHaveText("03:55")
    await capture(page, "web-configuration-comparaison")
    await start(page).click()
    await checkWave(page, "0", "36, 89, 156", "76, 152, 237")
    await page.clock.runFor(5_650)
    await checkWave(page, "0.125", "76, 149, 63", "99, 192, 80")
    await capture(page, "vague-125")
    const first = await trace(page).getAttribute("d")
    await page.clock.runFor(500)
    await expect(trace(page)).not.toHaveAttribute("d", first)
    await pause(page).click()
    await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
    await page.clock.runFor(5)
    const held = await trace(page).getAttribute("d")
    await page.clock.runFor(800)
    await expect(trace(page)).toHaveAttribute("d", held)
    await resume(page).click()
    await page.clock.runFor(500)
    await expect(trace(page)).not.toHaveAttribute("d", held)

    await visibility(page, "hidden")
    await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
    await page.clock.runFor(5)
    const hidden = await trace(page).getAttribute("d")
    await page.clock.runFor(500)
    await expect(trace(page)).toHaveAttribute("d", hidden)
    await visibility(page, "visible")
    await expect(wave(page)).toHaveAttribute("data-wave-motion", "running")
    await page.clock.runFor(18_500)
    await expect(phase(page)).toHaveAttribute("data-phase", "rest")
    await checkWave(page, "0.125", "166, 76, 28", "243, 152, 64")
    await page.clock.runFor(10_000)
    await checkWave(page, "0.25", "76, 149, 63", "99, 192, 80")
    await capture(page, "vague-250")

    for (const [level, file] of [["0.375"], ["0.5", "vague-500"], ["0.625", "vague-625"],
      ["0.75"], ["0.875", "vague-875"], ["1", "vague-1000"]]) {
      await skip(page).click()
      await page.clock.runFor(level === "0.625" ? 13_050 : 1_850)
      await checkWave(page, level, "76, 149, 63", "99, 192, 80")
      if (level === "0.625") {
        await expect(clock(page)).toHaveText("00:07")
        for (const text of [clock(page), page.locator(".phase-label"), page.locator(".workout-total dd")]) {
          await expect(text).toHaveCSS("-webkit-text-stroke-width", "0px")
          await expect(text).toHaveCSS("text-shadow", "none")
        }
        await expect(page.locator(".workout-total dd")).toHaveText("01:37")
        await expect(page.locator(".phase-index")).toHaveText("5/8")
      }
      if (file) await capture(page, file)
    }
    await expect(page.getByRole("heading", { name: "Séance terminée" })).toHaveCount(0)
    await expect(skip(page)).toBeDisabled()
    await page.clock.runFor(20_000)
    await expect(page.getByRole("heading", { name: "Séance terminée" })).toBeVisible()
    await expect(page.getByRole("navigation")).toHaveCount(0)
  })

  test("la vague libère la boucle d’animation à 100 %", async ({ page }) => {
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window)
      window.waveFrameRequests = 0
      window.requestAnimationFrame = callback => {
        window.waveFrameRequests++
        return request(callback)
      }
    })
    await setup(page)
    await configure(page, { series: 2 })
    await start(page).click()
    await page.getByRole("button", { name: "Passer au premier effort" }).click()
    await expect(wave(page)).toHaveAttribute("data-series-level", "0.5")
    await skip(page).click()
    await expect(wave(page)).toHaveAttribute("data-series-level", "1")
    await expect(trace(page)).toHaveAttribute("d", /^M0 0H[\d.]+V[\d.]+H0Z$/)
    const requests = await page.evaluate(async () => {
      // Allow the last scheduled frame to flush before measuring an otherwise idle interval.
      await new Promise(resolve => window.setTimeout(resolve, 100))
      const before = window.waveFrameRequests
      await new Promise(resolve => window.setTimeout(resolve, 300))
      return window.waveFrameRequests - before
    })
    expect(requests).toBeLessThanOrEqual(2)
    await expect(phase(page)).toHaveAttribute("data-timer-status", "work")
    await expect(skip(page)).toBeDisabled()
  })
})

test("le mouvement réduit garde la progression et les couleurs avec une ligne stable", async ({ page }) => {
  await freeze(page)
  await setup(page)
  await start(page).click()
  await page.getByRole("button", { name: "Passer au premier effort" }).click()
  await page.clock.runFor(100)
  await checkWave(page, "0.125", "76, 149, 63", "99, 192, 80")
  await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
  const straight = await trace(page).getAttribute("d")
  expect(straight).toMatch(/^M0 [0-9.]+H[0-9.]+V[0-9.]+H0Z$/)
  await page.clock.runFor(1000)
  await expect(trace(page)).toHaveAttribute("d", straight)
  await skip(page).click()
  await page.clock.runFor(50)
  await expect(wave(page)).toHaveAttribute("data-series-level", "0.25")
  await expect(trace(page)).not.toHaveAttribute("d", straight)
})

test.describe("sélecteur tactile", () => {
  test.use({ hasTouch: true, isMobile: true })

  test("glissement horizontal, défilement vertical, saisie clavier et focus", async ({ page, context }) => {
    await setup(page)
    const trigger = duration(page, "Effort")
    await trigger.tap()
    const dialog = page.getByRole("dialog")
    const seconds = segment(page, "Effort", "Secondes")
    await expect(dialog.getByRole("heading")).toBeFocused()
    await expect(dialog.getByRole("spinbutton")).toHaveCount(3)
    await expect(seconds).toHaveAttribute("inputmode", "numeric")
    await capture(page, "web-selecteur-duree")
    const client = await context.newCDPSession(page)
    await drag(client, seconds, 32, 0)
    await expect(seconds).toHaveValue("05")
    await drag(client, seconds, 3, 74)
    await expect(seconds).toHaveValue("05")
    await seconds.press("Shift+ArrowUp")
    await expect(seconds).toHaveValue("15")
    await seconds.press("ArrowLeft")
    await expect(segment(page, "Effort", "Minutes")).toBeFocused()
    await segment(page, "Effort", "Minutes").press("0")
    await segment(page, "Effort", "Minutes").press("2")
    await expect(seconds).toBeFocused()
    await applyDuration(page).click()
    await expect(trigger).toBeFocused()
    await expect(trigger).toHaveText("02:15")
    await expect(total(page)).toHaveText("25:05")
  })
})

async function checkWave(page, level, top, bottom) {
  await expect(wave(page)).toHaveAttribute("data-series-level", level)
  await expect(wave(page)).toHaveCSS("background-color", "rgb(" + top + ")")
  await expect(trace(page)).toHaveCSS("fill", "rgb(" + bottom + ")")
  await expect(wave(page).locator("path").first()).toHaveAttribute("opacity", "0.45")
  await expect(trace(page)).toHaveAttribute("opacity", "0.88")
}

async function visibility(page, state) {
  await page.evaluate(value => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value })
    document.dispatchEvent(new window.Event("visibilitychange"))
  }, state)
}

async function drag(client, locator, dx, dy) {
  const box = await locator.boundingBox()
  expect(box).toBeTruthy()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] })
  for (const fraction of [0.25, 0.5, 0.75, 1]) {
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * fraction, y: y + dy * fraction }] })
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}
