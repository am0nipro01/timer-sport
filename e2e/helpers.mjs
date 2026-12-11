import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { expect } from "@playwright/test"

export const start = page => page.getByRole("button", { name: "Démarrer", exact: true })
export const phase = page => page.locator(".workout-stage[data-phase]")
export const clock = page => page.getByRole("timer")
export const total = page => page.getByTestId("planned-total")
export const segment = (page, group, unit) => page.getByRole("spinbutton", { name: group + ", " + unit, exact: true })
export const duration = (page, group) => page.getByRole("button", { name: "Régler la durée · " + group, exact: true })
export const applyDuration = page => page.getByRole("button", { name: "Valider", exact: true })
export const pause = page => page.getByRole("button", { name: "Pause", exact: true })
export const resume = page => page.getByRole("button", { name: "Reprendre", exact: true })
export const stop = page => page.getByRole("button", { name: "Arrêter", exact: true })

export async function setup(page) {
  await page.goto("/")
  await expect(start(page)).toBeEnabled()
}

export async function configure(page, { series, work, rest }) {
  if (series !== undefined) await page.getByLabel("Séries", { exact: true }).fill(String(series))
  for (const [label, duration] of [["Effort", work], ["Repos", rest]]) {
    if (!duration) continue
    await editDuration(page, label, duration)
    await applyDuration(page).click()
  }
}

export async function editDuration(page, label, value) {
  await duration(page, label).click()
  for (const [index, unit] of ["Heures", "Minutes", "Secondes"].entries()) {
    await segment(page, label, unit).fill(String(value[index]).padStart(2, "0"))
  }
}

export async function freeze(page) {
  const time = new Date("2026-12-11T12:00:00Z")
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 10_000))
}

export async function capture(page, name) {
  const directory = process.env.JHL_SCREENSHOTS
  if (!directory) return
  await mkdir(directory, { recursive: true })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.screenshot({ path: join(directory, name + ".png"), fullPage: true, animations: "disabled" })
}
