package org.example.intervaltimer.dev.timer

import org.example.intervaltimer.dev.runtime.readTimerConfig
import org.example.intervaltimer.dev.runtime.toJson
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.Parameterized

@RunWith(Parameterized::class)
class TemporalFixtureTest(private val id: String, private val fixture: JSONObject) {
    @Test
    fun matchesTheSharedContract() {
        var clock = 0L
        val engine = TimerEngine { clock }
        val config = readTimerConfig(fixture.getJSONObject("config"))
        val plan = createPlan(config)
        assertEquals(fixture.optJSONArray("plan")?.values(),
            plan?.phases?.map { it.toJson().row(fixtures.getJSONArray("planFields")) })
        val steps = fixture.getJSONArray("steps")
        for (index in 0 until steps.length()) {
            val step = steps.getJSONObject(index)
            clock = step.getLong("atMs")
            val command = step.optJSONObject("command")?.let { fields ->
                TimerCommand(
                    CommandKind.entries.firstOrNull { it.wire == fields.getString("type") },
                    fields.getLong("commandId"),
                    if (fields.isNull("sessionId")) null else fields.getLong("sessionId"),
                    fields.opt("observedRevision")?.let { (it as Number).toLong() },
                    fields.opt("observedPhaseIndex")?.let { (it as Number).toLong() },
                    config,
                )
            }
            val update = if (command == null) engine.refresh() else engine.dispatch(command)
            val snapshot = update.snapshot
            val expected = step.getJSONObject("expect")
            val context = "$id, étape ${index + 1} à $clock ms"
            assertEquals(context, expected.opt("result").normalized(), update.commandResult?.wire)
            val encoded = snapshot.toJson().put("phaseIndex", snapshot.phase?.index ?: JSONObject.NULL)
            assertEquals(context, expected.getJSONArray("snapshot").values(), encoded.row(fixtures.getJSONArray("snapshotFields")))
            assertEquals(context, expected.getJSONArray("transitions").values(), update.transitions.map { transition ->
                JSONObject().put("sessionId", transition.sessionId).put("atMs", transition.atMs)
                    .put("cause", transition.cause).put("status", transition.status.wire)
                    .put("phaseIndex", transition.phaseIndex ?: JSONObject.NULL)
                    .row(fixtures.getJSONArray("transitionFields"))
            })
            assertEquals(context, expected.getJSONArray("signals").values(), update.signals.map { signal ->
                JSONObject().put("id", signal.id).put("sessionId", signal.sessionId).put("revision", signal.revision)
                    .put("signalEpoch", signal.signalEpoch).put("phaseIndex", signal.phaseIndex)
                    .put("type", signal.type.wire).put("countdownSeconds", signal.countdownSeconds ?: JSONObject.NULL)
                    .put("scheduledAtMs", signal.scheduledAtMs).put("validForMs", signal.validForMs)
                    .row(fixtures.getJSONArray("signalFields"))
            })
            assertEquals(context, if (snapshot.sessionId == null) null else plan, snapshot.plan)
            snapshot.phase?.let { assertEquals(context, plan?.phases?.get(it.index), it) }
            assertSame(context, snapshot, engine.getSnapshot())
        }
    }

    companion object {
        private val fixtures = JSONObject(
            checkNotNull(TemporalFixtureTest::class.java.getResourceAsStream("/temporal-v1.json"))
                .bufferedReader().use { it.readText() },
        )

        @JvmStatic
        @Parameterized.Parameters(name = "{0}")
        fun cases(): List<Array<Any>> {
            assertEquals(1, fixtures.getInt("version"))
            val cases = fixtures.getJSONArray("cases")
            assertEquals(19, cases.length())
            return (0 until cases.length()).map {
                val value = cases.getJSONObject(it)
                arrayOf(value.getString("id"), value)
            }
        }
    }
}

private fun JSONObject.row(fields: JSONArray): List<Any?> =
    (0 until fields.length()).map { get(fields.getString(it)).normalized() }

private fun JSONArray.values(): List<Any?> = (0 until length()).map { get(it).normalized() }

private fun Any?.normalized(): Any? = when (this) {
    JSONObject.NULL -> null
    is Number -> toLong()
    is JSONArray -> values()
    else -> this
}
