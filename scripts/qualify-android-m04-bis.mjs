/* global console, fetch, performance, process, window */
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { chromium } from "playwright"
import { expect } from "@playwright/test"

const serial = process.argv[2]
assert.match(serial ?? "", /^emulator-\d+$/, "Pass the serial of the dedicated JHL emulator")
const adbExecutable = process.env.JHL_ADB ?? "adb"
const output = process.env.JHL_ANDROID_PROOFS ?? ".reports/m04-bis/android"
const app = "org.example.intervaltimer.dev"
const activity = app + "/.MainActivity"
const port = "9237"
const cdp = "http://127.0.0.1:" + port

function adb(...args) {
  return execFileSync(adbExecutable, ["-s", serial, ...args], { timeout: 15_000, maxBuffer: 8 * 1024 * 1024 })
}
const shell = (...args) => adb("shell", ...args).toString().trim()

function capture(name) {
  writeFileSync(join(output, "android-" + name + ".png"), adb("exec-out", "screencap", "-p"))
}

async function targets() {
  const response = await fetch(cdp + "/json/list")
  return response.json()
}

async function connect() {
  shell("am", "start", "-W", "-n", activity)
  adb("forward", "tcp:" + port, "localabstract:webview_devtools_remote_" + shell("pidof", app))
  const browser = await chromium.connectOverCDP(cdp, { noDefaults: true, timeout: 10_000 })
  const context = browser.contexts()[0]
  const page = context.pages().find(candidate => candidate.url().startsWith("https://localhost")) ?? await context.waitForEvent("page")
  await expect(page.locator("h1")).toBeAttached()
  return { browser, page }
}

async function nativePoint(page, control) {
  const box = await control.boundingBox()
  assert.ok(box)
  const target = (await targets()).find(item => item.url.startsWith("https://localhost/"))
  const { screenX, screenY } = JSON.parse(target.description)
  const dpr = await page.evaluate(() => window.devicePixelRatio)
  return [Math.round(screenX + dpr * (box.x + box.width / 2)), Math.round(screenY + dpr * (box.y + box.height / 2))]
}

async function tap(page, control) {
  const point = await nativePoint(page, control)
  shell("input", "tap", ...point.map(String))
}

function keyboardVisible() {
  const method = shell("dumpsys", "input_method")
  const inputType = method.match(/inputType=0x([a-f0-9]+)/i)?.[1]
  return method.includes("mInputShown=true") && (parseInt(inputType, 16) & 0x0f) === 2
}

function notificationPermission() {
  return shell("dumpsys", "package", app).match(/POST_NOTIFICATIONS: granted=(true|false)/)?.[1] === "true"
}

function nativePermissionButton() {
  shell("uiautomator", "dump", "/sdcard/jhl-m04-bis-ui.xml")
  const tree = shell("cat", "/sdcard/jhl-m04-bis-ui.xml")
  const allow = tree.match(/<node\b[^>]+permission_allow_button[^>]+>/)?.[0]
  return allow?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
}

function notificationContains(phase, action) {
  const record = shell("dumpsys", "notification", "--noredact").split("NotificationRecord(")
    .find(section => section.split("\n")[0].includes("pkg=" + app + " ") && section.includes("id=3 "))
  return Boolean(record?.includes("android.title=String (" + phase + ")") && record.includes('"' + action + '" -> PendingIntent'))
}

const snapshot = page => page.evaluate(() => window.Capacitor.Plugins.IntervalTimer.getSnapshot())
const button = (page, name) => page.getByRole("button", { name, exact: true })
const stage = page => page.locator(".workout-stage[data-phase]")
const wave = page => page.locator(".workout-background")
const trace = page => wave(page).locator("path").last()
const total = page => page.getByTestId("planned-total")

async function openDuration(page, phase) {
  await button(page, "Régler la durée · " + phase).click()
  return page.getByRole("dialog")
}

async function fillDuration(page, phase, seconds) {
  const dialog = await openDuration(page, phase)
  for (const [unit, value] of [["Heures", "00"], ["Minutes", "00"], ["Secondes", seconds]]) {
    await dialog.getByRole("spinbutton", { name: phase + ", " + unit }).fill(value)
  }
  await button(page, "Valider").click()
}

async function chooseLanguage(page, currentLabel, language) {
  await page.getByRole("button", { name: currentLabel }).click()
  await page.getByRole("menuitemradio", { name: language }).click()
}

async function setFrench(page) {
  const code = await page.locator("html").getAttribute("lang")
  const settings = { fr: "Paramètres", en: "Settings", es: "Ajustes" }
  await button(page, settings[code]).click()
  if (code !== "fr") await chooseLanguage(page, code === "en" ? /^Language/ : /^Idioma/, "Français")
}

assert.equal(shell("getprop", "ro.kernel.qemu"), "1")
assert.equal(shell("getprop", "ro.boot.qemu.avd_name"), "jhl_m04_api36")
assert.match(shell("pm", "path", app), /^package:/)
mkdirSync(output, { recursive: true })
const proof = {
  emulator: {
    avd: shell("getprop", "ro.boot.qemu.avd_name"),
    android: shell("getprop", "ro.build.version.release"),
    api: Number(shell("getprop", "ro.build.version.sdk")),
    dimensions: shell("wm", "size").replace("Physical size: ", ""),
    dpi: Number(shell("wm", "density").replace("Physical density: ", "")),
    webView: shell("dumpsys", "webviewupdate").match(/Current WebView package \(name, version\): \([^)]+, ([\d.]+)\)/)?.[1],
  },
  screens: [], languages: [], themes: [], phases: [],
}
if (process.argv.includes("--fresh")) {
  assert.equal(shell("pm", "clear", app), "Success", "Reset only the debug app on the recipe AVD")
}
shell("input", "keyevent", "KEYCODE_WAKEUP")
shell("wm", "dismiss-keyguard")

const { browser, page } = await connect()
try {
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
  await expect(page.getByRole("navigation")).toBeVisible()
  await setFrench(page)
  await expect(page.getByRole("heading", { name: "Paramètres" })).toBeVisible()
  capture("parametres")
  proof.screens.push("Paramètres")
  proof.languages.push("fr")
  await page.getByRole("button", { name: /^Apparence/ }).click()
  await page.getByRole("menuitemradio", { name: "Clair" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
  proof.themes.push("light")

  shell("input", "keyevent", "KEYCODE_BACK")
  await expect(page.getByRole("heading", { name: "Configuration" })).toBeVisible()
  proof.backNavigates = true
  capture("configuration")
  proof.screens.push("Configuration")
  await expect(page.getByRole("button", { name: /notifications|langue|apparence/i })).toHaveCount(0)

  await openDuration(page, "Effort")
  const seconds = page.getByRole("spinbutton", { name: "Effort, Secondes" })
  await expect(seconds).toBeVisible()
  const [x, y] = await nativePoint(page, seconds)
  shell("input", "swipe", String(x), String(y), String(x + 78), String(y), "420")
  await expect.poll(async () => Number(await seconds.inputValue())).toBeGreaterThan(0)
  const afterScrub = await seconds.inputValue()
  shell("input", "swipe", String(x), String(y), String(x + 4), String(y + 150), "360")
  await expect(seconds).toHaveValue(afterScrub)
  capture("selecteur-duree")
  await tap(page, seconds)
  await expect(seconds).toBeFocused()
  await expect.poll(keyboardVisible).toBe(true)
  capture("clavier-duree")
  shell("input", "text", "07")
  await expect(seconds).toHaveValue("07")
  shell("input", "keyevent", "KEYCODE_BACK")
  await expect.poll(keyboardVisible).toBe(false)
  await expect(page.getByRole("dialog")).toBeVisible()
  await button(page, "Annuler").click()
  proof.durationPicker = { horizontalScrub: true, verticalUnchanged: true, numericKeyboard: true, imeBackKeepsDialog: true }

  await page.getByRole("textbox", { name: "Séries", exact: true }).fill("2")
  await fillDuration(page, "Effort", "09")
  await fillDuration(page, "Repos", "08")
  await expect(total(page)).toHaveText("00:31")
  await button(page, "Sauvegarder le programme").click()
  await page.getByRole("textbox", { name: "Nom du programme" }).fill("Circuit de recette M04-BIS")
  await button(page, "Enregistrer").click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await button(page, "Programmes").click()
  await expect(page.getByText("2 séries · Effort 00:09 · Repos 00:08")).toBeVisible()
  capture("programmes")
  proof.screens.push("Programmes")
  await button(page, "Charger Circuit de recette M04-BIS").click()
  await expect(total(page)).toHaveText("00:31")
  await button(page, "Paramètres").click()
  await page.getByRole("button", { name: /^Apparence/ }).click()
  await page.getByRole("menuitemradio", { name: "Sombre" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  proof.themes.push("dark")
  await chooseLanguage(page, /^Langue/, "English")
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible()
  proof.languages.push("en")
  await chooseLanguage(page, /^Language/, "Español")
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible()
  proof.languages.push("es")
  await button(page, "Temporizador").click()
  await expect(page.getByRole("heading", { name: "Configuración" })).toBeVisible()
  capture("configuracion-sombre")

  const grantedAtStart = notificationPermission()
  await button(page, "Empezar").click()
  await expect(stage(page)).toHaveAttribute("data-phase", "preparation")
  await expect(page.getByRole("navigation")).toHaveCount(0)
  const initial = await snapshot(page)
  assert.equal(initial.snapshot.plan.phases[0].durationMs, 5000)
  assert.equal(initial.snapshot.plan.plannedMs, 31_000)
  proof.screens.push("Entraînement")
  proof.phases.push("preparation")
  if (!grantedAtStart && process.argv.includes("--fresh")) {
    let allow
    await expect.poll(() => {
      if (!/mCurrentFocus=.*GrantPermissionsActivity/.test(shell("dumpsys", "window"))) return false
      allow = nativePermissionButton()
      return Boolean(allow)
    }, { timeout: 8000, message: "Demande système de notification au premier départ" }).toBe(true)
    capture("permission")
    const [, left, top, right, bottom] = allow.map(Number)
    shell("input", "tap", String(Math.round((left + right) / 2)), String(Math.round((top + bottom) / 2)))
    await expect.poll(notificationPermission).toBe(true)
  }
  proof.notification = { grantedAtStart, automaticPrompt: !grantedAtStart && notificationPermission() }
  await expect(stage(page)).toHaveAttribute("data-phase", "work", { timeout: 7000 })
  await expect(wave(page)).toHaveCSS("background-color", "rgb(76, 149, 63)")
  capture("effort")
  proof.phases.push("work")
  if (notificationPermission()) {
    await expect.poll(() => notificationContains("Esfuerzo", "Pausa")).toBe(true)
    proof.notification.spanish = true
  }
  const moving = await trace(page).getAttribute("d")
  await expect(trace(page)).not.toHaveAttribute("d", moving)
  shell("input", "keyevent", "KEYCODE_HOME")
  await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
  const hidden = await snapshot(page)
  shell("am", "start", "-W", "-n", activity)
  await expect(wave(page)).toHaveAttribute("data-wave-motion", "running")
  assert.equal((await snapshot(page)).snapshot.sessionId, hidden.snapshot.sessionId)
  proof.hiddenAndResumed = true

  await expect(stage(page)).toHaveAttribute("data-phase", "rest", { timeout: 12_000 })
  await expect(wave(page)).toHaveCSS("background-color", "rgb(166, 76, 28)")
  await expect(wave(page)).toHaveAttribute("data-series-level", "0.5")
  capture("repos")
  proof.phases.push("rest")
  await button(page, "Pausa").click()
  await expect(stage(page)).toHaveAttribute("data-timer-status", "paused")
  await expect(wave(page)).toHaveAttribute("data-wave-motion", "still")
  capture("pause")
  await button(page, "Reanudar").click()
  await expect(stage(page)).toHaveAttribute("data-timer-status", "rest")
  await button(page, "Pasar al siguiente esfuerzo").click()
  await expect(stage(page)).toHaveAttribute("data-phase", "work")
  await expect(wave(page)).toHaveAttribute("data-series-level", "1")
  await expect(button(page, "Pasar al siguiente esfuerzo")).toBeDisabled()
  await button(page, "Detener").click()
  await button(page, "Cancelar").click()
  await expect(stage(page)).toBeVisible()
  await button(page, "Detener").click()
  capture("arret")
  await button(page, "Confirmar la detención").click()
  await expect(stage(page)).toHaveCount(0)
  proof.pauseResumeSkipStop = true

  await setFrench(page)
  await button(page, "Minuteur").click()
  await page.getByRole("textbox", { name: "Séries", exact: true }).fill("1")
  await fillDuration(page, "Effort", "01")
  await button(page, "Démarrer").click()
  await expect(stage(page)).toHaveAttribute("data-phase", "preparation")
  await expect(wave(page)).toHaveAttribute("data-series-level", "0")
  capture("preparation")
  await expect(page.getByRole("heading", { name: "Séance terminée" })).toBeVisible({ timeout: 10_000 })
  capture("fin")
  proof.naturalFinish = true
  await button(page, "Retour à la configuration").click()

  const nativeAudio = await page.evaluate(() => ({
    webAudio: window.jhlWebAudio,
    webModules: performance.getEntriesByType("resource").filter(entry => /\/assets\/web-client-|\/sounds\//.test(entry.name)).length,
  }))
  assert.deepEqual(nativeAudio, { webAudio: 0, webModules: 0 })
  proof.noWebAudioOnAndroid = nativeAudio
  writeFileSync(join(output, "android.json"), JSON.stringify(proof, null, 2) + "\n")
  console.log(JSON.stringify(proof, null, 2))
} finally {
  await browser.close().catch(() => undefined)
  adb("forward", "--remove", "tcp:" + port)
}
