"""Regression coverage for the Orature public model and media route.

The Orature stories are public content, but provenance stays private. These
tests keep that boundary from regressing and ensure no third-party source or
YouTube fields are reintroduced.
"""

import json
import os

import pytest
from flask import Flask
from flask_login import LoginManager

from orature_routes import register_orature

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORATURE_DIR = os.path.join(ROOT, "orature")
PROVENANCE_FILE = os.path.join(ROOT, "data", "orature_provenance.json")
PROVENANCE_KEYS = ("source", "youtube", "youtube_url")


@pytest.fixture()
def orature_client():
    """A small Flask app with only the Orature blueprint, login disabled."""
    app = Flask(__name__)
    app.secret_key = "orature-test"
    LoginManager(app)
    app.config["LOGIN_DISABLED"] = True
    register_orature(app)
    return app.test_client()


def _stories():
    with open(os.path.join(ORATURE_DIR, "stories.json"), encoding="utf-8") as f:
        return json.load(f)["stories"]


def _first_story():
    return _stories()[0]


def _private_values():
    if not os.path.isfile(PROVENANCE_FILE):
        return {}
    with open(PROVENANCE_FILE, encoding="utf-8") as f:
        entries = json.load(f)["stories"]
    return {
        f"{entry['id']}:{key}": str(entry[key])
        for entry in entries
        for key in PROVENANCE_KEYS
        if entry.get(key)
    }


def test_blueprint_is_registered_in_the_real_app(client, monkeypatch):
    """The real app must serve Orature, not just the isolated blueprint."""
    from app import app

    monkeypatch.setitem(app.config, "LOGIN_DISABLED", True)
    response = client.get("/api/orature/stories")
    assert response.status_code == 200
    assert response.get_json()["success"] is True


def test_story_list_hides_provenance(orature_client):
    response = orature_client.get("/api/orature/stories")
    assert response.status_code == 200
    body = response.get_json()
    assert body["success"] is True
    assert body["count"] == len(_stories())
    for story in body["stories"]:
        assert story["storyteller"]
        for key in PROVENANCE_KEYS:
            assert key not in story


def test_story_detail_hides_provenance(orature_client):
    story_id = _first_story()["id"]
    response = orature_client.get(f"/api/orature/story/{story_id}")
    assert response.status_code == 200
    story = response.get_json()["story"]
    for key in PROVENANCE_KEYS:
        assert key not in story
    assert set(story["transcripts"]) == {"dangme", "english"}


def test_internal_files_are_not_served(orature_client):
    for path in (
        "/orature/README.md",
        "/orature/stories.json",
        "/orature/../data/orature_provenance.json",
        "/orature/%2e%2e/data/orature_provenance.json",
    ):
        assert orature_client.get(path).status_code == 404, path


def test_media_and_transcripts_are_still_served(orature_client):
    media = _first_story()["media"]
    assert orature_client.head(f"/orature/{media['audio']}").status_code == 200
    assert orature_client.get(f"/orature/{media['transcript_dangme']}").status_code == 200
    if media.get("subtitles_dangme"):
        assert orature_client.get(f"/orature/{media['subtitles_dangme']}").status_code == 200


def test_api_payload_does_not_contain_private_provenance_values(orature_client):
    if not os.path.isfile(PROVENANCE_FILE):
        pytest.skip("private provenance file is not present in this checkout")
    values = _private_values()
    story_id = _first_story()["id"]
    payloads = {
        "list": orature_client.get("/api/orature/stories").get_data(as_text=True),
        "detail": orature_client.get(f"/api/orature/story/{story_id}").get_data(as_text=True),
    }
    for name, payload in payloads.items():
        leaked = [label for label, value in values.items() if value in payload]
        assert not leaked, f"{name} payload contains private provenance ({', '.join(leaked)})"


def test_manifest_is_complete_and_has_no_provenance():
    stories = _stories()
    assert stories
    for story in stories:
        assert story["id"]
        assert story["title"]
        assert story["storyteller"]
        assert story["media"]
        assert set(story["transcripts"]) == {"dangme", "english"}
        for key in PROVENANCE_KEYS:
            assert key not in story
        assert os.path.isfile(os.path.join(ORATURE_DIR, story["media"]["audio"]))


def test_provenance_file_is_outside_the_served_tree():
    if not os.path.isfile(PROVENANCE_FILE):
        pytest.skip("private provenance file is not present in this checkout")
    assert os.path.commonpath([PROVENANCE_FILE, ORATURE_DIR]) != ORATURE_DIR
    with open(PROVENANCE_FILE, encoding="utf-8") as f:
        entries = json.load(f)["stories"]
    assert len(entries) == len(_stories())
    assert {entry["id"] for entry in entries} == {story["id"] for story in _stories()}
    for entry in entries:
        for key in PROVENANCE_KEYS:
            assert key not in entry
