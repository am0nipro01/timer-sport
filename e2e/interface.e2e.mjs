import { expect, test } from "@playwright/test"
import { capture, clock, configure, freeze, pause, setup, start, stop, total } from "./helpers.mjs"

test("les drapeaux et traductions FR EN ES fonctionnent hors ligne et les préférences reviennent", async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: "dark" })
  await setup(page)
  await expect(page.locator("html")).toHaveAttribute("lang", "fr")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await capture(page, "web-configuration-sombre")
  await page.getByRole("button", { name: "Activer le thème clair" }).click()
  await page.getByRole("button", { name: /^Langue/ }).click()
  await expect(page.getByRole("menuitemradio")).toHaveCount(3)
  await expect(page.getByRole("menuitemradio", { name: "Français" })).toHaveAttribute("aria-checked", "true")
  await capture(page, "web-langues")
  await context.setOffline(true)
  await page.getByRole("menuitemradio", { name: "English" }).click()
  await expect(page.getByRole("heading", { name: "Setup" })).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Work, Hours" })).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await capture(page, "web-configuration-en")
  await page.getByRole("button", { name: /^Language/ }).click()
  await page.getByRole("menuitemradio", { name: "Español" }).click()
  await expect(page.getByRole("heading", { name: "Configuración" })).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Descanso, Segundos" })).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await capture(page, "web-configuration-es")
  await context.setOffline(false)
  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
  await page.getByRole("button", { name: "Programas" }).click()
  await expect(page.getByText("Aún no hay programas")).toBeVisible()
  await page.getByRole("button", { name: "Configuración" }).click()
  await page.getByRole("button", { name: "Empezar" }).click()
  await expect(page.getByRole("heading", { name: "Preparación" })).toBeVisible()
  await page.getByRole("button", { name: "Detener", exact: true }).click()
  await expect(page.getByRole("alertdialog", { name: "¿Detener el entrenamiento?" })).toBeVisible()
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
    await page.getByRole("button", { name: "Configuration" }).click()
    await configure(page, { series: 1, work: [23, 59, 55], rest: [0, 0, 0] })
    await expect(total(page)).toHaveText("24:00:00")
    await start(page).click()
    await page.getByRole("button", { name: "Passer au premier effort" }).click()
    await expect(clock(page)).toHaveText("23:59:55")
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
        ["summary-ink", "summary-start"], ["prep-ink", "prep-tint"], ["work-ink", "work-tint"],
        ["rest-ink", "rest-tint"], ["error-ink", "error-surface"],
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
    await page.getByRole("button", { name: "Configuration" }).click()
    if (theme === "light") await page.getByRole("button", { name: "Activer le thème sombre" }).click()
    else {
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
