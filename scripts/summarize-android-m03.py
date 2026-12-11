"""Summarize an uncontrolled M03 session (including a stopped prefix) from local IntervalM03 logcat rows."""

import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
from statistics import median


def stats(values):
    ordered = sorted(values)
    count = len(ordered)
    return {
        "n": count,
        "min": ordered[0],
        "median": median(ordered),
        "p95": ordered[(95 * count + 99) // 100 - 1],
        "max": ordered[-1],
    } if count else None


def read_session(path, session):
    groups = defaultdict(list)
    for line in path.read_text(encoding="utf-8-sig", errors="replace").splitlines():
        if line.startswith(f"session={session} "):
            row = dict(part.split("=", 1) for part in line.split() if "=" in part)
            groups[row["type"]].append(row)
    if len(groups["foreground"]) != 1:
        raise ValueError("Capturer le journal d’un seul processus avec adb logcat --pid.")
    return groups


def expected_schedule(params, start, session):
    series, preparation, work, rest = params
    phases = [("prep", preparation)] if preparation else []
    for round_number in range(1, series + 1):
        phases.append(("work", work))
        if round_number < series and rest:
            phases.append(("rest", rest))

    deadlines, cues = [], {}
    at = start
    for index, (kind, seconds) in enumerate(phases):
        cue_prefix = f"{session}:{index}:"
        if kind != "prep":
            cues[f"{cue_prefix}{kind}Started:0"] = at
        at += 1000 * seconds
        deadlines.append(at)
        countdown = "finalWork" if index == len(phases) - 1 else kind
        for remaining in range(min(3, seconds - (kind != "prep")), 0, -1):
            cues[f"{cue_prefix}{countdown}Countdown:{remaining}"] = at - 1000 * remaining

    cues[f"{session}:{len(phases) - 1}:finished:0"] = at
    return deadlines, cues


def describe(rows, params, session):
    transitions = rows["transition"]
    initial = next(row for row in transitions if row["reason"] == "start")
    deadlines = [row for row in transitions if row["reason"] == "deadline"]
    expected, cues = expected_schedule(params, int(initial["planned"]), session)
    if any(row["reason"] not in ("start", "deadline", "confirmStop") for row in transitions):
        raise ValueError("Cette synthèse attend une séance sans pause, reprise ni saut.")

    natural = bool(deadlines and deadlines[-1]["state"] == "finished")
    stop = next((row for row in transitions if row["reason"] == "confirmStop"), None)
    observed_until = expected[-1] if natural else int(stop["planned"]) - 1 if stop else None
    expected_prefix = {key for key, at in cues.items() if observed_until is not None and at <= observed_until}
    locked = [row for row in deadlines if row["interactive"] == "false" and row["device_locked"] == "true"]
    wakeups = rows["callback"]
    offsets = [int(row["elapsed_minus_uptime"]) for row in wakeups]
    delivered = Counter(row["id"] for row in rows["cue_delivered"])
    submitted = Counter(row["id"] for row in rows["source_submitted"])
    discarded = rows["cue_discarded"] + rows["source_rejected"]
    reasons = Counter(row["reason"] for row in discarded)
    cleanup = rows["resources_released"]

    def lag(entries, field):
        return stats(int(row[field]) - int(row["planned"]) for row in entries)

    def battery(row):
        return {
            "stage": row["stage"], "level_percent": int(row["level"]),
            "plugged": int(row["plugged"]), "temperature_c": int(row["temperature_tenths"]) / 10,
            "charge_uah": int(row["charge_uah"]), "power_saver": row["saver"] == "true",
        }

    return {
        "config": dict(zip(("series", "preparation_s", "work_s", "rest_s"), params)),
        "natural_finish": natural,
        "elapsed_at_confirmed_stop_ms": int(stop["planned"]) - int(initial["planned"]) if stop else None,
        "cpu_lock_option": rows["foreground"][0]["cpu_option"] == "true",
        "notifications_enabled": rows["foreground"][0]["notifications"] == "true",
        "transitions_expected": len(expected),
        "transition_callback_ms": lag(deadlines, "callback"),
        "transition_publication_ms": lag(deadlines, "published"),
        "locked_transition_publication_ms": lag(locked, "published"),
        "max_model_drift_ms": max((abs(int(row["planned"]) - at) for at, row in zip(expected, deadlines)), default=None),
        "elapsed_minus_uptime_change_ms": offsets[-1] - offsets[0] if len(offsets) >= 2 else None,
        "signal_delivery_ms": lag(rows["cue_delivered"], "delivered"),
        "soundpool_call_ms": lag(rows["source_submitted"], "call"),
        "signals": {
            "expected": len(cues),
            "expected_through_observation": len(expected_prefix) if observed_until is not None else None,
            "delivered": delivered.total(), "soundpool_accepted": submitted.total(),
            "missing_deliveries": len(expected_prefix - delivered.keys()) if observed_until is not None else None,
            "missing_submissions": len(expected_prefix - submitted.keys()) if observed_until is not None else None,
            "unexpected_deliveries": len(delivered.keys() - cues.keys()),
            "duplicate_deliveries": delivered.total() - len(delivered),
            "duplicate_submissions": submitted.total() - len(submitted),
            "expired": reasons["expired"], "other_discards": {name: n for name, n in reasons.items() if name != "expired"},
        },
        "focus": {"granted": len(rows["focus_granted"]), "released": len(rows["focus_released"]),
                  "lost": len(rows["focus_loss"]), "refused": reasons["focus_refused"]},
        "cpu_lock_ms": int(cleanup[0]["cpu_ms"]) if cleanup else None,
        "resources_released": bool(cleanup),
        "audio_released": bool(rows["audio_released"]),
        "battery": [battery(row) for row in rows["battery"]],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", type=Path)
    parser.add_argument("session", type=int)
    parser.add_argument("--config", type=int, nargs=4, default=(60, 3, 1, 1),
                        metavar=("SERIES", "PREP_SECONDS", "WORK_SECONDS", "REST_SECONDS"))
    args = parser.parse_args()
    print(json.dumps(describe(read_session(args.log, args.session), args.config, args.session), indent=2))


if __name__ == "__main__":
    main()
