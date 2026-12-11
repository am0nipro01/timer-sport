import { expect, test } from "@playwright/test"
import { capture, clock, configure, freeze, pause, setup, start, stop, total } from "./helpers.mjs"

const navigation = page => page.getByRole("navigation")
const tab = (page, name) => navigation(page).getByRole("button", { name, exact: true })

test("les drapeaux et traductions FR EN ES fonctionnent hors ligne et les préférences reviennent", async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: "dark" })
  await setup(page)
  await expect(page.locator("html")).toHaveAttribute("lang", "fr")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await capture(page, "web-configuration-sombre")
  await tab(page, "Paramètres").click()
  await page.getByRole("button", { name: /^Apparence/ }).click()
  await page.getByRole("menuitemradio", { name: "Clair" }).click()
  await page.getByRole("button", { name: /^Langue/ }).click()
  await expect(page.getByRole("menuitemradio")).toHaveCount(3)
  await expect(page.getByRole("menuitemradio", { name: "Français" })).toHaveAttribute("aria-checked", "true")
  await capture(page, "web-langues")
  await context.setOffline(true)
  await page.getByRole("menuitemradio", { name: "English" }).click()
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  await tab(page, "Timer").click()
  await expect(page.getByRole("heading", { name: "Setup" })).toBeVisible()
  await page.getByRole("button", { name: "Set duration · Work" }).click()
  await expect(page.getByRole("spinbutton", { name: "Work, Hours" })).toBeVisible()
  await page.getByRole("button", { name: "Cancel" }).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await capture(page, "web-configuration-en")
  await tab(page, "Settings").click()
  await page.getByRole("button", { name: /^Language/ }).click()
  await page.getByRole("menuitemradio", { name: "Español" }).click()
  await tab(page, "Temporizador").click()
  await expect(page.getByRole("heading", { name: "Configuración" })).toBeVisible()
  await page.getByRole("button", { name: "Ajustar duración · Descanso" }).click()
  await expect(page.getByRole("spinbutton", { name: "Descanso, Segundos" })).toBeVisible()
  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await capture(page, "web-configuration-es")
  await context.setOffline(false)
  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
  await tab(page, "Programas").click()
  await expect(page.getByText("Aún no hay programas")).toBeVisible()
  await tab(page, "Temporizador").click()
  await page.getByRole("button", { name: "Empezar" }).click()
  await expect(page.getByRole("heading", { name: "Preparación" })).toBeVisible()
  await page.getByRole("button", { name: "Detener", exact: true }).click()
  await expect(page.getByRole("alertdialog", { name: "¿Detener el entrenamiento?" })).toBeVisible()
})

test("les trois destinations, le retour et les préférences regroupées", async ({ page }) => {
  await freeze(page)
  await setup(page)
  await expect(navigation(page).getByRole("button")).toHaveText(["Minuteur", "Programmes", "Paramètres"])
  await expect(tab(page, "Minuteur")).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("button", { name: /langue|apparence|notifications/i })).toHaveCount(0)
  await expect(page.getByRole("spinbutton")).toHaveCount(0)
  await tab(page, "Programmes").click()
  await expect(page.getByRole("heading", { name: "Programmes" })).toBeFocused()
  await expect(page.getByRole("button", { name: /langue|apparence|notifications/i })).toHaveCount(0)
  await tab(page, "Paramètres").click()
  await expect(tab(page, "Paramètres")).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("heading", { name: "Paramètres" })).toBeFocused()
  await expect(page.getByRole("button", { name: /préparation|volume|notifications/i })).toHaveCount(0)
  await capture(page, "web-parametres")
  await page.goBack()
  await expect(tab(page, "Programmes")).toHaveAttribute("aria-current", "page")
  await tab(page, "Minuteur").click()
  await start(page).click()
  await expect(navigation(page)).toHaveCount(0)
  await expect(page.getByRole("button", { name: /langue|apparence|volume/i })).toHaveCount(0)
  await expect(page.getByRole("heading", { name: "Entraînement" })).toBeFocused()
})

for (const width of [320, 360, 390, 430, 768, 1440]) {
  test("mise en page et cibles tactiles à " + width + " px", async ({ page }) => {
    await page.setViewportSize({ width, height: width > 430 ? 900 : 844 })
    await freeze(page)
    await setup(page)
    await checkLayout(page)
    if (width === 1440) await capture(page, "web-configuration-bureau")
    await page.getByRole("button", { name: "Programmes" }).click()
    await expect(page.getByText("Aucun programme")).toBeVisible()
    await checkLayout(page)
    await tab(page, "Paramètres").click()
    await checkLayout(page)
    await tab(page, "Minuteur").click()
    await page.getByRole("button", { name: "Régler la durée · Effort" }).click()
    await checkLayout(page)
    await page.keyboard.press("Escape")
    await configure(page, { series: 1, work: [23, 59, 55], rest: [0, 0, 0] })
    await expect(total(page)).toHaveText("24:00:00")
    await start(page).click()
    await page.getByRole("button", { name: "Passer au premier effort" }).click()
    await expect(clock(page)).toHaveText("23:59:55")
    await page.clock.runFor(64)
    await expect.poll(() => page.locator(".workout-background rect").evaluate(rect => (
      Math.abs(rect.getBoundingClientRect().top - rect.ownerSVGElement.getBoundingClientRect().top)
    ))).toBeLessThan(1)
    await checkLayout(page)
    if (width === 320) await capture(page, "web-entrainement-320")
    await pause(page).click()
    await stop(page).click()
    await expect(page.getByRole("alertdialog")).toBeVisible()
    await checkLayout(page)
  })
}

test("contrastes des textes et commandes dans les deux thèmes", async ({ page }) => {
  await setup(page)
  for (const theme of ["light", "dark"]) {
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme)
    const ratios = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      const luminance = token => {
        const color = style.getPropertyValue("--" + token).trim().slice(1)
        const fullColor = color.length === 3 ? color.replace(/./g, digit => digit + digit) : color
        const channels = fullColor.match(/../g).map(hex => parseInt(hex, 16) / 255)
        return channels.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
          .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0)
      }
      return [
        ["ink", "paper"], ["ink", "entry"], ["secondary", "surface"], ["secondary", "paper"], ["on-action", "action"],
        ["work-ink", "surface"], ["rest-ink", "surface"], ["error-ink", "error-surface"],
      ].map(([first, second]) => {
        const values = [luminance(first), luminance(second)].sort((a, b) => b - a)
        return (values[0] + .05) / (values[1] + .05)
      })
    })
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5)
    await page.getByRole("button", { name: "Programmes" }).click()
    await expect(page.getByText("Aucun programme")).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme)
    await checkLayout(page)
    if (theme === "dark") await capture(page, "web-programmes-sombre")
    if (theme === "light") {
      await tab(page, "Paramètres").click()
      await page.getByRole("button", { name: /^Apparence/ }).click()
      await page.getByRole("menuitemradio", { name: "Sombre" }).click()
      await tab(page, "Minuteur").click()
    } else {
      await tab(page, "Minuteur").click()
      await start(page).click()
      await expect(clock(page)).toBeVisible()
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
      await checkLayout(page)
      await capture(page, "web-entrainement-sombre")
    }
  }
})

async function checkLayout(page) {
  const violations = await page.evaluate(async () => {
    await document.fonts.ready
    const issues = []
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width) issues.push("page overflow")
    for (const control of document.querySelectorAll("button, input")) {
      const box = control.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      if (box.left < 0 || box.right > width) issues.push("control overflow: " + control.textContent)
      if (box.width < 43.9 || box.height < 43.9) issues.push("short touch target: " + control.textContent)
    }
    const timer = document.querySelector(".workout-clock")
    if (timer) {
      const range = document.createRange()
      range.selectNodeContents(timer)
      const bounds = range.getBoundingClientRect()
      const stage = timer.closest("section").getBoundingClientRect()
      if (bounds.left < stage.left - .5 || bounds.right > stage.right + .5) {
        issues.push("clock clipped: " + JSON.stringify({ text: timer.textContent, bounds, stage }))
      }
    }
    return issues
  })
  expect(violations).toEqual([])
}
