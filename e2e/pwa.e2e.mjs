import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { performance } from "node:perf_hooks"
import { URL } from "node:url"
import { expect, test } from "@playwright/test"
import { inspectPwaBuild } from "../scripts/check-pwa-build.mjs"
import { capture, clock, configure, freeze, pause, phase, resume, setup, start, stop, total } from "./helpers.mjs"

const parameters = page => page.getByRole("button", { name: "Paramètres", exact: true })
const programs = page => page.getByRole("button", { name: "Programmes", exact: true })

async function ready(page) {
  await parameters(page).click()
  await expect(page.getByText("Hors ligne prêt", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Minuteur", exact: true }).click()
}

test("précache intégral, départ et réouverture hors ligne, données et signaux", async ({ page, context, browser }) => {
  const localBuild = await inspectPwaBuild()
  const upstream = []
  const wavResponses = []
  const violations = []
  const submitted = []
  context.on("request", request => { if (request.serviceWorker()) upstream.push(request.url()) })
  page.on("response", response => {
    if (response.url().endsWith(".wav")) wavResponses.push([response.url(), response.fromServiceWorker()])
  })
  page.on("console", event => {
    const message = event.text()
    if (message === "jhl-pwa:source") submitted.push(message)
    if (message.startsWith("jhl-pwa:csp ")) violations.push(message)
  })
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", event => console.info("jhl-pwa:csp " + event.violatedDirective))
    const sourceStart = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      sourceStart.apply(this, args)
      console.info("jhl-pwa:source")
    }
  })
  await freeze(page)
  const openedAt = performance.now()
  await setup(page)
  const setupMs = performance.now() - openedAt
  await ready(page)
  const preparedMs = performance.now() - openedAt
  const cached = await page.evaluate(async () => {
    const name = "jhl-precache-" + document.querySelector('meta[name="jhl-release"]').content
    const cache = await window.caches.open(name)
    return (await cache.keys()).map(request => new window.URL(request.url).pathname).sort()
  })
  expect(cached).toEqual(localBuild.precache.urls)
  expect(wavResponses).toHaveLength(0)
  await capture(page, "pwa-configuration-clair")

  await context.setOffline(true)
  await configure(page, { series: 2, work: [0, 0, 4], rest: [0, 0, 3] })
  await expect(total(page)).toHaveText("00:16")
  const upstreamBefore = upstream.length
  await start(page).click()
  await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
  await expect(clock(page)).toHaveText("00:05")
  expect(wavResponses.map(([url]) => url.split("/").pop()).sort()).toEqual(cached.filter(path => path.endsWith(".wav")).map(path => path.split("/").pop()))
  expect(wavResponses.every(([, fromWorker]) => fromWorker)).toBe(true)
  await capture(page, "pwa-preparation")
  await page.clock.runFor(5000)
  await expect(phase(page)).toHaveAttribute("data-phase", "work")
  await page.clock.runFor(32)
  await capture(page, "pwa-effort")
  await page.clock.runFor(3968)
  await expect(phase(page)).toHaveAttribute("data-phase", "rest")
  await page.clock.runFor(32)
  await capture(page, "pwa-repos")
  await page.clock.runFor(6968)
  await expect(page.getByRole("heading", { name: "Séance terminée" })).toBeVisible()
  await expect.poll(() => submitted.length).toBe(15)
  const upstreamDuringWorkout = upstream.length - upstreamBefore
  expect(upstreamDuringWorkout).toBe(0)
  await capture(page, "pwa-fin")
  await page.getByRole("button", { name: "Retour à la configuration" }).click()

  await programs(page).click()
  await expect(page.getByRole("heading", { name: "Programmes" })).toBeVisible()
  await page.getByRole("button", { name: "Créer un programme" }).click()
  await page.getByLabel("Nom du programme").fill("Hors ligne M05")
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click()
  await expect(page.getByText("Hors ligne M05")).toBeVisible()
  await parameters(page).click()
  await page.getByRole("button", { name: "Langue · Français" }).click()
  await page.getByRole("menuitemradio", { name: "Español" }).click()
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible()
  await page.getByRole("button", { name: "Idioma · Español" }).click()
  await page.getByRole("menuitemradio", { name: "English" }).click()
  await page.getByRole("button", { name: "Appearance Light" }).click()
  await page.getByRole("menuitemradio", { name: "Dark" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await expect(page.getByText("Ready offline", { exact: true })).toBeVisible()
  await capture(page, "pwa-settings-dark")
  const reloadAt = performance.now()
  const reloaded = await page.reload()
  expect(reloaded.fromServiceWorker()).toBe(true)
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  const reloadMs = performance.now() - reloadAt
  await page.close()
  const reopenedAt = performance.now()
  const reopened = await context.newPage()
  const response = await reopened.goto("/")
  expect(response.fromServiceWorker()).toBe(true)
  await expect(reopened.getByRole("button", { name: "Start", exact: true })).toBeEnabled()
  const reopenMs = performance.now() - reopenedAt
  await expect(total(reopened)).toHaveText("00:16")
  await expect(reopened.locator("html")).toHaveAttribute("data-theme", "dark")
  await reopened.getByRole("button", { name: "Programs", exact: true }).click()
  await expect(reopened.getByText("Hors ligne M05")).toBeVisible()
  await capture(reopened, "pwa-programs-offline")
  expect(violations).toEqual([])
  const directory = process.env.JHL_PWA_PROOFS
  if (directory) {
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, "offline.json"), JSON.stringify({
      engine: browser.version(), origin: new URL(response.url()).origin, network: "Playwright offline",
      viewport: page.viewportSize(), cacheEntries: cached.length, setupMs: Math.round(setupMs),
      preparedMs: Math.round(preparedMs), reloadMs: Math.round(reloadMs), reopenMs: Math.round(reopenMs),
      requestsToNetworkFromWorkerDuringWorkout: upstreamDuringWorkout,
      wavServedByWorker: wavResponses.length, expectedSignals: 15, submittedSignals: submitted.length,
      cspViolations: violations.length,
    }, null, 2) + "\n")
  }
})

test("wake lock Chromium, libération à la pause, à la fin et après arrêt confirmé", async ({ page, browser, browserName, headless }) => {
  test.skip(browserName !== "chromium", "Observation des verrous natifs Chromium")
  await page.addInitScript(native => {
    window.wakeObservations = []
    const manager = window.navigator.wakeLock
    const request = native ? manager.request.bind(manager) : async () => {
      const sentinel = new window.EventTarget()
      return Object.assign(sentinel, {
        released: false,
        async release() {
          this.released = true
          this.dispatchEvent(new window.Event("release"))
        },
      })
    }
    const observedRequest = async type => {
      try {
        const sentinel = await request(type)
        window.wakeObservations.push({ type, sentinel })
        return sentinel
      } catch (error) {
        window.wakeObservations.push({ type, error: error.name })
        throw error
      }
    }
    Object.defineProperty(window.navigator, "wakeLock", { value: { request: observedRequest } })
  }, !headless)
  const lockStates = () => page.evaluate(() => (window.wakeObservations ?? []).map(({ type, sentinel, error }) => ({
    type, released: sentinel?.released ?? null, error: error ?? null,
  })))
  const expected = released => released.map(value => ({ type: "screen", released: value, error: null }))
  await freeze(page)
  await setup(page)
  await configure(page, { series: 1, work: [0, 0, 2] })
  await start(page).click()
  await expect.poll(lockStates).toEqual(expected([false]))
  await pause(page).click()
  await expect.poll(lockStates).toEqual(expected([true]))
  await resume(page).click()
  await expect.poll(lockStates).toEqual(expected([true, false]))
  await page.clock.runFor(7000)
  await expect(page.getByRole("heading", { name: "Séance terminée" })).toBeVisible()
  await expect.poll(lockStates).toEqual(expected([true, true]))
  await page.getByRole("button", { name: "Retour à la configuration" }).click()
  await start(page).click()
  await expect.poll(lockStates).toEqual(expected([true, true, false]))
  await stop(page).click()
  await expect.poll(lockStates).toEqual(expected([true, true, false]))
  await page.getByRole("button", { name: "Confirmer l’arrêt" }).click()
  await expect.poll(lockStates).toEqual(expected([true, true, true]))
  const directory = process.env.JHL_PWA_PROOFS
  if (directory) {
    await mkdir(directory, { recursive: true })
    const file = headless ? "wake-lock-integration.json" : "wake-lock.json"
    await writeFile(join(directory, file), JSON.stringify({
      engine: browser.version(), origin: new URL(page.url()).origin, api: headless ? "simulated" : "native", acquisitions: 3,
      releases: ["pause", "natural finish", "confirmed stop"], physicalScreen: "not measured",
    }, null, 2) + "\n")
  }
})

test("Capacitor Android ne sollicite ni Service Worker ni Wake Lock ni audio Web", async ({ page }) => {
  const webResources = []
  page.on("request", request => {
    if (/\/(sw\.js|sounds\/|assets\/web-client-)/.test(request.url())) webResources.push(request.url())
  })
  await page.addInitScript(() => {
    window.jhlPlatformCalls = []
    const attempt = name => () => { window.jhlPlatformCalls.push(name); throw new Error(name) }
    Object.defineProperty(window.navigator, "wakeLock", { get: attempt("Wake Lock") })
    window.navigator.serviceWorker.register = attempt("Service Worker")
    window.AudioContext = attempt("AudioContext")
    window.OfflineAudioContext = attempt("OfflineAudioContext")
    const make = status => ({
      authority: "android-test", sequence: status === "idle" ? 0 : 1, failure: null,
      snapshot: { status, sessionId: status === "idle" ? null : 1, revision: status === "idle" ? 0 : 1,
        deadlineMs: status === "idle" ? null : 5000, phaseRemainingMs: 5000, elapsedActiveMs: 0, remainingMs: 6000,
        phase: status === "idle" ? null : { kind: "preparation", index: 0, durationMs: 5000 },
        plan: status === "idle" ? null : { series: 1, phases: [{ kind: "preparation" }, { kind: "work", series: 1 }] } },
    })
    window.androidBridge = {}
    window.Capacitor = {
      PluginHeaders: [{
        name: "IntervalTimer",
        methods: ["getSnapshot", "start", "removeListener", "setTheme", "setLanguage"]
          .map(name => ({ name, rtype: "promise" })).concat({ name: "addListener", rtype: "callback" }),
      }],
      nativeCallback: () => "listener",
      async nativePromise(plugin, method) {
        if (plugin !== "IntervalTimer") throw new Error(plugin)
        if (method === "getSnapshot") return make("idle")
        if (method === "start") return { commandId: 1, result: "applied", state: make("preparation") }
      },
    }
  })
  await setup(page)
  await parameters(page).click()
  await expect(page.getByText("Hors ligne prêt")).toHaveCount(0)
  await page.getByRole("button", { name: "Minuteur", exact: true }).click()
  await start(page).click()
  await expect(phase(page)).toHaveAttribute("data-phase", "preparation")
  expect(webResources).toEqual([])
  expect(await page.evaluate(() => window.jhlPlatformCalls)).toEqual([])
})
