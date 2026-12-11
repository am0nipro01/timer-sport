package org.example.intervaltimer.dev.runtime

import org.example.intervaltimer.dev.timer.CommandKind
import org.example.intervaltimer.dev.timer.CommandResult
import org.example.intervaltimer.dev.timer.Harness
import org.example.intervaltimer.dev.timer.MAX_SAFE_INTEGER
import org.example.intervaltimer.dev.timer.config
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class TimerWireTest {
    @Test
    fun acceptsOnlyFiniteSafeIntegerNumbers() {
        assertEquals(1L, safeInteger(1.0))
        assertEquals(MAX_SAFE_INTEGER, safeInteger(MAX_SAFE_INTEGER))
        for (invalid in listOf(1.5, Double.NaN, Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY, "1",
            Long.MAX_VALUE, MAX_SAFE_INTEGER + 1, JSONObject.NULL, true, null)) {
            assertNull(safeInteger(invalid))
        }
    }

    @Test
    fun strictTypesAndMissingFieldsAtBridge() {
        val valid = JSONObject("""{"authority":"app:1","sessionId":null,"observedRevision":0,
            "config":{"series":1,"work":{"hours":0,"minutes":0,"seconds":1},"rest":{"hours":0,"minutes":0,"seconds":0}}}""")
        val request = readTimerRequest(CommandKind.START, valid)!!
        assertEquals(5L, request.config!!.preparation.seconds)
        val config = valid.getJSONObject("config")
        config.put("preparation", JSONObject.NULL)
        assertNull(readTimerRequest(CommandKind.START, valid)?.config)
        config.remove("preparation")
        config.getJSONObject("work").put("seconds", "1")
        assertNull(readTimerRequest(CommandKind.START, valid)?.config)
        valid.remove("sessionId")
        assertNull(readTimerRequest(CommandKind.START, valid))
        valid.put("sessionId", MAX_SAFE_INTEGER + 1)
        assertNull(readTimerRequest(CommandKind.START, valid))
        valid.put("sessionId", JSONObject.NULL)
        valid.put("observedRevision", -1)
        assertNull(readTimerRequest(CommandKind.START, valid))
        assertNull(readTimerRequest(CommandKind.SKIP, valid))
    }

    @Test
    fun replyContainsFullSnapshotAndNullableFieldsRoundTrip() {
        val h = Harness()
        val encodedIdle = JSONObject(TimerPublication("app:0", 0, h.engine.getSnapshot()).toJson().toString())
        assertTrue(encodedIdle.has("failure") && encodedIdle.isNull("failure"))
        val idle = encodedIdle.getJSONObject("snapshot")
        assertTrue(idle.has("sessionId") && idle.isNull("sessionId"))
        assertTrue(idle.has("deadlineMs") && idle.isNull("deadlineMs"))
        val update = h.start(config(2, 0, 4, 2), 9)
        val reply = TimerReply(9, CommandResult.APPLIED, TimerPublication("app:1", 1, update.snapshot))
        val decoded = JSONObject(reply.toJson().toString())
        assertEquals(9L, decoded.getLong("commandId"))
        assertEquals("applied", decoded.getString("result"))
        val state = decoded.getJSONObject("state")
        assertEquals("app:1", state.getString("authority"))
        assertEquals(1L, state.getLong("sequence"))
        val snapshot = state.getJSONObject("snapshot")
        assertEquals(9L, snapshot.getLong("sessionId"))
        assertEquals(4_000L, snapshot.getLong("deadlineMs"))
        assertEquals(1_000L, snapshot.getLong("nextWakeAtMs"))
        assertEquals(3, snapshot.getJSONObject("plan").getJSONArray("phases").length())
        assertEquals("work", snapshot.getJSONObject("phase").getString("kind"))
        assertTrue(snapshot.getBoolean("canSkip"))
    }
}
