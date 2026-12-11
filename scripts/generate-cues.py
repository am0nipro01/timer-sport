"""Generate the original Interval Timer cues as 48 kHz mono PCM WAV files."""

import argparse
import math
from pathlib import Path
import struct
import wave

RATE = 48_000
PEAK = 22_900
ATTACK_MS = 4
RELEASE_MS = 16

# (duration ms, fundamental frequencies Hz). An empty chord is a real gap.
CUES = {
    "prep_countdown": [(88, (446,))],
    "work_started": [(61, (550,)), (12, ()), (108, (830,))],
    "work_countdown": [(70, (1050,))],
    "rest_started": [(75, (700,)), (12, ()), (113, (335,))],
    "rest_countdown": [(51, (490,)), (16, ()), (64, (740,))],
    "final_work_countdown": [(51, (1160, 520)), (19, ()), (70, (1160, 520))],
    "finished": [(74, (523,)), (14, ()), (74, (659,)), (14, ()), (194, (784, 1047))],
}


def tone(duration_ms, frequencies):
    frames = duration_ms * RATE // 1000
    attack = ATTACK_MS * RATE // 1000
    release = RELEASE_MS * RATE // 1000
    for frame in range(frames):
        envelope = min(1.0, frame / attack, (frames - 1 - frame) / release)
        time = frame / RATE
        value = sum(
            math.sin(math.tau * frequency * time)
            + 0.19 * math.sin(2 * math.tau * frequency * time)
            + 0.07 * math.sin(3 * math.tau * frequency * time)
            for frequency in frequencies
        )
        yield envelope * value


def generate(output):
    output.mkdir(parents=True, exist_ok=True)
    for name, notes in CUES.items():
        samples = [sample for duration, chord in notes for sample in tone(duration, chord)]
        gain = PEAK / max(map(abs, samples))
        pcm = struct.pack("<" + "h" * len(samples), *(round(gain * value) for value in samples))
        with wave.open(str(output / f"{name}.wav"), "wb") as target:
            target.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            target.writeframes(pcm)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "public/sounds")
    generate(parser.parse_args().output)
