import { expect, test } from "@playwright/test"
import { clock, pause, phase, resume, setup, start } from "./helpers.mjs"

test.use({ serviceWorkers: "block" })

test("une erreur IndexedDB laisse démarrer le minuteur", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() { throw new DOMException("Test", "SecurityError") },
    })
  })
  await setup(page)
  await expect(page.getByText("Le stockage local est indisponible.", { exact: false })).toBeVisible()
  await start(page).click()
  await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
})

test("déverrouillage audio refusé, délai borné sur reprise et nouvelle tentative", async ({ page }) => {
  await page.addInitScript(() => {
    window.jhlAudioMode = "deny"
    window.jhlClosedContexts = 0
    const RealAudioContext = window.AudioContext
    window.AudioContext = class extends RealAudioContext {
      mode = window.jhlAudioMode
      get state() { return this.mode === "works" || super.state === "closed" ? super.state : "suspended" }
      resume() {
        if (this.mode === "deny") return Promise.reject(new Error("Test denial"))
        if (this.mode === "hang") return new Promise(resolve => { window.completeOldUnlock = resolve })
        return super.resume()
      }
      close() {
        window.jhlClosedContexts++
        return super.close()
      }
    }
  })
  await setup(page)
  await start(page).click()
  await expect(page.getByText("Le son n’a pas pu être activé.", { exact: false })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.jhlClosedContexts)).toBe(1)
  await expect(phase(page)).toHaveCount(0)

  await page.evaluate(() => { window.jhlAudioMode = "works" })
  const retry = page.getByRole("button", { name: "Réessayer" })
  await retry.click()
  await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
  await pause(page).click()
  const held = await clock(page).textContent()
  await expect(phase(page)).toHaveAttribute("data-timer-status", "paused")
  await page.evaluate(() => { window.jhlAudioMode = "hang" })
  await resume(page).click()
  await expect(page.getByText("Activation du son…")).toBeVisible()
  await expect(page.getByText("L’activation du son a pris trop de temps.", { exact: false })).toBeVisible({ timeout: 5000 })
  await expect(phase(page)).toHaveAttribute("data-timer-status", "paused")
  await expect(clock(page)).toHaveText(held)
  await expect.poll(() => page.evaluate(() => window.jhlClosedContexts)).toBe(3)
  await page.evaluate(() => { window.completeOldUnlock(); window.jhlAudioMode = "works" })
  await expect(phase(page)).toHaveAttribute("data-timer-status", "paused")
  await retry.click()
  await expect(phase(page)).toHaveAttribute("data-timer-status", "preparation")
})

test("l’annulation du chargement audio abandonne l’action et sa requête", async ({ page }) => {
  let withheldResponse
  await page.route("**/sounds/prep_countdown.wav", async route => {
    await new Promise(resolve => { withheldResponse = resolve })
    await route.continue().catch(() => undefined)
  })
  await setup(page)
  await start(page).click()
  await expect(page.getByText("Activation du son…")).toBeVisible()
  await expect.poll(() => withheldResponse !== undefined).toBe(true)
  await page.getByRole("button", { name: "Annuler" }).click()
  await expect(start(page)).toBeEnabled()
  withheldResponse()
  await page.unrouteAll({ behavior: "wait" })
  await expect(phase(page)).toHaveCount(0)
  await start(page).click()
  await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
})
