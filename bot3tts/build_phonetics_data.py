#!/usr/bin/env python3
"""Build the Study phonetics chart from ``Dangme Phonetics.xlsx``.

The workbook's **Layman** sheet is the teaching chart: 30 onsets (18 single
consonants + 12 digraphs/trigraphs) crossed with 48 vowel spellings.  The
neighbouring "Programmer" sheet deliberately drops the low-tone duplicates,
so it is *not* the sheet the Study page should teach from.

Run from the project root:

    py -3.9 build_phonetics_data.py

The generated JSON is committed so the Next.js app does not need openpyxl at
build or runtime.  ``tests/test_phonetics_data.py`` checks the committed copy
against the workbook and against the recorded audio corpus.
"""

from __future__ import annotations

import argparse
import json
import re
import unicodedata
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
DEFAULT_XLSX = ROOT / "Dangme Phonetics.xlsx"
ROOT_OUT = ROOT / "data" / "phonetics_layman.json"
WEB_OUT = ROOT / "bot11-web" / "lib" / "phoneticsLayman.json"

FAMILY_META = {
    "A": ("a", "A", "Open central vowel"),
    "E": ("e", "E", "Front vowel"),
    "Ɛ": ("epsilon", "Ɛ", "Open front vowel"),
    "I": ("i", "I", "High front vowel"),
    "O": ("o", "O", "Back vowel"),
    "Ɔ": ("open-o", "Ɔ", "Open back vowel"),
    "U": ("u", "U", "High back vowel"),
}

# Plain vowels and their low-tone (grave) spellings are the same sound.  This
# mirrors the KEY sheet and lets us compare the chart with the audio corpus.
def sound_key(value: str) -> str:
    nfd = unicodedata.normalize("NFD", value)
    without_grave = "".join(ch for ch in nfd if ch != "\u0300")
    return unicodedata.normalize("NFC", without_grave).casefold()


def clean(value) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def base_letter(value: str) -> str:
    """Return the first base character of a vowel spelling (A, Ɛ, Ɔ, ...)."""
    decomposed = unicodedata.normalize("NFD", value)
    return decomposed[0].upper() if decomposed else ""


def build_payload(xlsx_path: Path) -> dict:
    workbook = load_workbook(xlsx_path, data_only=True, read_only=True)
    if "Layman" not in workbook.sheetnames:
        raise SystemExit(f"{xlsx_path} has no sheet named 'Layman'")

    sheet = workbook["Layman"]
    rows = [tuple(row) for row in sheet.iter_rows(values_only=True)]
    if not rows:
        raise SystemExit("The Layman sheet is empty")

    header = [clean(value) for value in rows[0][1:]]
    if not header or any(not value for value in header):
        raise SystemExit("The Layman header contains blank vowel columns")

    families: list[dict] = []
    start = 0
    for index in range(1, len(header) + 1):
        if index < len(header) and base_letter(header[index]) == base_letter(header[start]):
            continue
        base = base_letter(header[start])
        if base not in FAMILY_META:
            raise SystemExit(f"Unknown vowel family {base!r} in column {start + 2}")
        family_id, label, description = FAMILY_META[base]
        families.append(
            {
                "id": family_id,
                "label": label,
                "description": description,
                "start": start,
                "end": index,
                "columns": header[start:index],
            }
        )
        start = index

    if len(families) != len(FAMILY_META):
        raise SystemExit(f"Expected {len(FAMILY_META)} vowel families, found {len(families)}")

    data_rows: list[dict] = []
    for raw_row in rows[1:]:
        if not any(clean(value) for value in raw_row):
            continue
        onset = clean(raw_row[0])
        if not onset:
            continue
        cells = [clean(value) for value in raw_row[1 : len(header) + 1]]
        if len(cells) != len(header) or any(not value for value in cells):
            raise SystemExit(f"Onset row {onset!r} does not have {len(header)} syllables")
        wrong = [value for value in cells if not value.upper().startswith(onset.upper())]
        if wrong:
            raise SystemExit(f"Onset row {onset!r} contains mismatched syllables: {wrong[:3]}")
        data_rows.append(
            {
                "onset": onset,
                "group": "single" if len(onset) == 1 else "cluster",
                "cells": cells,
            }
        )

    if len(data_rows) != 30:
        raise SystemExit(f"Expected 30 onsets, found {len(data_rows)}")

    syllables = [value for row in data_rows for value in row["cells"]]
    if len(syllables) != len(data_rows) * len(header):
        raise SystemExit("Syllable count does not match the grid")
    unique_sounds = len({sound_key(value) for value in syllables})

    return {
        "source": "Dangme Phonetics.xlsx",
        "sheet": "Layman",
        "description": (
            "Complete Dangme syllable chart from the Layman sheet: 30 onsets "
            "crossed with 48 vowel spellings. Plain and low-tone spellings "
            "share one sound, as shown on the KEY sheet."
        ),
        "counts": {
            "onsets": len(data_rows),
            "single_onsets": sum(1 for row in data_rows if row["group"] == "single"),
            "cluster_onsets": sum(1 for row in data_rows if row["group"] == "cluster"),
            "vowel_spellings": len(header),
            "syllables": len(syllables),
            "unique_sounds": unique_sounds,
        },
        "families": families,
        "rows": data_rows,
    }


def write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2, sort_keys=False) + "\n",
        encoding="utf-8",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--xlsx", type=Path, default=DEFAULT_XLSX)
    parser.add_argument("--root-out", type=Path, default=ROOT_OUT)
    parser.add_argument("--web-out", type=Path, default=WEB_OUT)
    args = parser.parse_args()

    payload = build_payload(args.xlsx)
    write_json(args.root_out, payload)
    write_json(args.web_out, payload)
    counts = payload["counts"]
    print(
        "Wrote {onsets} onsets x {vowel_spellings} vowel spellings = "
        "{syllables} syllables ({unique_sounds} unique sounds)".format(**counts)
    )
    print(f"  {args.root_out}")
    print(f"  {args.web_out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
