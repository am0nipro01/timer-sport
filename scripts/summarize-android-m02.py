"""Summarize locally captured IntervalM02 logcat rows without device or run identifiers."""

import argparse
from collections import Counter
import json
import math
from pathlib import Path
from statistics import median


def stats(values):
    values = sorted(values)
    if not values:
        return None
    return {
        "n": len(values),
        "min": values[0],
        "median": median(values),
        "p95": values[math.ceil(0.95 * len(values)) - 1],
        "max": values[-1],
    }


def read_runs(log):
    runs = {}
    for line in log.read_text(encoding="utf-8-sig", errors="replace").splitlines(keepends=True):
        if not line.startswith("run=") or not line.endswith("\n"):
            continue
        row = dict(part.split("=", 1) for part in line.split() if "=" in part)
        if row.get("run", "").isdigit() and "type" in row:
            runs.setdefault(row.pop("run"), []).append(row)
    return runs


def expected_timeline(preset, start):
    preparation, work, rest, series = (5, 30, 30, 61) if preset == "LONG" else (3, 1, 1, 60)
    ends, cues = [], {}
    at = start

    def phase(kind, duration, final=False):
        nonlocal at
        index = len(ends)
        if kind != "PREP":
            cues[f"{index}:{kind}_STARTED:0"] = at
        end = at + duration * 1000
        marker_type = f"{'FINAL_WORK' if final else kind}_COUNTDOWN"
        for remaining in range(min(3, duration - (kind != "PREP")), 0, -1):
            cues[f"{index}:{marker_type}:{remaining}"] = end - remaining * 1000
        ends.append(end)
        at = end

    phase("PREP", preparation)
    for count in range(1, series + 1):
        phase("WORK", work, count == series)
        if count < series:
            phase("REST", rest)
    cues[f"{len(ends) - 1}:FINISHED:0"] = at
    return ends, cues


def describe(rows):
    by_type = {}
    for row in rows:
        by_type.setdefault(row["type"], []).append(row)

    start = next(iter(by_type.get("start", [])), {})
    resources = next(iter(by_type.get("resources_released", [])), None)
    attachments = by_type.get("screen", [])
    all_transitions = by_type.get("transition", [])
    deadlines = [row for row in all_transitions if row["reason"] == "deadline"]
    begin = next((row for row in all_transitions if row["reason"] == "start"), None)
    natural = bool(deadlines and deadlines[-1]["state"] == "FINISHED")
    unshifted_timeline = not any(row["reason"] in ("pause", "resume") for row in all_transitions)
    expected_times, expected_cues = (
        expected_timeline(start["preset"], int(begin["planned"]))
        if begin and start.get("preset") in ("LONG", "SHORT") and unshifted_timeline else ([], {})
    )
    delivered = by_type.get("cue_delivered", [])
    submitted = by_type.get("source_submitted", [])
    discarded = by_type.get("cue_discarded", [])
    rejected = by_type.get("source_rejected", [])
    delivered_ids = {row["id"]: int(row["delivered"]) for row in delivered}
    submitted_ids = {row["id"] for row in submitted}
    battery = by_type.get("battery", [])
    wakeups = by_type.get("callback", [])
    timestamps = [int(row["planned"]) for row in deadlines]
    drift = [actual - expected for actual, expected in zip(timestamps, expected_times)]
    last_observed = max(
        (int(row["planned"]) for row in deadlines + delivered + discarded),
        default=None,
    )
    expected_prefix = {
        cue_id for cue_id, planned_ms in expected_cues.items()
        if natural or (last_observed is not None and planned_ms <= last_observed)
    }
    reasons = Counter(row["reason"] for row in discarded + rejected)
    locked_rows = [row for row in attachments if row["device_locked"] == "true" and row["interactive"] == "false"]
    locked_deadlines, pending_deadlines = [], []
    for row in rows:
        if row["type"] == "transition" and row["reason"] == "deadline":
            pending_deadlines.append(row)
        if row["type"] == "screen":
            if row["device_locked"] == "true" and row["interactive"] == "false":
                locked_deadlines.extend(pending_deadlines)
            pending_deadlines.clear()
    duration_ms = None
    if resources and begin:
        duration_ms = int(resources["at"]) - int(begin["planned"])

    return {
        "preset": start.get("preset"),
        "target_api": int(start["target"]) if "target" in start else None,
        "device_api": int(start["sdk"]) if "sdk" in start else None,
        "notification_permission": start.get("notifications") == "true" if start else None,
        "cpu_lock_option": start.get("cpu_option") == "true" if start else None,
        "natural_finish": natural,
        "run_observed_ms": duration_ms,
        "last_observed_plan_elapsed_ms": last_observed - int(begin["planned"]) if begin and last_observed else None,
        "planned_duration_ms": expected_times[-1] - int(begin["planned"]) if expected_times else None,
        "terminal_cleanup_observed": bool(resources),
        "cleanup_message": resources.get("message") if resources else None,
        "cpu_lock_reported_held_ms": int(resources["cpu_ms"]) if resources else None,
        "transition_count": len(deadlines),
        "transition_callback_ms": stats(int(row["callback"]) - int(row["planned"]) for row in deadlines),
        "transition_publication_ms": stats(int(row["published"]) - int(row["planned"]) for row in deadlines),
        "timeout_callback_ms": stats(int(row["callback"]) - int(row["wake"]) for row in wakeups),
        "elapsed_minus_uptime_change_ms": (
            int(wakeups[-1]["callback"]) - int(wakeups[-1]["uptime"])
            - int(wakeups[0]["callback"]) + int(wakeups[0]["uptime"]) if len(wakeups) >= 2 else None
        ),
        "locked_screen_samples": len(locked_rows),
        "interactive_screen_samples": sum(row["interactive"] == "true" for row in attachments),
        "idle_screen_samples": sum(row["idle"] == "true" for row in attachments),
        "locked_transition_callback_ms": stats(
            int(row["callback"]) - int(row["planned"]) for row in locked_deadlines
        ),
        "max_model_drift_ms": max(map(abs, drift)) if drift else None,
        "final_model_drift_ms": drift[-1] if drift and natural and len(timestamps) == len(expected_times) else None,
        "delivery_ms": stats(int(row["delivered"]) - int(row["planned"]) for row in delivered),
        "soundpool_call_ms": stats(int(row["call"]) - int(row["planned"]) for row in submitted),
        "soundpool_accept_ms": stats(int(row["accepted"]) - int(row["planned"]) for row in submitted),
        "delivery_to_soundpool_ms": stats(int(row["call"]) - delivered_ids[row["id"]]
            for row in submitted if row["id"] in delivered_ids),
        "signals": {
            "expected_without_controls": len(expected_cues) or None,
            "expected_through_last_observed_event": len(expected_prefix) if expected_cues else None,
            "emitted": len(delivered),
            "soundpool_accepted": len(submitted),
            "missing_deliveries": len(expected_prefix - delivered_ids.keys()) if expected_cues else None,
            "missing_from_soundpool": len(expected_prefix - submitted_ids) if expected_cues else None,
            "duplicate_deliveries": len(delivered) - len(delivered_ids),
            "duplicate_submissions": len(submitted) - len(submitted_ids),
            "expired": reasons.get("expired", 0),
            "other_reasons": {reason: count for reason, count in reasons.items() if reason != "expired"},
        },
        "focus": {
            "granted": sum(row["result"] == "1" for row in by_type.get("focus_request", [])),
            "refused": sum(row["result"] != "1" for row in by_type.get("focus_request", [])),
            "released": len(by_type.get("focus_released", [])),
            "losses": len(by_type.get("focus_loss", [])),
        },
        "audio_resources_released": bool(by_type.get("audio_released")),
        "controls": [row["reason"] for row in all_transitions if row["reason"] in ("pause", "resume", "stop")],
        "battery": [{key: value for key, value in row.items() if key not in ("type", "at")} for row in battery],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", type=Path)
    parser.add_argument("--run", help="Run identifier from the local trace. Default is all runs.")
    parser.add_argument("--condition", help="Optional test condition to include alongside an individual run.")
    args = parser.parse_args()
    runs = read_runs(args.log)
    if args.run is not None:
        if args.run not in runs:
            parser.error("Identifiant de séance absent du journal")
        result = describe(runs[args.run])
        if args.condition:
            result = {"condition": args.condition, **result}
    else:
        if not runs:
            parser.error("Aucune trace IntervalM02")
        result = [describe(rows) for rows in runs.values()]
    print(json.dumps(result, ensure_ascii=False, indent=2))
