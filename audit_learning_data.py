#!/usr/bin/env python3
"""Audit the categorized picture-noun learning dataset.

Run from the repo root with the app's Python::

    py -3.9 audit_learning_data.py

The checks cover the public study/picture data only:

* every noun has a Dangme and English label, with no duplicate pair;
* every noun still resolves to an image in its category folder;
* the generated per-category JSON files match the master file;
* the category labels shown in the UI are the consistent display labels;
* the known category corrections stay corrected (for example, no animal
  names in the plant category).

Exit code 0 means all checks passed. Orphan image files are reported as
warnings because they do not affect the playable dataset.
"""

from __future__ import annotations

import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(ROOT, "static", "game_images", "NOUNS CATEGORIZED")
MASTER = os.path.join(BASE, "nouns_categorized.json")
sys.path.insert(0, ROOT)

from game_picture import CATEGORY_DISPLAY_LABELS, CategorizedPictureGame  # noqa: E402

CATEGORY_FILES = {
    "ANIMALS (MAMMALS)": "animals_mammals.json",
    "BIRDS": "birds.json",
    "BODY PARTS": "body_parts.json",
    "DISEASES AND MEDICAL CONDITIONS": "diseases_and_medical_conditions.json",
    "FISHES AND SEA CREATURES": "fishes_and_sea_creatures.json",
    "FOOD AND DRINK": "food_and_drink.json",
    "INSECTS AND ARACHNIDS": "insects_and_arachnids.json",
    "NATURE AND ELEMENTS": "nature_and_elements.json",
    "OBJECTS AND TOOLS": "objects_and_tools.json",
    "OTHER": "other.json",
    "PEOPLE AND ROLES": "people_and_roles.json",
    "PLACES AND BUILDINGS": "places_and_buildings.json",
    "PLANTS": "plants.json",
    "REPTILES AND AMPHIBIANS": "reptiles_and_amphibians.json",
}

# A representative set of corrections made in this pass. These are the
# regressions most likely to creep back in through a future data rebuild.
KNOWN_CATEGORY_FIXES = {
    "spotted grass mouse": "ANIMALS (MAMMALS)",
    "male grasscutter": "ANIMALS (MAMMALS)",
    "grasscutter": "ANIMALS (MAMMALS)",
    "orange-headed squirrel": "ANIMALS (MAMMALS)",
    "jackal": "ANIMALS (MAMMALS)",
    "grey plantain eater": "BIRDS",
    "blue plantain eater": "BIRDS",
    "turtledove": "BIRDS",
    "silk cotton tree bug": "INSECTS AND ARACHNIDS",
    "cotton stainer": "INSECTS AND ARACHNIDS",
    "grain weevil": "INSECTS AND ARACHNIDS",
    "palm tree beetle": "INSECTS AND ARACHNIDS",
    "green grasshopper": "INSECTS AND ARACHNIDS",
    "large grasshopper": "INSECTS AND ARACHNIDS",
    "grasshopper": "INSECTS AND ARACHNIDS",
    "blister beetle": "INSECTS AND ARACHNIDS",
    "orange-spotted sea perch": "FISHES AND SEA CREATURES",
    "Caribbean Spiny Lobster": "FISHES AND SEA CREATURES",
    "Caribbean Reef Shark": "FISHES AND SEA CREATURES",
    "Lemon Shark": "FISHES AND SEA CREATURES",
    "Mangrove Crab": "FISHES AND SEA CREATURES",
    "Cassava Fish (False Cod)": "FISHES AND SEA CREATURES",
    "bagre": "FISHES AND SEA CREATURES",
    "Spot": "FISHES AND SEA CREATURES",
    "squeaker": "FISHES AND SEA CREATURES",
    "Sharp-Nosed Grass Frog": "REPTILES AND AMPHIBIANS",
    "imported pigs' feet packed in brine": "FOOD AND DRINK",
    "shea butter tree": "PLANTS",
    "palm frond": "PLANTS",
    "palm tree inflorescence": "PLANTS",
    "shady tree": "PLANTS",
    "bath sponge vine": "PLANTS",
    "chewing sponge": "PLANTS",
    "stonebreaker": "PLANTS",
    "vegetables": "PLANTS",
    "drummer": "PEOPLE AND ROLES",
    "cooking pot": "OBJECTS AND TOOLS",
    "oil can": "OBJECTS AND TOOLS",
    "corrugated iron sheet": "OBJECTS AND TOOLS",
    "pair of shorts": "OBJECTS AND TOOLS",
    "sandals": "OBJECTS AND TOOLS",
    "flashlight": "OBJECTS AND TOOLS",
    "shadow": "NATURE AND ELEMENTS",
}

# Labels that were cleaned because they still contained a leading Dangme word.
OLD_LABELS = {
    "he lohwe cattle egret",
    "ngūa blackcap babbler",
    "si mi sole of foot",
    "kūtū pyralid moth",
    "sātsō cradle",
    "gā bracelet",
    "mī oglé brown water snake",
    "a wì green crab",
    "a tí African snakehead",
    "a tí snakehead",
    "tıa sea bream",
    "tso date palm",
    "-kòfıã́ large-leaved pycnocoma",
}

PLANT_OUTLIERS = re.compile(
    r"\b(mouse|grasscutter|squirrel|silk cotton tree bug|plantain eater|stainer|"
    r"weevil|perch|lobster|shark|crab|cassava fish|fish|frog|grasshopper|beetle)\b",
    re.IGNORECASE,
)


def load_json(path):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def audit(verbose=True):
    failures = []
    warnings = []

    def passed(message):
        if verbose:
            print(f"[PASS] {message}")

    def failed(message):
        failures.append(message)
        if verbose:
            print(f"[FAIL] {message}")

    def warned(message):
        warnings.append(message)
        if verbose:
            print(f"[WARN] {message}")

    if not os.path.isfile(MASTER):
        failed(f"master file is missing: {MASTER}")
        return failures, warnings

    try:
        master = load_json(MASTER)
    except (OSError, ValueError) as error:
        failed(f"master file is not valid JSON: {error}")
        return failures, warnings

    if set(master) != set(CATEGORY_FILES):
        failed(
            "category set does not match the expected categories "
            f"(missing={sorted(set(CATEGORY_FILES) - set(master))}, "
            f"extra={sorted(set(master) - set(CATEGORY_FILES))})"
        )
    else:
        passed(f"categories: {len(master)}")

    total = 0
    seen = set()
    for label, items in master.items():
        if not items:
            failed(f"{label}: category is empty")
        for entry in items:
            total += 1
            dangme = (entry.get("dangme") or "").strip()
            english = (entry.get("english") or "").strip()
            if not dangme or not english:
                failed(f"{label}: entry has an empty label: {entry!r}")
                continue
            pair = (dangme.lower(), english.lower())
            if pair in seen:
                failed(f"{label}: duplicate noun pair {pair!r}")
            seen.add(pair)
            if english in OLD_LABELS:
                failed(f"{label}: uncleaned English label {english!r}")
    if not failures:
        passed(f"entries: {total} non-empty unique noun pairs")

    # Known semantic corrections.
    by_english = {}
    for label, items in master.items():
        for entry in items:
            by_english.setdefault(entry.get("english", ""), []).append(label)
    for english, expected in KNOWN_CATEGORY_FIXES.items():
        labels = by_english.get(english)
        if not labels:
            failed(f"expected noun is missing: {english!r}")
        elif any(label != expected for label in labels):
            failed(f"{english!r} should be in {expected}, found in {labels}")
    if not any(message.startswith("expected noun") or "should be in" in message for message in failures):
        passed(f"known category corrections: {len(KNOWN_CATEGORY_FIXES)} checked")

    # General guard: no animal labels left in the plant category.
    for entry in master.get("PLANTS", []):
        english = entry.get("english", "")
        if PLANT_OUTLIERS.search(english):
            failed(f"PLANTS: animal label still present: {english!r}")

    # Image resolution through the same matcher the app uses.
    try:
        game = CategorizedPictureGame(BASE)
    except Exception as error:  # noqa: BLE001 - report as an audit failure
        failed(f"could not load the picture game: {error}")
        return failures, warnings

    if len(game.all_entries) != total:
        failed(f"playable nouns ({len(game.all_entries)}) != master nouns ({total})")
    else:
        passed(f"images: {len(game.all_entries)}/{total} nouns resolve to an image")

    for label in master:
        slug = game._slugify(label)
        playable = {(e["dangme"], e["english"]) for e in game.entries.get(slug, [])}
        for entry in master[label]:
            key = (entry.get("dangme", "").strip(), entry.get("english", "").strip())
            if key not in playable:
                failed(f"{label}: no image for {key!r}")

    # Display labels are consistent and not left in raw ALL CAPS form.
    expected_labels = set(CATEGORY_DISPLAY_LABELS.values())
    actual_labels = {cat["label"] for cat in game.categories}
    if actual_labels != expected_labels:
        failed(
            "display labels do not match CATEGORY_DISPLAY_LABELS "
            f"(missing={sorted(expected_labels - actual_labels)}, "
            f"extra={sorted(actual_labels - expected_labels)})"
        )
    else:
        passed(f"display labels: {len(actual_labels)} consistent labels")

    # Generated per-category files must mirror the master file exactly.
    for label, filename in CATEGORY_FILES.items():
        path = os.path.join(BASE, filename)
        if not os.path.isfile(path):
            failed(f"{filename}: generated category file is missing")
            continue
        try:
            data = load_json(path)
        except (OSError, ValueError) as error:
            failed(f"{filename}: invalid JSON ({error})")
            continue
        expected = [
            {"dangme": e["dangme"], "english": e["english"]}
            for e in master.get(label, [])
        ]
        if data != expected:
            failed(f"{filename}: does not match master ({len(data)} vs {len(expected)} entries)")

    # Orphan images are warning-only: they are not served by the playable set.
    for label, filename in CATEGORY_FILES.items():
        folder = game.categories[[c["key"] for c in game.categories].index(game._slugify(label))]["folder"]
        folder_path = os.path.join(BASE, folder)
        images = {
            name
            for name in os.listdir(folder_path)
            if name.lower().endswith((".jpg", ".jpeg", ".png"))
        }
        used = {e["file"] for e in game.entries.get(game._slugify(label), [])}
        orphans = sorted(images - used)
        if orphans:
            warned(f"{label}: {len(orphans)} image(s) not used by the playable set")

    return failures, warnings


def main():
    failures, warnings = audit()
    print()
    if failures:
        print(f"FAILED: {len(failures)} failure(s), {len(warnings)} warning(s)")
        return 1
    print(f"PASSED: 0 failures, {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
