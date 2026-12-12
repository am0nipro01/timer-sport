/* global AudioContext, document, navigator, performance, process, window */
import assert from "node:assert/strict"
import { writeFile } from "node:fs/promises"
import { chromium } from "playwright"
import { expect } from "@playwright/test"
import { applyDuration, configure, duration, pause, resume, setup, start, stop, total } from "../e2e/helpers.mjs"

const [origin, output, repetitions = "12", snapshots] = process.argv.slice(2)
const cycles = Number(repetitions)
assert.ok(origin && output && Number.isInteger(cycles) && cycles > 0)
const clicks = []
const heap = []
const browser = await chromium.launch({ headless: false, args: ["--mute-audio"] })

function observeResources() {
  const counts = { audioOpened: 0, audioClosed: 0, resizeObserved: 0, resizeDisconnected: 0,
    portsOpened: 0, portsClosed: 0, wakeAcquired: 0, wakeReleased: 0, wakeRejected: 0 }
  window.jhlM06Resources = counts
  window.AudioContext = class extends AudioContext {
    constructor(...args) { super(...args); counts.audioOpened++ }
    async close() { await super.close(); counts.audioClosed++ }
  }
  window.ResizeObserver = class extends window.ResizeObserver {
    #observed = false
    observe(...args) {
      super.observe(...args)
      if (!this.#observed) counts.resizeObserved++
      this.#observed = true
    }
    disconnect() {
      super.disconnect()
      if (this.#observed) counts.resizeDisconnected++
      this.#observed = false
    }
  }
  const channels = new WeakMap()
  const open = new WeakSet()
  window.MessageChannel = class extends window.MessageChannel {
    constructor() { super(); channels.set(this.port2, this.port1) }
  }
  const post = window.ServiceWorker.prototype.postMessage
  window.ServiceWorker.prototype.postMessage = function (message, ...args) {
    const port = channels.get(args[0]?.[0])
    if (message === "jhl:offline-status" && port) {
      counts.portsOpened++
      open.add(port)
    }
    return post.call(this, message, ...args)
  }
  const close = window.MessagePort.prototype.close
  window.MessagePort.prototype.close = function () {
    if (open.delete(this)) counts.portsClosed++
    return close.call(this)
  }
  if (navigator.wakeLock) {
    const request = navigator.wakeLock.request.bind(navigator.wakeLock)
    navigator.wakeLock.request = async type => {
      try {
        const sentinel = await request(type)
        counts.wakeAcquired++
        sentinel.addEventListener("release", () => counts.wakeReleased++, { once: true })
        return sentinel
      } catch (error) {
        counts.wakeRejected++
        throw error
      }
    }
  }
}

try {
  const context = await browser.newContext({ baseURL: origin, viewport: { width: 390, height: 844 }, colorScheme: "light", hasTouch: true })
  await context.addInitScript(observeResources)
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  const button = name => page.getByRole("button", { name, exact: true })
  const skipFirst = button("Passer au premier effort")
  const skip = button("Passer à l’effort suivant")
  const finished = page.getByRole("heading", { name: "Séance terminée" })
  const workout = ".workout-stage"
  const running = `${workout}[data-timer-status="work"]`
  const dialog = '[role="alertdialog"]'

  async function collect(label) {
    await cdp.send("HeapProfiler.collectGarbage")
    const { usedSize, totalSize } = await cdp.send("Runtime.getHeapUsage")
    heap.push({ label, usedSize, totalSize, ...(await cdp.send("Memory.getDOMCounters")),
      resources: await page.evaluate(() => window.jhlM06Resources) })
  }

  async function saveSnapshot(label) {
    const chunks = []
    const collectChunk = ({ chunk }) => chunks.push(chunk)
    cdp.on("HeapProfiler.addHeapSnapshotChunk", collectChunk)
    await cdp.send("HeapProfiler.takeHeapSnapshot")
    cdp.off("HeapProfiler.addHeapSnapshotChunk", collectChunk)
    await writeFile(`${snapshots}-${label}.heapsnapshot`, chunks.join(""))
  }

  async function tap(label, locator, selector, { absent = false, text, value } = {}) {
    await page.evaluate(wanted => {
      window.jhlM06Touch = null
      document.addEventListener("click", event => {
        const at = performance.now()
        function probe() {
          const elapsed = performance.now() - at
          const element = document.querySelector(wanted.selector)
          const matching = wanted.absent ? !element : !!element &&
            (wanted.text === undefined || element.textContent.trim() === wanted.text) &&
            (wanted.value === undefined || Number(element.value) === wanted.value)
          if (matching || elapsed > 2000) {
            window.jhlM06Touch = { elapsedMs: elapsed, matching, isTrusted: event.isTrusted, pointer: event.pointerType }
          } else window.requestAnimationFrame(probe)
        }
        window.requestAnimationFrame(probe)
      }, { capture: true, once: true })
    }, { selector, absent, text, value })
    await locator.tap()
    const handle = await page.waitForFunction(() => window.jhlM06Touch)
    const event = await handle.jsonValue()
    await handle.dispose()
    assert.ok(event.matching && event.isTrusted, label)
    clicks.push({ label, ...event })
  }

  await setup(page)
  await collect("première ouverture")
  await configure(page, { series: 2, work: [0, 0, 2], rest: [0, 0, 0] })
  await button("Paramètres").tap()
  await expect(page.getByText("Hors ligne prêt", { exact: true })).toBeVisible()
  await button("Minuteur").tap()
  await expect(total(page)).toHaveText("00:09")

  for (let cycle = 1; cycle <= cycles; cycle++) {
    await tap("programmes", button("Programmes"), '.app-shell[data-screen="programs"]')
    await tap("paramètres", button("Paramètres"), '.app-shell[data-screen="settings"]')
    await tap("minuteur", button("Minuteur"), '.app-shell[data-screen="configuration"]')
    await tap("ouvrir durée", duration(page, "Effort"), '[role="dialog"]')
    await tap("valider durée", applyDuration(page), '[role="dialog"]', { absent: true })
    await tap("ajouter une série", page.locator('input[name="series"]').locator("..").getByRole("button").last(), 'input[name="series"]', { value: 3 })
    await tap("retirer une série", page.locator('input[name="series"]').locator("..").getByRole("button").first(), 'input[name="series"]', { value: 2 })
    await tap("démarrer", start(page), `${workout}[data-phase="preparation"]`)
    await tap("premier effort", skipFirst, running)
    if (cycle % 2 === 0) {
      await tap("pause", pause(page), `${workout}[data-timer-status="paused"]`)
      await tap("reprendre", resume(page), running)
      await tap("passage manuel", skip, `${running} [data-series-level="1"]`)
      await expect(finished).toBeVisible({ timeout: 5000 })
      await page.waitForTimeout(650)
      await button("Retour à la configuration").tap()
    } else {
      await tap("arrêter", stop(page), dialog)
      await tap("annuler arrêt", button("Annuler"), dialog, { absent: true })
      await expect(page.locator(workout)).toBeVisible()
      await stop(page).tap()
      await tap("confirmer arrêt", button("Confirmer l’arrêt"), '.app-shell[data-screen="configuration"]')
    }
    await page.waitForTimeout(250)
    await collect(`cycle ${cycle}`)
    if (snapshots && (cycle === 1 || cycle === 12 || cycle === cycles)) await saveSnapshot(cycle)
  }
  const resources = heap.at(-1).resources
  assert.equal(resources.audioOpened, resources.audioClosed)
  assert.equal(resources.portsOpened, resources.portsClosed)
  assert.equal(resources.wakeAcquired, resources.wakeReleased)
  assert.equal(resources.resizeObserved - resources.resizeDisconnected, heap[1].resources.resizeObserved - heap[1].resources.resizeDisconnected)
  await writeFile(output, JSON.stringify({ browser: browser.version(), cycles, heap, clicks }, null, 2) + "\n")
} finally {
  await browser.close()
}
