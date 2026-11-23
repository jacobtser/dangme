#!/usr/bin/env python3
"""Local pre-deploy audit for the Orature feature.

Run from the repo root with the app's Python::

    py -3.9 audit_orature.py

It checks the public model (manifest + API), the private provenance record,
the media route, and that no Orature transcript text leaked into the NMT
training corpora. Exit code 0 means everything passed.
"""

from __future__ import annotations

import glob
import json
import os
import re
import sys

from flask import Flask
from flask_login import LoginManager

ROOT = os.path.dirname(os.path.abspath(__file__))
ORATURE_DIR = os.path.join(ROOT, "orature")
MANIFEST = os.path.join(ORATURE_DIR, "stories.json")
PROVENANCE = os.path.join(ROOT, "data", "orature_provenance.json")
CLEANED_PAIRS = os.path.join(ROOT, "data", "cleaned_pairs.json")
MODEL_TRAINER = os.path.join(ROOT, "data", "MODEL_TRAINER.json")
MODEL_TRAINER_ROOT = os.path.join(ROOT, "MODEL_TRAINER.json")

PROVENANCE_KEYS = ("source", "youtube", "youtube_url")
REQUIRED_MEDIA = ("audio", "transcript_dangme", "transcript_english")
REQUIRED_STORY_KEYS = ("id", "title", "storyteller", "media", "transcripts")
TRANSCRIPT_EXTENSIONS = (".txt", ".srt")

failures: list[str] = []
warnings: list[str] = []


def passed(message: str) -> None:
    print(f"[PASS] {message}")


def failed(message: str) -> None:
    print(f"[FAIL] {message}")
    failures.append(message)


def warned(message: str) -> None:
    print(f"[WARN] {message}")
    warnings.append(message)


def load_json(path: str):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def check_manifest() -> list[dict]:
    if not os.path.isfile(MANIFEST):
        failed(f"manifest missing: {MANIFEST}")
        return []

    try:
        stories = load_json(MANIFEST).get("stories", [])
    except (OSError, ValueError) as error:
        failed(f"manifest is not valid JSON: {error}")
        return []

    if not stories:
        failed("manifest has no stories")
        return []

    before = len(failures)
    for story in stories:
        story_id = story.get("id", "<missing id>")
        for key in REQUIRED_STORY_KEYS:
            if not story.get(key):
                failed(f"{story_id}: missing {key}")
        for key in PROVENANCE_KEYS:
            if key in story:
                failed(f"{story_id}: public manifest still contains {key}")
        if set(story.get("transcripts") or {}) != {"dangme", "english"}:
            failed(f"{story_id}: transcripts must be dangme + english")
        media = story.get("media") or {}
        for key in REQUIRED_MEDIA:
            relative = media.get(key)
            if not relative:
                failed(f"{story_id}: media.{key} is not set")
            elif not os.path.isfile(os.path.join(ORATURE_DIR, relative)):
                failed(f"{story_id}: media.{key} missing on disk ({relative})")

    if len(failures) == before:
        passed(f"manifest: {len(stories)} stories, all media/transcript files present")
    return stories


def check_provenance(stories: list[dict]) -> None:
    if not os.path.isfile(PROVENANCE):
        failed(
            "private provenance file is missing: data/orature_provenance.json "
            "(see data/orature_provenance.example.json)"
        )
        return

    if os.path.commonpath([PROVENANCE, ORATURE_DIR]) == ORATURE_DIR:
        failed("provenance file is inside the served /orature/ tree")
    else:
        passed("provenance file is outside the served /orature/ tree")

    try:
        entries = load_json(PROVENANCE).get("stories", [])
    except (OSError, ValueError) as error:
        failed(f"provenance file is not valid JSON: {error}")
        return

    before = len(failures)
    story_ids = [story.get("id") for story in stories]
    entry_ids = [entry.get("id") for entry in entries]
    if len(entries) != len(stories) or set(entry_ids) != set(story_ids):
        failed(
            f"provenance ids do not match manifest "
            f"({len(entry_ids)} provenance vs {len(story_ids)} stories)"
        )
    for entry in entries:
        entry_id = entry.get("id", "<missing id>")
        for key in PROVENANCE_KEYS:
            if key in entry:
                failed(f"provenance {entry_id}: third-party {key} field still present")

    if len(failures) == before:
        passed(f"provenance: {len(entries)} entries, no third-party source/YouTube fields")


def api_client():
    app = Flask(__name__)
    app.secret_key = "orature-audit"
    LoginManager(app)
    app.config["LOGIN_DISABLED"] = True
    from orature_routes import register_orature

    register_orature(app)
    return app.test_client()


def private_provenance_values() -> dict[str, str]:
    if not os.path.isfile(PROVENANCE):
        return {}
    try:
        entries = load_json(PROVENANCE).get("stories", [])
    except (OSError, ValueError):
        return {}
    values: dict[str, str] = {}
    for entry in entries:
        entry_id = entry.get("id", "?")
        for key in PROVENANCE_KEYS:
            value = entry.get(key)
            if value:
                values[f"{entry_id}:{key}"] = str(value)
    return values


def check_public_api(stories: list[dict]) -> None:
    client = api_client()

    response = client.get("/api/orature/stories")
    if response.status_code != 200:
        failed(f"/api/orature/stories returned {response.status_code}")
        return
    before = len(failures)
    body = response.get_json() or {}
    listed = body.get("stories") or []
    if body.get("count") != len(stories) or len(listed) != len(stories):
        failed("/api/orature/stories count does not match the manifest")
    for story in listed:
        leaked = [key for key in PROVENANCE_KEYS if key in story]
        if leaked:
            failed(f"/api/orature/stories leaked {', '.join(leaked)}")
        if not story.get("storyteller"):
            failed(f"/api/orature/stories lost the storyteller credit for {story.get('id')}")

    detail_body = None
    first_id = stories[0].get("id") if stories else None
    if first_id:
        detail = client.get(f"/api/orature/story/{first_id}")
        if detail.status_code != 200:
            failed(f"/api/orature/story/{first_id} returned {detail.status_code}")
        else:
            detail_body = detail.get_json() or {}
            story = detail_body.get("story") or {}
            leaked = [key for key in PROVENANCE_KEYS if key in story]
            if leaked:
                failed(f"/api/orature/story leaked {', '.join(leaked)}")
            if set((story.get("transcripts") or {})) != {"dangme", "english"}:
                failed("/api/orature/story lost a transcript language")

    private_values = private_provenance_values()
    for name, payload in (("list", body), ("detail", detail_body)):
        if payload is None:
            continue
        text = json.dumps(payload, ensure_ascii=False)
        leaked = [label for label, value in private_values.items() if value in text]
        if leaked:
            failed(f"public API {name} payload contains private provenance ({', '.join(leaked)})")

    if len(failures) == before:
        passed("public API: no source/YouTube fields, storyteller credit retained")

    before = len(failures)
    blocked = (
        "/orature/README.md",
        "/orature/stories.json",
        "/orature/../data/orature_provenance.json",
        "/orature/%2e%2e/data/orature_provenance.json",
    )
    for path in blocked:
        if client.get(path).status_code != 404:
            failed(f"internal file is served: {path}")
    if len(failures) == before:
        passed("media route blocks the manifest, README and provenance file")

    before = len(failures)
    if stories:
        media = stories[0].get("media") or {}
        for key in ("audio", "transcript_dangme", "transcript_english"):
            relative = media.get(key)
            if relative and client.head(f"/orature/{relative}").status_code != 200:
                failed(f"media route does not serve {relative}")
    if len(failures) == before:
        passed("media route still serves audio and transcripts")


def transcript_lines() -> list[str]:
    lines = []
    for pattern in ("*.txt", "*.srt"):
        for path in glob.glob(os.path.join(ORATURE_DIR, "transcriptions", pattern)):
            with open(path, encoding="utf-8", errors="replace") as handle:
                for line in handle:
                    text = line.strip()
                    if len(text) < 25 or text.isdigit() or "-->" in text:
                        continue
                    lines.append(text)
    return lines


def normalise(text: str) -> list[str]:
    text = text.lower()
    text = re.sub(r"[^a-z0-9\u00c0-\u024f\u1e00-\u1eff' ]+", " ", text)
    return [word for word in text.split() if word]


def shingles(words: list[str], size: int = 6) -> set[tuple[str, ...]]:
    return {tuple(words[i : i + size]) for i in range(max(0, len(words) - size + 1))}


def check_training_leakage() -> None:
    lines = transcript_lines()
    if not lines:
        failed("no Orature transcript text found to audit")
        return

    orature_shingles: set[tuple[str, ...]] = set()
    for line in lines:
        orature_shingles |= shingles(normalise(line))
    if not orature_shingles:
        failed("not enough Orature text to build 6-word shingles")
        return

    corpus_shingles: set[tuple[str, ...]] = set()
    sources = 0

    if os.path.isfile(CLEANED_PAIRS):
        pairs = load_json(CLEANED_PAIRS)
        rows = []
        if isinstance(pairs, dict):
            for split in ("train", "val", "test"):
                rows.extend(pairs.get(split) or [])
        elif isinstance(pairs, list):
            rows = pairs
        for row in rows:
            if not isinstance(row, dict):
                continue
            for field in ("en", "dag"):
                corpus_shingles |= shingles(normalise(row.get(field, "")))
        sources += 1
        passed(f"training pairs: {len(rows)} rows checked")
    else:
        warned("data/cleaned_pairs.json not found; skipped pair corpus")

    trainer_paths = (
        ("data/MODEL_TRAINER.json", MODEL_TRAINER),
        ("MODEL_TRAINER.json", MODEL_TRAINER_ROOT),
    )
    found_trainer = False
    for label, path in trainer_paths:
        if not os.path.isfile(path):
            continue
        found_trainer = True
        trainer = load_json(path)
        if isinstance(trainer, dict):
            for direction in trainer.values():
                if not isinstance(direction, dict):
                    continue
                for key, value in direction.items():
                    corpus_shingles |= shingles(normalise(key))
                    if isinstance(value, list):
                        for text in value:
                            if isinstance(text, str):
                                corpus_shingles |= shingles(normalise(text))
        sources += 1
        passed(f"{label} checked")
    if not found_trainer:
        warned("MODEL_TRAINER.json not found; skipped dictionary corpus")

    if not sources:
        failed("no training corpora available to audit")
        return

    overlap = orature_shingles & corpus_shingles
    if overlap:
        examples = [" ".join(item) for item in list(overlap)[:3]]
        failed(
            f"{len(overlap)} Orature 6-word shingles found in the training corpora "
            f"(e.g. {examples})"
        )
    else:
        passed(
            f"no Orature leakage: {len(orature_shingles)} transcript shingles "
            f"vs {len(corpus_shingles)} training shingles"
        )


def check_transcript_status(stories: list[dict]) -> None:
    pending_english = 0
    draft_dangme = 0
    for story in stories:
        transcripts = story.get("transcripts") or {}
        if (transcripts.get("english") or {}).get("status") == "pending":
            pending_english += 1
        if (transcripts.get("dangme") or {}).get("status") == "draft":
            draft_dangme += 1
    if pending_english:
        warned(
            f"{pending_english}/{len(stories)} English transcripts are still pending "
            "(fill them before calling the collection finished)"
        )
    if draft_dangme:
        warned(
            f"{draft_dangme}/{len(stories)} Dangme transcripts are still Whisper drafts "
            "(native-speaker review needed)"
        )
    if not pending_english and not draft_dangme:
        passed("all transcripts are final")


def main() -> int:
    print("Orature pre-deploy audit")
    print("=" * 40)
    stories = check_manifest()
    if stories:
        check_provenance(stories)
        check_public_api(stories)
        check_transcript_status(stories)
        check_training_leakage()

    print("=" * 40)
    if failures:
        print(f"AUDIT FAILED: {len(failures)} failure(s), {len(warnings)} warning(s)")
        return 1
    print(f"AUDIT PASSED: 0 failures, {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
