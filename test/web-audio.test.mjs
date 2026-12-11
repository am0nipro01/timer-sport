import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { URL } from "node:url"
import { CUE_FILES, WebCuePlayer, loadCueBuffers } from "../src/audio/web-audio.ts"
import { TimerEngine } from "../src/timer/timer.ts"

const second = { hours: 0, minutes: 0, seconds: 1 }
const config = { series: 1, preparation: second, work: second, rest: second }

function soundHarness() {
  let nowMs = 0
  const engine = new TimerEngine(() => nowMs)
  const observations = []
  const states = []

  class Context extends globalThis.EventTarget {
    state = "suspended"
    sources = []
    destination = {}
    currentTime = 0.125
    closes = 0
    beforeConnect = () => {}
    failStart = false
    failResume = false

    async resume() {
      if (this.failResume) throw new Error("Geste refusé")
      this.state = "running"
    }

    async close() {
      this.closes++
      this.state = "closed"
    }

    createBufferSource() {
      const beforeConnect = this.beforeConnect
      const failStart = this.failStart
      const source = {
        started: false, stopped: false, disconnected: false, onended: null,
        connect() { beforeConnect() },
        start() {
          if (failStart) throw new Error("Sortie indisponible")
          this.started = true
        },
        stop() { this.stopped = true },
        disconnect() { this.disconnected = true },
      }
      this.sources.push(source)
      return source
    }

    suspend() {
      this.state = "interrupted"
      this.dispatchEvent(new globalThis.Event("statechange"))
    }
  }

  const context = new Context()
  const player = new WebCuePlayer({
    nowMs: () => nowMs,
    buffers: new Map(Object.keys(CUE_FILES).map(type => [type, {}])),
    createContext: () => context,
    onPlayback: record => observations.push(record),
    onState: state => states.push(state),
  })
  const { snapshot, signals: [signal] } = engine.dispatch({
    type: "start", config, sessionId: null, commandId: 1, observedRevision: 0,
  })
  player.updateSnapshot(snapshot)
  return {
    signal, snapshot, context, player, observations, states,
    command(type) {
      const update = engine.dispatch({ type, commandId: 2, sessionId: 1 })
      player.updateSnapshot(update.snapshot)
      return update
    },
    refresh() {
      const update = engine.refresh()
      player.updateSnapshot(update.snapshot)
      return update
    },
    setTime(time) { nowMs = time },
  }
}

test("Préchargement des sept WAV et décodage de chacun avant disponibilité", async () => {
  const files = []
  const decoded = []
  const buffers = await loadCueBuffers("/test/", async url => {
    files.push(url)
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) }
  }, {
    async decodeAudioData(bytes) {
      decoded.push(bytes.byteLength)
      return {}
    },
  })
  assert.deepEqual(files, Object.values(CUE_FILES).map(file => "/test/sounds/" + file))
  assert.equal(decoded.length, 7)
  assert.equal(buffers.size, 7)
})

test("Préchargement remonte une erreur HTTP ou de décodage", async () => {
  const decoder = { async decodeAudioData() { throw new Error("WAV invalide") } }
  await assert.rejects(loadCueBuffers("/", async () => ({ ok: false, status: 404 }), decoder), /HTTP 404/)
  await assert.rejects(loadCueBuffers("/", async () => ({
    ok: true, arrayBuffer: async () => new ArrayBuffer(1),
  }), decoder), /décodage impossible/)
})

test("Chaque son livré est en PCM mono 48 kHz, court, unique et sans écrêtage", () => {
  const files = Object.values(CUE_FILES).map(file => readFileSync(new URL("../public/sounds/" + file, import.meta.url)))
  assert.equal(new Set(files.map(buffer => buffer.toString("base64"))).size, 7)
  for (const wav of files) {
    assert.equal(wav.toString("ascii", 0, 4), "RIFF")
    assert.equal(wav.toString("ascii", 8, 12), "WAVE")
    assert.equal(wav.readUInt16LE(20), 1)
    assert.equal(wav.readUInt16LE(22), 1)
    assert.equal(wav.readUInt32LE(24), 48_000)
    assert.equal(wav.readUInt16LE(34), 16)
    assert.equal(wav.readUInt32LE(40), wav.length - 44)
    assert.ok(wav.length > 44 && wav.length < 48_044)
    let peak = 0
    for (let offset = 44; offset < wav.length; offset += 2) {
      peak = Math.max(peak, Math.abs(wav.readInt16LE(offset)))
    }
    assert.ok(peak >= 16_384 && peak < 32_767)
    assert.equal(wav.readInt16LE(44), 0)
    assert.equal(wav.readInt16LE(wav.length - 2), 0)
  }
})

test("Un identifiant remis deux fois n'ouvre qu'une source dans la fenêtre inclusive", async () => {
  const h = soundHarness()
  assert.equal(await h.player.unlock(), true)
  h.setTime(250)
  h.player.play(h.signal)
  h.player.play(h.signal)
  assert.equal(h.context.sources.length, 1)
  assert.deepEqual(h.observations.map(item => item.result), ["submitted", "duplicate"])
})

test("Le repère expiré à 251 ms est rejeté avant et après connexion", async () => {
  const old = soundHarness()
  await old.player.unlock()
  old.setTime(251)
  old.player.play(old.signal)
  assert.equal(old.context.sources.length, 0)
  assert.equal(old.observations[0].result, "expired")

  const delayed = soundHarness()
  await delayed.player.unlock()
  delayed.context.beforeConnect = () => delayed.setTime(251)
  delayed.setTime(250)
  delayed.player.play(delayed.signal)
  assert.equal(delayed.context.sources[0].started, false)
  assert.equal(delayed.context.sources[0].disconnected, true)
  assert.equal(delayed.observations[0].result, "expired")
})

test("Une époque invalidée par la pause et une phase abandonnée n'ouvrent aucune source", async () => {
  const paused = soundHarness()
  await paused.player.unlock()
  paused.setTime(10)
  paused.command("pause")
  paused.player.play(paused.signal)
  assert.equal(paused.observations.at(-1).result, "invalidated")
  assert.equal(paused.context.sources.length, 0)

  const crossed = soundHarness()
  await crossed.player.unlock()
  crossed.setTime(1000)
  const entered = crossed.refresh().signals[0]
  crossed.setTime(2000)
  crossed.refresh()
  crossed.player.play({ ...entered, scheduledAtMs: 2000 })
  assert.equal(crossed.observations.at(-1).result, "invalidated")
  assert.equal(crossed.context.sources.length, 0)
})

test("Pause et arrêt immédiats annulent le nœud, détachent le listener et ferment le contexte", async () => {
  for (const action of ["pause", "confirmStop"]) {
    const h = soundHarness()
    await h.player.unlock()
    h.player.play(h.signal)
    const source = h.context.sources[0]
    h.setTime(15)
    h.command(action)
    assert.equal(source.stopped, true)
    assert.equal(source.disconnected, true)
    assert.equal(source.onended, null)
    assert.equal(h.context.closes, 1)
    assert.equal(h.observations.at(-1).result, "canceled")
    h.context.suspend()
    assert.equal(h.observations.length, 2)
    h.player.dispose()
    assert.equal(h.context.closes, 1)
  }
})

test("Une interruption annule la lecture, puis un geste permet un signal futur sans rejeu", async () => {
  const h = soundHarness()
  await h.player.unlock()
  h.player.play(h.signal)
  h.context.suspend()
  assert.equal(h.observations.at(-1).result, "canceled")
  assert.equal(h.states.at(-1), "interrupted")
  assert.equal(await h.player.unlock(), true)
  h.player.play(h.signal)
  h.setTime(1000)
  h.player.play(h.refresh().signals[0])
  assert.deepEqual(h.observations.map(item => item.result), ["submitted", "canceled", "duplicate", "submitted"])
})

test("Les erreurs de déverrouillage et de lecture sont observables sans rejouer le cue", async () => {
  const rejected = soundHarness()
  rejected.context.failResume = true
  assert.equal(await rejected.player.unlock(), false)
  assert.equal(rejected.states.at(-1), "error")
  rejected.player.play(rejected.signal)
  assert.equal(rejected.observations.at(-1).result, "unavailable")

  const h = soundHarness()
  await h.player.unlock()
  h.context.failStart = true
  h.player.play(h.signal)
  h.player.play(h.signal)
  assert.deepEqual(h.observations.map(item => item.result), ["error", "duplicate"])
  assert.equal(h.context.sources[0].disconnected, true)
})

test("Fin naturelle conserve l'alarme jusqu'à onended, puis ferme nœud et contexte", async () => {
  const h = soundHarness()
  await h.player.unlock()
  h.setTime(2000)
  const final = h.refresh().signals[0]
  h.player.play(final)
  h.player.finish()
  h.refresh()
  assert.equal(h.context.closes, 0)
  h.context.sources[0].onended()
  assert.equal(h.observations.at(-1).result, "ended")
  assert.equal(h.context.sources[0].disconnected, true)
  assert.equal(h.context.closes, 1)
})

test("Une fin expirée ferme le contexte sans alarme", async () => {
  const h = soundHarness()
  await h.player.unlock()
  h.setTime(2251)
  assert.deepEqual(h.refresh().signals, [])
  h.player.finish()
  assert.equal(h.context.sources.length, 0)
  assert.equal(h.context.closes, 1)
})
