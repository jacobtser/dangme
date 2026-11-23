#!/usr/bin/env python3
"""Regenerate the native-only source ZIP with the v1.4 Android sources.

Keeps the iOS/Windows entries from the published v1.3 package, replaces every
``android/`` entry with the current working-tree sources, and adds the v1.4
APK checksum. Standard library only.
"""

from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent.parent
ZIP = ROOT / "public" / "download" / "dangme-native-keyboards.zip"
TMP = ZIP.with_suffix(".v14.tmp.zip")
ANDROID = ROOT / "native-keyboard" / "android"
SHA = ROOT / "public" / "download" / "DangmeKeyboard-1.4.apk.sha256"

with zipfile.ZipFile(ZIP, "r") as old:
    entries = {info.filename: old.read(info.filename) for info in old.infolist()}

for name in [name for name in entries if name.startswith("android/")]:
    del entries[name]

skip_parts = {"assets", "classes", "dex", "gen", "apk-assets"}
for path in ANDROID.rglob("*"):
    if not path.is_file():
        continue
    rel = path.relative_to(ANDROID)
    if any(part in skip_parts for part in rel.parts):
        continue
    if path.suffix.lower() in {".apk", ".zip", ".idsig", ".class", ".dex"}:
        continue
    entries["android/" + rel.as_posix()] = path.read_bytes()

entries["DangmeKeyboard-1.4.apk.sha256"] = SHA.read_bytes()

with zipfile.ZipFile(TMP, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as new:
    for name in sorted(entries):
        new.writestr(name, entries[name])

TMP.replace(ZIP)
print(f"Updated {ZIP.relative_to(ROOT).as_posix()} with {len(entries)} entries")
