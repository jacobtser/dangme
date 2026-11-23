"""Build a single combined ``NGMLÓBI.wav`` for the Dangme decimal marker
so that ``decimal_point_wavs()`` returns the word as one clip instead of
stitching the two separate NGMLÓ.wav + BÍ.wav recordings (which would
double the tone/syllable)."""
import os
import numpy as np
import soundfile as sf

AUDIO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "static", "audio_files")
# The parent directory referenced by routes.py ("routes.py", __file__ of that module).
ROUTES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
AUDIO_DIR_ROUTES = os.path.join(ROUTES_DIR, "static", "audio_files")
if not os.path.isdir(AUDIO_DIR_ROUTES):
    raise SystemExit("audio_files dir missing: %s" % AUDIO_DIR_ROUTES)

def find(name):
    name = name.replace(" ", "")
    for f in os.listdir(AUDIO_DIR_ROUTES):
        if f.lower() == name.lower():
            return os.path.join(AUDIO_DIR_ROUTES, f)
    t = name.replace(" ", "").replace("?", "")
    for f in os.listdir(AUDIO_DIR_ROUTES):
        base = os.path.splitext(f)[0]
        if base.lower() == t.lower():
            return os.path.join(AUDIO_DIR_ROUTES, f)
    return None

target = find("NGMLÓBI")
part_a = find("NGMLÓ")
part_b = find("BÍ")
print("part_a:", part_a)
print("part_b:", part_b)
if not (part_a and part_b):
    raise SystemExit("required parts not found")

with sf.SoundFile(part_a) as a, sf.SoundFile(part_b) as b:
    frames = np.concatenate([a.read(), b.read()])
    sr = int(a.samplerate)
    subtype = a.subtype

out = os.path.join(AUDIO_DIR_ROUTES, "NGMLÓBI.wav")
sf.write(out, frames, samplerate=sr, subtype=subtype)
print("wrote:", out)
