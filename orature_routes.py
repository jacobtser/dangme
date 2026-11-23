# -*- coding: utf-8 -*-
"""Orature — Dangme folk stories told by Kenney Nyanya.

A small, self-contained blueprint that exposes the read-only story collection
kept in ``<repo>/orature``:

    GET /api/orature/stories          -> list of stories (manifest + transcript status)
    GET /api/orature/story/<id>       -> one story + both transcript texts
    GET /orature                      -> the reader page (templates/orature.html)
    GET /orature/<path>               -> the raw media (mp3 / txt / srt)

Each story carries **two** transcripts — Dangme and English:

    orature/transcriptions/<id>.dangme.txt    (the Dangme text)
    orature/transcriptions/<id>.english.txt   (the English translation)
    orature/transcriptions/<id>.dangme.srt    (optional timed Dangme)
    orature/transcriptions/<id>.english.srt   (optional timed English)

They are edited by hand (see ``orature/README.md``); no code change is needed
to add or replace them.
"""
import json
import os

from flask import Blueprint, abort, jsonify, render_template, send_from_directory
from flask_login import login_required

ORATURE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "orature")

#: The transcript languages every story provides.
TRANSCRIPT_LANGS = ("dangme", "english")

#: Only story media/transcripts may be fetched through the public route. The
#: manifest, provenance and internal docs stay server-side.
MEDIA_EXTENSIONS = {".mp3", ".m4a", ".wav", ".ogg", ".txt", ".srt", ".vtt"}

orature_bp = Blueprint("orature", __name__)


def _load_stories():
    path = os.path.join(ORATURE_DIR, "stories.json")
    if not os.path.exists(path):
        return []
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f).get("stories", [])
    except (OSError, ValueError):
        return []


def _read_text(relpath):
    """Read a UTF-8 text file that lives under the orature folder (safe)."""
    if not relpath:
        return ""
    path = os.path.normpath(os.path.join(ORATURE_DIR, relpath))
    if not target_within(path, ORATURE_DIR) or not os.path.isfile(path):
        return ""
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return ""


def target_within(path, root):
    """True when *path* resolves to something inside *root*."""
    root_abs = os.path.abspath(root)
    path_abs = os.path.abspath(path)
    return path_abs == root_abs or path_abs.startswith(root_abs + os.sep)


def _summary(story):
    """Manifest entry as sent to the client (relative media paths only).

    Includes the per-language transcript *status* (not the text itself, which
    is only returned by the single-story endpoint). Provenance (source channel
    and provenance) stays private in ``data/orature_provenance.json`` and is
    deliberately not part of this payload.
    """
    media = story.get("media", {})
    stored = story.get("transcripts") or {}
    transcripts = {}
    for lang in TRANSCRIPT_LANGS:
        info = stored.get(lang) or {}
        transcripts[lang] = {
            "status": info.get("status", "missing"),
            "available": bool(media.get("transcript_" + lang)),
        }
    return {
        "id": story.get("id"),
        "title": story.get("title"),
        "title_dangme": story.get("title_dangme"),
        "storyteller": story.get("storyteller"),
        "tags": story.get("tags", []),
        "moral": story.get("moral", ""),
        "media": media,
        "transcripts": transcripts,
    }


@orature_bp.route("/api/orature/stories")
@login_required
def orature_stories():
    stories = [_summary(s) for s in _load_stories()]
    return jsonify({"success": True, "count": len(stories), "stories": stories})


@orature_bp.route("/api/orature/story/<story_id>")
@login_required
def orature_story(story_id):
    for story in _load_stories():
        if story.get("id") == story_id:
            media = story.get("media", {})
            detail = _summary(story)
            for lang in TRANSCRIPT_LANGS:
                text_path = media.get(f"transcript_{lang}")
                text = _read_text(text_path)
                # Fallback: when English transcript is missing/empty, show Dangme text
                if lang == "english" and (not text or not text.strip()):
                    text = _read_text(media.get("transcript_dangme"))
                detail["transcripts"][lang]["text"] = text
                detail["transcripts"][lang]["timed"] = _read_text(
                    media.get(f"subtitles_{lang}")
                )
            return jsonify({"success": True, "story": detail})
    return jsonify({"success": False, "error": "Story not found"}), 404


@orature_bp.route("/orature")
@login_required
def orature_page():
    """The Orature reader page (Dangme + English transcript side by side)."""
    return render_template("orature.html")


@orature_bp.route("/orature/<path:relpath>")
@login_required
def orature_media(relpath):
    if not target_within(os.path.join(ORATURE_DIR, relpath), ORATURE_DIR):
        abort(404)
    if os.path.splitext(relpath)[1].lower() not in MEDIA_EXTENSIONS:
        abort(404)
    return send_from_directory(ORATURE_DIR, relpath)


def register_orature(app):
    """Attach the Orature blueprint to *app*."""
    app.register_blueprint(orature_bp)
