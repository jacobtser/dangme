"""Prepare the TTS unit recordings: voice only, no noise, no silences.

Input is the cleaned unit set from the audio-engineering repo
(`dangme_tts/qa_gallery/static/` with `metadata.csv` and `wavs/`), plus the
original recordings, whose silent lead-in gives a measured noise profile.
Each unit is then:

1. band-limited to the voice (80 Hz - 7.2 kHz), removing rumble and hiss;
2. noise-reduced against the measured room noise (spectral gating);
3. trimmed to the voiced part (10 ms margin);
4. cleared of gaps inside the recording (pauses over 80 ms shortened to
   30 ms), so a syllable never breaks in the middle;
5. levelled to the same loudness, with a peak limit;
6. given 6 ms fades so joins never click.

Files are written under their original names (BA.wav, 10.wav, ...) so the
app's unit lookup does not change. A CSV report compares before and after.

Run (any Python with numpy, scipy, soundfile, noisereduce):

    python scripts/clean_tts_units.py --gallery <.../qa_gallery/static> \\
        --originals "<.../full tts recordings>" --out static/audio_files
"""

from __future__ import annotations

import argparse
import csv
import unicodedata
from pathlib import Path

import noisereduce as nr
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt

SR = 16000
FRAME = int(0.010 * SR)  # 10 ms analysis frames
TARGET_RMS_DB = -20.0
PEAK_LIMIT = 10 ** (-1.0 / 20)  # -1 dBFS
VOICE_BAND = butter(4, [80, 7200], btype="bandpass", fs=SR, output="sos")


def db(value: float) -> float:
    return 20 * np.log10(max(value, 1e-9))


def frame_rms(audio: np.ndarray) -> np.ndarray:
    count = max(1, len(audio) // FRAME)
    frames = audio[: count * FRAME].reshape(count, FRAME)
    return np.sqrt(np.mean(frames**2, axis=1) + 1e-12)


def noise_profile(originals: Path, limit: int = 300) -> np.ndarray:
    """Room noise: the first 60 ms of many original takes, joined."""
    pieces = []
    for path in sorted(originals.glob("*.wav"))[:limit]:
        audio, sr = sf.read(path, dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        if sr != SR or len(audio) < SR // 10:
            continue
        head = audio[: int(0.06 * SR)]
        if db(float(np.sqrt(np.mean(head**2)))) < -35:  # only quiet lead-ins
            pieces.append(head)
    return np.concatenate(pieces) if pieces else np.zeros(SR // 10, dtype=np.float32)


def voiced_mask(audio: np.ndarray) -> np.ndarray:
    rms = frame_rms(audio)
    threshold = max(db(float(rms.max())) - 35.0, -50.0)
    return np.array([db(float(v)) > threshold for v in rms])


def close_gaps(audio: np.ndarray, mask: np.ndarray, max_gap_frames: int = 8, keep_frames: int = 3) -> np.ndarray:
    """Shorten silences inside the take so the unit does not break apart."""
    keep = np.ones(len(mask), dtype=bool)
    i = 0
    while i < len(mask):
        if not mask[i]:
            j = i
            while j < len(mask) and not mask[j]:
                j += 1
            inner = i > 0 and j < len(mask)
            if inner and (j - i) > max_gap_frames:
                keep[i + keep_frames : j] = False
            i = j
        else:
            i += 1
    pieces = [audio[k * FRAME : (k + 1) * FRAME] for k in range(len(mask)) if keep[k]]
    tail = audio[len(mask) * FRAME :]
    return np.concatenate(pieces + [tail]) if pieces else audio


def clean(audio: np.ndarray, noise: np.ndarray) -> np.ndarray:
    audio = sosfiltfilt(VOICE_BAND, audio).astype(np.float32)
    audio = nr.reduce_noise(
        y=audio, sr=SR, y_noise=noise, stationary=True, prop_decrease=0.9, n_fft=512
    ).astype(np.float32)
    mask = voiced_mask(audio)
    if not mask.any():
        return audio
    first = max(0, int(np.argmax(mask)) - 1)
    last = len(mask) - int(np.argmax(mask[::-1]))
    audio = audio[first * FRAME : min(len(audio), (last + 1) * FRAME)]
    audio = close_gaps(audio, voiced_mask(audio))
    voiced = frame_rms(audio)
    loud = voiced[voiced >= np.percentile(voiced, 50)]
    gain = 10 ** ((TARGET_RMS_DB - db(float(np.mean(loud)))) / 20)
    audio = audio * gain
    peak = float(np.max(np.abs(audio)))
    if peak > PEAK_LIMIT:
        audio = audio * (PEAK_LIMIT / peak)
    fade = min(int(0.006 * SR), len(audio) // 4)
    if fade > 0:
        ramp = np.linspace(0.0, 1.0, fade, dtype=np.float32)
        audio[:fade] *= ramp
        audio[-fade:] *= ramp[::-1]
    return audio.astype(np.float32)


def noise_floor_db(audio: np.ndarray) -> float:
    rms = frame_rms(audio)
    return db(float(np.percentile(rms, 10)))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--gallery", required=True, type=Path)
    parser.add_argument("--originals", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--report", type=Path, default=Path("tts_clean_report.csv"))
    args = parser.parse_args()

    noise = noise_profile(args.originals)
    args.out.mkdir(parents=True, exist_ok=True)
    rows = []
    with open(args.gallery / "metadata.csv", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            source = args.gallery / row["audio"]
            # Spelling variants share one recording; each needs its own file.
            name = unicodedata.normalize("NFC", row["text"] + ".wav")
            audio, sr = sf.read(source, dtype="float32")
            if audio.ndim > 1:
                audio = audio.mean(axis=1)
            if sr != SR:
                raise SystemExit(f"{source}: expected {SR} Hz, got {sr}")
            cleaned = clean(audio, noise)
            sf.write(args.out / name, cleaned, SR, subtype="PCM_16")
            rows.append(
                {
                    "file": name,
                    "before_s": round(len(audio) / SR, 3),
                    "after_s": round(len(cleaned) / SR, 3),
                    "before_noise_db": round(noise_floor_db(audio), 1),
                    "after_noise_db": round(noise_floor_db(cleaned), 1),
                }
            )
    with open(args.report, "w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"{len(rows)} units written to {args.out}; report {args.report}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
