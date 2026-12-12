import { createHash } from "node:crypto"
import { cp, mkdir, readFile, unlink, writeFile } from "node:fs/promises"
import { createServer } from "node:http"
import { extname, join } from "node:path"
import { URL } from "node:url"
import { expect, test } from "@playwright/test"
import { buildPrecache } from "../scripts/pwa-build.ts"
import { clock, configure, freeze, pause, phase, resume, start, total } from "./helpers.mjs"

const types = {
  ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".png": "image/png",
  ".svg": "image/svg+xml", ".wav": "audio/wav", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2",
}

async function makeVariant(directory, label) {
  await mkdir(directory, { recursive: true })
  await cp("dist", directory, { recursive: true })
  const index = join(directory, "index.html")
  let html = (await readFile(index, "utf8")).replace(/\s*<meta name="jhl-release"[^>]+>/, "")
  if (label === "B") {
    const entry = html.match(/src="\/(assets\/index-[\w-]+\.js)"/)[1]
    const script = await readFile(join(directory, entry), "utf8") + "\n/* B */\n"
    const suffix = createHash("sha256").update(script).digest("hex").slice(0, 8)
    const replacement = "assets/index-" + suffix + ".js"
    await writeFile(join(directory, replacement), script)
    html = html.replace(entry, replacement)
    await unlink(join(directory, entry))
  }
  await writeFile(index, html.replace("</head>", `<meta name="test-release" content="${label}"></head>`))
  await buildPrecache(directory, await readFile("src/pwa/service-worker.js", "utf8"))
}

async function origin(releaseA, releaseB) {
  const state = { release: "A", partial: false, failures: 0 }
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1")
    const path = url.pathname === "/" ? "index.html" : url.pathname.slice(1)
    if (!/^(index\.html|sw\.js|manifest\.webmanifest|(assets|fonts|identity|sounds)\/[\w.-]+)$/.test(path)) {
      response.writeHead(404).end()
      return
    }
    const root = state.release === "A" ? releaseA : releaseB
    if (state.partial && path === "sounds/finished.wav") {
      // Model a mixed deployment where a static server responds successfully with the wrong body.
      state.failures++
      response.writeHead(200, { "Content-Type": "audio/wav" }).end("stale file")
      return
    }
    try {
      const body = await readFile(join(root, path))
      response.writeHead(200, { "Content-Type": types[extname(path)], "Cache-Control": "no-store" }).end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve))
  return { state, url: "http://127.0.0.1:" + server.address().port, close: () => new Promise(resolve => server.close(resolve)) }
}

const proof = page => page.evaluate(async () => ({
  controlled: Boolean(window.navigator.serviceWorker.controller),
  label: document.querySelector('meta[name="test-release"]')?.content ?? null,
  version: document.querySelector('meta[name="jhl-release"]').content,
  caches: (await window.caches.keys()).filter(name => name.startsWith("jhl-precache-")).sort(),
  updateState: window.jhlUpdate?.state,
}))

async function discoverUpdate(page) {
  await page.evaluate(async () => {
    const registration = await window.navigator.serviceWorker.getRegistration()
    window.jhlUpdate = undefined
    registration.addEventListener("updatefound", () => { window.jhlUpdate = registration.installing }, { once: true })
    await registration.update()
  })
}

test("installation incomplète, mise à jour A/B multi-onglet, fin et rollback A", async ({ page, context }, info) => {
  const previous = process.env.JHL_TEST_PREVIOUS_BUILD
  const buildA = previous ?? info.outputPath("a")
  const buildB = previous ? "dist" : info.outputPath("b")
  if (!previous) {
    await makeVariant(buildA, "A")
    await makeVariant(buildB, "B")
  }
  const labelA = previous ? null : "A"
  const labelB = previous ? null : "B"
  const release = async directory => (await readFile(join(directory, "index.html"), "utf8"))
    .match(/<meta name="jhl-release" content="([a-f0-9]{64})"/)[1]
  const [versionA, versionB] = await Promise.all([release(buildA), release(buildB)])
  expect(versionA).not.toBe(versionB)
  const site = await origin(buildA, buildB)
  const setting = page => page.getByRole("button", { name: "Paramètres", exact: true })
  const useTimer = page => page.getByRole("button", { name: "Minuteur", exact: true }).click()
  const waitForCache = async page => {
    await setting(page).click()
    await expect(page.getByText("Hors ligne prêt", { exact: true })).toBeVisible()
    await useTimer(page)
  }

  try {
    await freeze(page)
    await page.goto(site.url)
    await waitForCache(page)
    await configure(page, { series: 2, work: [0, 0, 4], rest: [0, 0, 3] })
    await page.getByRole("button", { name: "Sauvegarder le programme" }).click()
    await page.getByLabel("Nom du programme").fill("Programme A/B")
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await setting(page).click()
    await page.getByRole("button", { name: "Apparence Clair" }).click()
    await page.getByRole("menuitemradio", { name: "Sombre" }).click()
    await useTimer(page)

    const old = await proof(page)
    expect(old).toMatchObject({ label: labelA, version: versionA, controlled: true, caches: ["jhl-precache-" + versionA] })
    const other = await context.newPage()
    await other.goto(site.url)
    await expect(total(other)).toHaveText("00:16")
    await start(page).click()
    await expect(clock(page)).toHaveText("00:05")
    await page.clock.runFor(2000)
    await expect(clock(page)).toHaveText("00:03")

    site.state.release = "B"
    site.state.partial = true
    await discoverUpdate(other)
    await expect.poll(async () => (await proof(other)).updateState).toBe("redundant")
    expect(site.state.failures).toBeGreaterThan(0)
    expect((await proof(page)).caches).toEqual(old.caches)
    expect(await proof(other)).toMatchObject({ label: labelA, version: versionA })
    expect((await other.reload()).fromServiceWorker()).toBe(true)
    await expect(total(other)).toHaveText("00:16")
    await expect(clock(page)).toHaveText("00:03")

    site.state.partial = false
    await discoverUpdate(other)
    await expect.poll(async () => (await proof(other)).updateState).toBe("installed")
    await setting(other).click()
    await expect(other.getByText(/Mise à jour prête/)).toBeVisible()
    await expect(page.getByText(/Mise à jour prête/)).toHaveCount(0)
    await page.clock.runFor(3000)
    await expect(phase(page)).toHaveAttribute("data-phase", "work")
    await pause(page).click()
    await expect(phase(page)).toHaveAttribute("data-timer-status", "paused")
    await expect(clock(page)).toHaveText("00:04")
    await page.clock.runFor(60_000)
    await other.close()
    await expect(clock(page)).toHaveText("00:04")
    const pending = await proof(page)
    expect(pending).toMatchObject({ label: labelA, version: versionA })
    expect(pending.caches).toHaveLength(2)
    expect(pending.caches).toContain(old.caches[0])
    await context.setOffline(true)
    await resume(page).click()
    await expect(phase(page)).toHaveAttribute("data-timer-status", "work")
    await page.clock.runFor(11_000)
    await expect(page.getByRole("heading", { name: "Séance terminée" })).toBeVisible()
    await page.close()

    const revised = await context.newPage()
    await revised.goto(site.url)
    await waitForCache(revised)
    const latest = await proof(revised)
    expect(latest).toMatchObject({ label: labelB, version: versionB, controlled: true, caches: ["jhl-precache-" + versionB] })
    expect(latest.version).not.toBe(old.version)
    await expect(total(revised)).toHaveText("00:16")
    await expect(revised.locator("html")).toHaveAttribute("data-theme", "dark")
    await revised.getByRole("button", { name: "Programmes", exact: true }).click()
    await expect(revised.getByText("Programme A/B")).toBeVisible()

    await context.setOffline(false)
    site.state.release = "A"
    await discoverUpdate(revised)
    await expect.poll(async () => (await proof(revised)).updateState).toBe("installed")
    await revised.close()
    await site.close()
    const restored = await context.newPage()
    expect((await restored.goto(site.url)).fromServiceWorker()).toBe(true)
    await waitForCache(restored)
    expect(await proof(restored)).toMatchObject({ label: labelA, version: versionA, caches: old.caches })
    await expect(restored.locator("html")).toHaveAttribute("data-theme", "dark")
    await restored.getByRole("button", { name: "Programmes", exact: true }).click()
    await expect(restored.getByText("Programme A/B")).toBeVisible()
    await useTimer(restored)
    await start(restored).click()
    await expect(phase(restored)).toHaveAttribute("data-phase", "preparation")
    const directory = process.env.JHL_PWA_PROOFS
    if (directory) {
      await mkdir(directory, { recursive: true })
      await writeFile(join(directory, "update.json"), JSON.stringify({
        realBuilds: Boolean(previous), variantA: old.version, variantB: latest.version, incompleteRejected: true,
        activeAndPausedSessionPreserved: true, oldCacheRetainedWhileWaiting: true,
        cleanupAfterClosingTabs: true, variantBOpenedOffline: true, indexedDBPreserved: true,
        rollbackAWithOriginStopped: true, workoutStartedWithOriginStopped: true,
      }, null, 2) + "\n")
    }
  } finally {
    await site.close()
  }
})
