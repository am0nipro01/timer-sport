/* global document, process, window */
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { chromium } from "playwright"
import { expect } from "@playwright/test"
import { clock, configure, duration, freeze, pause, setup, start, stop, total } from "../e2e/helpers.mjs"

const [origin, output] = process.argv.slice(2)
assert.ok(origin && output)
const widths = [320, 360, 390, 430, 768, 1440]
const button = (page, name) => page.getByRole("button", { name, exact: true })
const wave = page => page.locator(".workout-background")
const finish = page => page.getByRole("heading", { name: "Séance terminée" })
const next = page => button(page, "Passer à l’effort suivant")

await mkdir(output, { recursive: true })
const browser = await chromium.launch()
const measurements = {}
try {
  for (const width of widths) {
    const height = width < 768 ? 844 : 900
    const context = await browser.newContext({ baseURL: origin, viewport: { width, height }, colorScheme: "light", deviceScaleFactor: 1 })
    const page = await context.newPage()
    await freeze(page)
    await setup(page)
    await configure(page, { series: 8, work: [0, 0, 20], rest: [0, 0, 10] })
    await expect(total(page)).toHaveText("03:55")
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.mouse.move(0, 0)
    await page.clock.runFor(250)

    async function capture(name) {
      const file = `${width}-${name}`
      await page.mouse.move(0, 0)
      await page.screenshot({ path: join(output, file + ".png"), animations: "disabled" })
      measurements[file] = await page.evaluate(() => {
        const svg = document.querySelector(".workout-background")
        const round = number => Math.round(number * 100) / 100
        const controls = [...document.querySelectorAll(".workout-clock, .workout-side-button, .workout-main-button, .start-button, .bottom-nav button")]
          .map(element => {
            const r = element.getBoundingClientRect()
            return { text: element.getAttribute("aria-label") ?? element.textContent, box: [r.x, r.y, r.width, r.height].map(round) }
          })
        return { width: window.innerWidth, height: window.innerHeight, horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
          controls, wave: svg ? { svg: svg.getAttribute("style"), fill: svg.querySelector("rect").getAttribute("fill"),
            paths: [...svg.querySelectorAll("path")].map(path => path.getAttribute("d")) } : null }
      })
    }

    await capture("configuration-claire")
    await page.emulateMedia({ colorScheme: "dark" })
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    await capture("configuration-sombre")
    await page.emulateMedia({ colorScheme: "light" })
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light")

    await button(page, "Sauvegarder le programme").click()
    await page.getByLabel("Nom du programme").fill("Circuit de qualification")
    await button(page, "Enregistrer").click()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await button(page, "Programmes").click()
    await expect(page.getByText("Circuit de qualification")).toBeVisible()
    await page.clock.runFor(300)
    await capture("programmes")
    await button(page, "Paramètres").click()
    await expect(page.getByText("Hors ligne prêt", { exact: true })).toBeVisible()
    await page.clock.runFor(300)
    await capture("parametres")
    await button(page, "Minuteur").click()
    await duration(page, "Effort").click()
    await expect(page.getByRole("dialog").getByRole("heading")).toBeFocused()
    await page.clock.runFor(300)
    await capture("duration-picker")
    await button(page, "Annuler").click()
    await page.clock.runFor(150)
    await expect(duration(page, "Effort")).toBeFocused()

    await start(page).click()
    await expect(wave(page)).toHaveAttribute("data-series-level", "0")
    await page.clock.runFor(800)
    await capture("preparation")
    await page.clock.runFor(25_200)
    await expect(page.locator(".workout-stage")).toHaveAttribute("data-phase", "rest")
    await capture("repos")
    for (let series = 2; series <= 5; series++) {
      await next(page).click()
      await expect(wave(page)).toHaveAttribute("data-series-level", String(series / 8))
      await page.clock.runFor(series === 5 ? 13_050 : 1850)
    }
    await expect(clock(page)).toHaveText("00:07")
    await capture("effort-5-sur-8")
    await pause(page).click()
    await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
    await page.clock.runFor(350)
    await capture("pause")
    await button(page, "Reprendre").click()
    for (let series = 6; series <= 8; series++) {
      await next(page).click()
      await expect(wave(page)).toHaveAttribute("data-series-level", String(series / 8))
      await page.clock.runFor(1850)
    }
    await expect(wave(page).locator("path").last()).toHaveAttribute("d", /^M0 0H[\d.]+V[\d.]+H0Z$/)
    await capture("derniere-serie")
    await page.clock.runFor(20_000)
    await expect(finish(page)).toBeVisible()
    await page.clock.runFor(350)
    await capture("fin")

    if (width === 320) {
      await button(page, "Retour à la configuration").click()
      await configure(page, { series: 1, work: [1, 23, 45] })
      await start(page).click()
      await button(page, "Passer au premier effort").click()
      await expect(clock(page)).toHaveText("01:23:45")
      await expect(page.locator(".phase-label")).toHaveAccessibleName("Effort Série 1 sur 1")
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1")
      await page.clock.runFor(400)
      await capture("chronometre-long")
      await page.addStyleTag({ content: "html { font-size: 200% }" })
      await capture("texte-200-pourcent")
      await stop(page).click()
      await expect(page.getByRole("alertdialog")).toBeVisible()
    }
    await context.close()
  }
  await writeFile(join(output, "geometry.json"), JSON.stringify({ browser: browser.version(), widths, measurements }, null, 2) + "\n")
} finally {
  await browser.close()
}
