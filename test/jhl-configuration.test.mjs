import test from "node:test"
import assert from "node:assert/strict"
import { asTimerConfig, clockText, defaultConfiguration, readConfiguration, toDraft, validateDraft } from "../src/jhl/configuration.ts"
import { dictionary, spokenDuration, translator } from "../src/jhl/translations.ts"

test("JHL réutilise le plan M01 et prépare cinq secondes une seule fois", () => {
  const { config, plan } = validateDraft(toDraft(defaultConfiguration))
  assert.equal(plan.plannedMs, 1_865_000)
  assert.equal(clockText(plan.plannedMs / 1000), "31:05")
  assert.equal(plan.phases.filter(phase => phase.kind === "preparation").length, 1)
  assert.equal(plan.phases[0].durationMs, 5000)
  assert.equal(plan.phases.at(-1).kind, "work")
  assert.equal(asTimerConfig(config).preparation.seconds, 5)
})

test("Le stockage ignore toute ancienne préparation et vérifie le plafond avec les cinq secondes", () => {
  const config = {
    series: 1,
    work: { hours: 23, minutes: 59, seconds: 55 },
    rest: { hours: 0, minutes: 0, seconds: 0 },
  }
  assert.deepEqual(readConfiguration({ ...config, preparation: { hours: 7, minutes: 0, seconds: 0 } }), config)
  const { plan } = validateDraft(toDraft(config))
  assert.equal(plan.plannedMs, 86_400_000)
  assert.equal(clockText(plan.plannedMs / 1000), "24:00:00")
  assert.equal(readConfiguration({ ...config, work: { ...config.work, seconds: 56 } }), undefined)
  assert.equal(readConfiguration({ ...config, work: config.rest }), undefined)
  assert.equal(readConfiguration({ ...config, series: 100 }), undefined)
})

test("Les dictionnaires FR, EN et ES ont les mêmes clés et variables", () => {
  const tokens = value => Array.from(value.matchAll(/\{(\w+)\}/g), match => match[1]).sort()
  for (const [locale, messages] of Object.entries(dictionary)) {
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(dictionary.fr).sort(), locale)
    for (const [key, value] of Object.entries(messages)) {
      assert.ok(value.trim().length > 0, locale + " " + key)
      assert.deepEqual(tokens(value), tokens(dictionary.fr[key]), locale + " " + key)
    }
  }
  assert.equal(translator("es")("currentSeries", { current: 2, count: 8 }), "Serie 2 de 8")
  assert.equal(spokenDuration(1865, "fr").replace(/\s/g, " "), "31 minutes et 5 secondes")
})
