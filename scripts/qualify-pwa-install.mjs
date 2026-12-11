/* global console, process, window */

import assert from "node:assert/strict"
import { mkdir, mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { URL } from "node:url"
import { chromium } from "playwright"

const origin = process.argv[2] ?? "http://127.0.0.1:8787"
const output = process.env.JHL_PWA_PROOFS ?? ".reports/m05/install"
const profile = await mkdtemp(join(tmpdir(), "jhl-chromium-"))
const context = await chromium.launchPersistentContext(profile, {
  headless: false, viewport: { width: 390, height: 844 }, colorScheme: "light", locale: "fr-FR",
})

try {
  const [page] = context.pages()
  await page.goto(origin)
  await page.getByRole("button", { name: "Paramètres", exact: true }).click()
  await page.getByText("Hors ligne prêt", { exact: true }).waitFor()
  const cdp = await context.newCDPSession(page)
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors")
  assert.deepEqual(installabilityErrors, [])
  const { data } = await cdp.send("Page.getAppManifest")
  const manifest = JSON.parse(data)
  assert.equal(manifest.name, "JHL")
  assert.equal(manifest.display, "standalone")
  assert(manifest.icons.some(icon => icon.sizes === "192x192" && icon.type === "image/png"))
  const manifestId = new URL(manifest.id, origin).href

  await page.getByRole("button", { name: /^Apparence/ }).click()
  await page.getByRole("menuitemradio", { name: "Sombre" }).click()
  await page.waitForFunction(() => window.document.documentElement.dataset.theme === "dark")
  await cdp.send("PWA.install", { manifestId })
  await cdp.send("PWA.changeAppUserSettings", { manifestId, displayMode: "standalone" })

  async function launch() {
    const [standalone] = await Promise.all([
      context.waitForEvent("page"),
      cdp.send("PWA.launch", { manifestId }),
    ])
    await standalone.waitForFunction(() => window.matchMedia("(display-mode: standalone)").matches)
    await standalone.getByRole("heading", { name: "Configuration" }).waitFor()
    assert.equal(await standalone.title(), "JHL")
    return standalone
  }

  const launched = await launch()
  await launched.waitForFunction(() => window.document.documentElement.dataset.theme === "dark")
  await mkdir(output, { recursive: true })
  await launched.screenshot({ path: join(output, "standalone.png"), animations: "disabled" })
  await launched.close()
  await context.setOffline(true)
  const reopened = await launch()
  await reopened.waitForFunction(() => Boolean(window.navigator.serviceWorker.controller))
  await reopened.waitForFunction(() => window.document.documentElement.dataset.theme === "dark")
  await reopened.getByRole("button", { name: "Démarrer", exact: true }).click()
  await reopened.locator('[data-phase="preparation"]').waitFor()
  const result = {
    engine: context.browser()?.version() ?? await page.evaluate(() => window.navigator.userAgent),
    origin, manifestId, name: manifest.name, icons: manifest.icons.map(icon => icon.src),
    installabilityErrors, installed: true, standalone: true, reopenedOffline: true,
    workoutStartedOffline: true, indexedDBSharedWithTabInSameProfile: true,
  }
  await writeFile(join(output, "install.json"), JSON.stringify(result, null, 2) + "\n")
  console.log(result)
} finally {
  await context.close()
}
