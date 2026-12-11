package org.example.intervaltimer.dev.runtime

import org.example.intervaltimer.dev.timer.CommandKind
import org.example.intervaltimer.dev.timer.DurationInput
import org.example.intervaltimer.dev.timer.MAX_SAFE_INTEGER
import org.example.intervaltimer.dev.timer.Phase
import org.example.intervaltimer.dev.timer.TimerConfig
import org.example.intervaltimer.dev.timer.TimerSnapshot
import org.json.JSONArray
import org.json.JSONObject

internal fun safeInteger(value: Any?): Long? {
    val number = (value as? Number)?.toDouble() ?: return null
    if (!number.isFinite() || number !in -MAX_SAFE_INTEGER.toDouble()..MAX_SAFE_INTEGER.toDouble()) return null
    return number.toLong().takeIf { it.toDouble() == number }
}

private fun readDuration(input: Any?): DurationInput? {
    val fields = input as? JSONObject ?: return null
    return DurationInput(
        safeInteger(fields.opt("hours")) ?: return null,
        safeInteger(fields.opt("minutes")) ?: return null,
        safeInteger(fields.opt("seconds")) ?: return null,
    )
}

internal fun readTimerConfig(input: Any?): TimerConfig? {
    val fields = input as? JSONObject ?: return null
    val series = safeInteger(fields.opt("series")) ?: return null
    val work = readDuration(fields.opt("work")) ?: return null
    val rest = readDuration(fields.opt("rest")) ?: return null
    return if (fields.has("preparation")) {
        TimerConfig(series, work, rest, readDuration(fields.opt("preparation")) ?: return null)
    } else {
        TimerConfig(series, work, rest)
    }
}

internal fun readTimerRequest(kind: CommandKind, fields: JSONObject): TimerRequest? {
    val authority = (fields.opt("authority") as? String)?.takeIf { it.length in 1..64 } ?: return null
    val sessionId = if (fields.has("sessionId") && fields.isNull("sessionId")) null
        else safeInteger(fields.opt("sessionId"))?.takeIf { it > 0 } ?: return null
    val revision = if (kind == CommandKind.START) {
        safeInteger(fields.opt("observedRevision"))?.takeIf { it >= 0 } ?: return null
    } else null
    val phase = if (kind == CommandKind.SKIP) {
        safeInteger(fields.opt("observedPhaseIndex"))?.takeIf { it >= 0 } ?: return null
    } else null
    return TimerRequest(authority, sessionId, kind, revision, phase, readTimerConfig(fields.opt("config")))
}

internal fun Phase.toJson() = JSONObject()
    .put("index", index)
    .put("kind", kind.status.wire)
    .put("series", series)
    .put("startsAtMs", startsAtMs)
    .put("durationMs", durationMs)

internal fun TimerSnapshot.toJson(): JSONObject {
    val encodedPlan = plan?.let {
        JSONObject().put("series", it.series).put("plannedMs", it.plannedMs)
            .put("phases", JSONArray(it.phases.map(Phase::toJson)))
    }
    return JSONObject()
        .put("sessionId", sessionId ?: JSONObject.NULL)
        .put("revision", revision)
        .put("signalEpoch", signalEpoch)
        .put("status", status.wire)
        .put("plan", encodedPlan ?: JSONObject.NULL)
        .put("phase", phase?.toJson() ?: JSONObject.NULL)
        .put("phaseRemainingMs", phaseRemainingMs)
        .put("phaseRemainingSeconds", phaseRemainingSeconds)
        .put("plannedMs", plannedMs)
        .put("elapsedActiveMs", elapsedActiveMs)
        .put("skippedMs", skippedMs)
        .put("remainingMs", remainingMs)
        .put("remainingSeconds", remainingSeconds)
        .put("progressMs", progressMs)
        .put("deadlineMs", deadlineMs ?: JSONObject.NULL)
        .put("nextWakeAtMs", nextWakeAtMs ?: JSONObject.NULL)
        .put("canSkip", canSkip)
}

internal fun TimerPublication.toJson() = JSONObject()
    .put("authority", authority)
    .put("sequence", sequence)
    .put("snapshot", snapshot.toJson())
    .put("failure", failure ?: JSONObject.NULL)

internal fun TimerReply.toJson() = JSONObject()
    .put("commandId", commandId)
    .put("result", result.wire)
    .put("state", state.toJson())
