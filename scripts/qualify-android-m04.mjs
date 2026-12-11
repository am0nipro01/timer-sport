/* global console, fetch, performance, process, window */
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import { chromium } from "playwright"
import { expect } from "@playwright/test"

const serial = process.argv[2]
assert.match(serial ?? "", /^emulator-\d+$/, "Pass the serial of the dedicated JHL emulator")
const adbExecutable = process.env.JHL_ADB ?? "adb"
const screenshots = process.env.JHL_ANDROID_SCREENSHOTS ?? ".reports/m04/android"
const packageName = "org.example.intervaltimer.dev"
const activity = packageName + "/.MainActivity"
const cdpPort = "9237"
const cdp = "http://127.0.0.1:" + cdpPort
const evidence = { emulator: {}, permission: {}, runtime: {}, localization: {}, persistence: {} }
let browser

function adb(...args) {
  return execFileSync(adbExecutable, ["-s", serial, ...args], { timeout: 15_000, maxBuffer: 8 * 1024 * 1024 })
}
const shell = (...args) => adb("shell", ...args).toString().trim()

function capture(name) {
  mkdirSync(screenshots, { recursive: true })
  writeFileSync(join(screenshots, "android-" + name + ".png"), adb("exec-out", "screencap", "-p"))
}

async function screenTree() {
  shell("uiautomator", "dump", "/sdcard/jhl-m04-ui.xml")
  return shell("cat", "/sdcard/jhl-m04-ui.xml")
}

async function tapNative(selector) {
  const tree = await screenTree()
  const node = tree.match(/<node\b[^>]+>/g)?.find(item => selector.test(item))
  assert.ok(node, "Native view not found: " + selector)
  const bounds = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
  assert.ok(bounds)
  const [, left, top, right, bottom] = bounds.map(Number)
  shell("input", "tap", String(Math.round((left + right) / 2)), String(Math.round((top + bottom) / 2)))
}

async function connect() {
  await browser?.close().catch(() => undefined)
  const pid = shell("pidof", packageName)
  adb("forward", "tcp:" + cdpPort, "localabstract:webview_devtools_remote_" + pid)
  browser = await chromium.connectOverCDP(cdp, { noDefaults: true, timeout: 10_000 })
  const context = browser.contexts()[0]
  const page = context.pages().find(candidate => candidate.url().startsWith("https://localhost")) ?? await context.waitForEvent("page")
  await expect(page.locator("h1")).toBeVisible({ timeout: 15_000 })
  return page
}

async function launch({ fresh = false } = {}) {
  if (fresh) {
    await browser?.close()
    browser = undefined
    assert.equal(shell("pm", "clear", packageName), "Success")
  }
  shell("am", "start", "-W", "-n", activity)
  return connect()
}

async function snapshot(page) {
  return page.evaluate(() => window.Capacitor.Plugins.IntervalTimer.getSnapshot())
}
const button = (page, name) => page.getByRole("button", { name, exact: true })
const stage = page => page.locator(".workout-stage[data-phase]")

async function selectLanguage(page, currentLabel, language) {
  await page.getByRole("button", { name: currentLabel }).click()
  await page.getByRole("menuitemradio", { name: language }).click()
}

async function stopWorkout(page, stop, confirm) {
  await button(page, stop).click()
  await button(page, confirm).click()
  await expect(stage(page)).toHaveCount(0)
}

function notificationPermission() {
  const info = shell("dumpsys", "package", packageName)
  return info.match(/POST_NOTIFICATIONS: granted=(true|false)/)?.[1]
}

function notificationRecord(phase, control) {
  const relevant = shell("dumpsys", "notification", "--noredact")
    .split("NotificationRecord(")
    .find(section => section.split("\n")[0].includes("pkg=" + packageName + " ") && section.includes("id=3 "))
  return Boolean(relevant?.includes("android.title=String (" + phase + ")")
    && relevant.includes('"' + control + '" -> PendingIntent'))
}

async function exposeNotification(page, phase, control, proof, outcome) {
  await expect.poll(() => notificationRecord(phase, control)).toBe(true)
  shell("cmd", "statusbar", "expand-notifications")
  await delay(450)
  capture(proof)
  if (outcome === "paused") {
    // The ticking chronometer keeps UIAutomator busy. Tap the compact action on the
    // fixed 1080 × 2400 recipe AVD, once dumpsys confirms the localized action.
    assert.equal(shell("wm", "size"), "Physical size: 1080x2400")
    shell("input", "tap", "925", "895")
  } else {
    await tapNative(new RegExp('text="' + control + '"'))
  }
  await expect.poll(async () => (await snapshot(page)).snapshot.status, { timeout: 6_000 }).toBe(outcome)
  shell("cmd", "statusbar", "collapse")
}

assert.equal(shell("getprop", "ro.kernel.qemu"), "1")
assert.equal(shell("getprop", "ro.boot.qemu.avd_name"), "jhl_m04_api36",
  "Only the dedicated test AVD may have JHL test data reset")
assert.match(shell("pm", "path", packageName), /^package:/)
evidence.emulator.api = Number(shell("getprop", "ro.build.version.sdk"))
evidence.emulator.name = shell("getprop", "ro.boot.qemu.avd_name")
evidence.emulator.webView = shell("dumpsys", "webviewupdate").match(/Current WebView package \(name, version\): \([^)]+, ([\d.]+)\)/)?.[1]

try {
  let page = await launch({ fresh: true })
  await expect(page).toHaveTitle("JHL")
  await expect(page.locator("html")).toHaveAttribute("lang", "fr")
  await expect(page.getByRole("button", { name: /notifications/i })).toHaveCount(0)
  await expect(page.getByTestId("planned-total")).toHaveText("31:05")
  assert.equal(notificationPermission(), "false")

  shell("input", "keyevent", "KEYCODE_HOME")
  shell("input", "swipe", "540", "2110", "540", "690", "350")
  await expect.poll(async () => (await screenTree()).includes('text="JHL"'), { timeout: 7_000 }).toBe(true)
  capture("icone")
  shell("am", "start", "-W", "-n", activity)
  await button(page, "Démarrer").click()
  await expect(stage(page)).toBeVisible()
  await expect.poll(async () => (await screenTree()).includes("permission_deny_button"), { timeout: 10_000 }).toBe(true)
  capture("permission")
  await tapNative(/permission_deny_button/)
  assert.equal(notificationPermission(), "false")
  await button(page, "Pause").click()
  await expect(stage(page)).toHaveAttribute("data-timer-status", "paused")
  await stopWorkout(page, "Arrêter", "Confirmer l’arrêt")
  await button(page, "Démarrer").click()
  await expect(stage(page)).toBeVisible()
  assert.ok(!(await screenTree()).includes("permission_deny_button"))
  await stopWorkout(page, "Arrêter", "Confirmer l’arrêt")
  console.log("Refus Android confirmé. Le démarrage suivant fonctionne sans nouvelle demande.")
  evidence.permission.refused = true
  evidence.permission.worksAfterDenial = true
  evidence.permission.requestedAgainAfterDenial = false

  page = await launch({ fresh: true })
  await page.addInitScript(() => {
    window.jhlWebAudio = 0
    const Context = window.AudioContext
    window.AudioContext = class extends Context {
      constructor(...args) {
        super(...args)
        window.jhlWebAudio++
      }
    }
  })
  await page.reload()
  await expect(button(page, "Démarrer")).toBeEnabled()
  capture("configuration")
  await page.getByRole("textbox", { name: "Séries", exact: true }).fill("2")
  await page.getByRole("textbox", { name: "Effort, Minutes", exact: true }).fill("01")
  await page.getByRole("textbox", { name: "Repos, Minutes", exact: true }).fill("00")
  await page.getByRole("textbox", { name: "Repos, Secondes", exact: true }).fill("20")
  await expect(page.getByTestId("planned-total")).toHaveText("02:25")
  await button(page, "Sauvegarder le programme").click()
  await page.getByRole("textbox", { name: "Nom du programme" }).fill("Circuit JHL")
  await button(page, "Enregistrer").click()
  await button(page, "Programmes").click()
  await expect(page.getByText("2 séries · Effort 01:00 · Repos 00:20")).toBeVisible()
  capture("programmes")
  await page.getByRole("button", { name: "Actions pour Circuit JHL" }).click()
  await page.getByRole("menuitem", { name: "Renommer" }).click()
  await page.getByRole("textbox", { name: "Nom du programme" }).fill("Circuit mobile")
  await button(page, "Enregistrer").click()
  await button(page, "Charger Circuit mobile").click()
  await expect(page.getByTestId("planned-total")).toHaveText("02:25")
  await button(page, "Activer le thème sombre").click()
  await selectLanguage(page, /^Langue/, "Español")
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  capture("configuracion-es")
  await button(page, "Empezar").click()
  await expect(stage(page)).toHaveAttribute("data-phase", "preparation")
  const initial = await snapshot(page)
  assert.equal(initial.snapshot.plan.phases[0].durationMs, 5000)
  assert.equal(initial.snapshot.plan.plannedMs, 145_000)
  await tapNative(/permission_allow_button/)
  await expect.poll(notificationPermission).toBe("true")
  evidence.permission.accepted = true
  await expect(stage(page)).toHaveAttribute("data-phase", "work")
  capture("entrenamiento-es")
  await exposeNotification(page, "Esfuerzo", "Pausa", "notification-es", "paused")
  const held = await snapshot(page)
  evidence.localization.es = "Esfuerzo · Pausa"
  console.log("Autorisation Android confirmée. L’action Pausa du volet a mis la séance en pause.")

  const beforeCrash = (await (await fetch(cdp + "/json/list")).json()).find(target => target.url === "https://localhost/")
  const resources = await page.evaluate(() => ({
    webAudio: window.jhlWebAudio,
    webModules: performance.getEntriesByType("resource").filter(entry => /\/assets\/web-client-|\/sounds\//.test(entry.name)).length,
  }))
  assert.deepEqual(resources, { webAudio: 0, webModules: 0 })
  const cdpSession = await page.context().newCDPSession(page)
  void cdpSession.send("Page.crash").catch(() => undefined)
  await expect.poll(async () => {
    const targets = await (await fetch(cdp + "/json/list")).json()
    return targets.some(target => target.url === "https://localhost/" && target.id !== beforeCrash.id)
  }, { timeout: 15_000 }).toBe(true)
  page = await connect()
  await expect(stage(page)).toHaveAttribute("data-timer-status", "paused")
  const recovered = await snapshot(page)
  assert.equal(recovered.authority, held.authority)
  assert.equal(recovered.snapshot.sessionId, held.snapshot.sessionId)
  assert.equal(recovered.snapshot.phaseRemainingMs, held.snapshot.phaseRemainingMs)
  assert.equal(recovered.snapshot.revision, held.snapshot.revision)
  console.log("La WebView recréée retrouve la même séance Kotlin, au même instant de pause.")
  evidence.runtime = {
    ...resources, preparationMs: initial.snapshot.plan.phases[0].durationMs,
    plannedMs: initial.snapshot.plan.plannedMs, nativePausedAfterRecreation: true,
    recoveryRemainingMs: recovered.snapshot.phaseRemainingMs,
  }

  await selectLanguage(page, /^Idioma/, "English")
  await expect(page.getByRole("heading", { name: "Workout" })).toBeVisible()
  await exposeNotification(page, "Work", "Resume", "notification-en", "work")
  evidence.localization.en = "Work · Paused · Resume"
  await button(page, "Pause").click()
  await expect(stage(page)).toHaveAttribute("data-timer-status", "paused")
  await button(page, "Skip to the next work interval").click()
  await expect(page.getByText("Set 2 of 2")).toBeVisible()
  await expect(button(page, "Skip to the next work interval")).toBeDisabled()
  await button(page, "Stop").click()
  await button(page, "Cancel").click()
  await expect(stage(page)).toHaveAttribute("data-timer-status", "paused")
  await stopWorkout(page, "Stop", "Confirm stop")
  evidence.runtime.pauseResumeSkipStop = true

  await button(page, "Start").click()
  await expect(stage(page)).toBeVisible()
  await button(page, "Pause").click()
  await expect(stage(page)).toHaveAttribute("data-timer-status", "paused")
  const killed = await snapshot(page)
  shell("am", "force-stop", packageName)
  page = await launch()
  await expect(page.getByRole("heading", { name: "Setup" })).toBeVisible()
  const restarted = await snapshot(page)
  assert.equal(restarted.snapshot.status, "idle")
  assert.equal(restarted.snapshot.sessionId, null)
  assert.notEqual(restarted.authority, killed.authority)
  evidence.runtime.forceStopStartsIdle = true
  await expect(page.getByTestId("planned-total")).toHaveText("02:25")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await button(page, "Programs").click()
  await expect(page.getByText("Circuit mobile")).toBeVisible()
  await button(page, "Actions for Circuit mobile").click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await page.getByRole("textbox", { name: "Work, Seconds" }).fill("10")
  await button(page, "Save").click()
  await expect(page.getByText("2 sets · Work 01:10 · Rest 00:20")).toBeVisible()
  await button(page, "Actions for Circuit mobile").click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click()
  await expect(page.getByText("No programs yet")).toBeVisible()
  evidence.persistence = { total: "02:25", theme: "dark", language: "en", retainedProgram: true, programDeletion: true }

  await button(page, "Setup").click()
  await selectLanguage(page, /^Language/, "Français")
  await page.getByRole("textbox", { name: "Séries", exact: true }).fill("1")
  await page.getByRole("textbox", { name: "Effort, Minutes", exact: true }).fill("00")
  await page.getByRole("textbox", { name: "Effort, Secondes", exact: true }).fill("01")
  await button(page, "Démarrer").click()
  await expect(stage(page)).toHaveAttribute("data-phase", "preparation")
  capture("preparation")
  await expect.poll(() => notificationRecord("Préparation", "Pause"), { timeout: 3000 }).toBe(true)
  await expect(page.getByRole("heading", { name: "Séance terminée" })).toBeVisible({ timeout: 10_000 })
  capture("fin")
  evidence.localization.fr = "Préparation · Séance terminée"
  evidence.runtime.naturalFinish = true

  const pid = shell("pidof", packageName)
  const nativeSignals = () => [...shell("logcat", "-d", "-v", "raw", "--pid=" + pid, "-s", "IntervalM03:I", "*:S")
    .matchAll(/type=source_submitted [^\n]*? id=\d+:\d+:([^:]+):\d+/g)].map(match => match[1])
  await expect.poll(nativeSignals).toEqual(["prepCountdown", "prepCountdown", "prepCountdown", "workStarted", "finished"])
  evidence.runtime.nativeCuesAccepted = nativeSignals()

  await button(page, "Retour à la configuration").click()
  const seconds = page.getByRole("textbox", { name: "Effort, Secondes", exact: true })
  const box = await seconds.boundingBox()
  assert.ok(box)
  const currentTarget = (await (await fetch(cdp + "/json/list")).json()).find(target => target.url === "https://localhost/")
  const { screenX, screenY } = JSON.parse(currentTarget.description)
  const dpr = await page.evaluate(() => window.devicePixelRatio)
  shell("input", "tap", String(Math.round(screenX + dpr * (box.x + box.width / 2))),
    String(Math.round(screenY + dpr * (box.y + box.height / 2))))
  await expect(seconds).toBeFocused()
  await expect.poll(() => {
    const inputMethod = shell("dumpsys", "input_method")
    const inputType = inputMethod.match(/inputType=0x([a-f0-9]+)/i)?.[1]
    return inputMethod.includes("mInputShown=true") && (parseInt(inputType, 16) & 0x0f) === 2
  }).toBe(true)
  capture("clavier-duree")
  shell("input", "keyevent", "KEYCODE_BACK")
  evidence.runtime.numericKeyboard = true

  mkdirSync(".reports/m04", { recursive: true })
  writeFileSync(".reports/m04/android-results.json", JSON.stringify(evidence, null, 2) + "\n")
  console.log(JSON.stringify(evidence, null, 2))
} finally {
  await browser?.close().catch(() => undefined)
  adb("forward", "--remove", "tcp:" + cdpPort)
}
