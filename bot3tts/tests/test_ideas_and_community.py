"""Ideas for the app, translation variants and the game word list."""

from app import app
from extensions import db
from models import User

IDEA = {
    "title": "Show tone marks on number words",
    "problem": "The number race shows numbers without tone marks.",
    "proposal": "Show the full spelling with tone marks under each number.",
    "area": "games",
    "kind": "improve",
}


def _make_admin(username="testuser"):
    with app.app_context():
        user = User.query.filter_by(username=username).first()
        user.is_admin = True
        db.session.commit()


def test_ideas_need_sign_in(client):
    response = client.get("/api/ideas")
    assert response.status_code in (302, 401)


def test_create_list_vote_comment_and_status(auth_client):
    created = auth_client.post("/api/ideas", json=IDEA)
    assert created.status_code == 201, created.get_json()
    idea = created.get_json()["idea"]
    assert idea["votes"] == 1 and idea["voted"] is True
    assert idea["area_label"] == "Games"

    listed = auth_client.get("/api/ideas?status=active").get_json()
    assert any(row["id"] == idea["id"] for row in listed["ideas"])
    assert "translate" in listed["areas"]

    toggled = auth_client.post(f"/api/ideas/{idea['id']}/vote").get_json()["idea"]
    assert toggled["votes"] == 0 and toggled["voted"] is False

    comment = auth_client.post(f"/api/ideas/{idea['id']}/comments", json={"body": "Yes please."})
    assert comment.status_code == 201
    detail = auth_client.get(f"/api/ideas/{idea['id']}").get_json()
    assert [c["body"] for c in detail["comments"]] == ["Yes please."]

    forbidden = auth_client.post(f"/api/ideas/{idea['id']}/status", json={"status": "planned"})
    assert forbidden.status_code == 403

    _make_admin()
    planned = auth_client.post(
        f"/api/ideas/{idea['id']}/status", json={"status": "planned", "note": "Next release."}
    ).get_json()["idea"]
    assert planned["status"] == "planned" and planned["team_note"] == "Next release."


def test_idea_validation(auth_client):
    bad = auth_client.post("/api/ideas", json={**IDEA, "area": "shopping"})
    assert bad.status_code == 400
    short = auth_client.post("/api/ideas", json={**IDEA, "problem": "short"})
    assert short.status_code == 400


def test_dictionary_variants_list_every_form(auth_client):
    from routes import translator

    table = translator.rules.translations.setdefault("english_to_dangme", {})
    table["zz test word"] = ["first form", "second form"]
    try:
        import community

        community._dictionary_index.clear()
        rows = auth_client.get("/api/translate/variants?text=ZZ%20test%20word&from=english&to=dangme")
        texts = [v["text"] for v in rows.get_json()["variants"]]
        assert texts[:2] == ["first form", "second form"]
    finally:
        table.pop("zz test word", None)
        community._dictionary_index.clear()


def test_game_word_list_is_short_and_clean():
    import json
    from pathlib import Path

    words = json.loads(
        (Path(__file__).resolve().parents[1] / "data" / "game_lexicon.json").read_text(encoding="utf-8")
    )["words"]
    checked = {k: v for k, v in words.items() if (v["score"] or 0) >= 0.6}
    assert len(checked) >= 400
    assert all(len(k.split()) <= 4 for k in checked)
    banned = {"jehovah", "israel", "god", "priest"}
    for entry in checked.values():
        for gloss in entry["english"]:
            assert not banned & set(gloss.lower().split())


def test_material_upload_is_stored_and_access_checked(auth_client):
    import io

    from models import StudyMaterialFile

    response = auth_client.post(
        "/api/materials",
        data={
            "title": "Colours worksheet",
            "visibility": "developers",
            # A web page disguised as text must never be served as HTML.
            "file": (io.BytesIO(b"<script>alert(1)</script>"), "colours.txt", "text/html"),
        },
        content_type="multipart/form-data",
    )
    assert response.status_code == 200, response.get_json()
    material = response.get_json()["material"]
    assert material["kind"] == "document"
    assert material["file_url"] == f"/api/materials/{material['id']}/file"

    with app.app_context():
        assert db.session.get(StudyMaterialFile, material["id"]).size > 0

    opened = auth_client.get(material["file_url"])
    assert opened.status_code == 200
    assert opened.headers["Content-Type"].startswith("text/plain")
    assert opened.headers["Content-Disposition"] == "inline"

    auth_client.get("/logout", follow_redirects=True)
    auth_client.post("/register", data={
        "username": "otherlearner", "email": "other@example.com",
        "password": "testpass123", "confirm_password": "testpass123", "terms": "on",
    }, follow_redirects=True)
    with app.app_context():
        other = User.query.filter_by(username="otherlearner").first()
        other.email_confirmed = True
        db.session.commit()
    auth_client.post("/login", data={"username": "otherlearner", "password": "testpass123"}, follow_redirects=True)
    assert auth_client.get(material["file_url"]).status_code == 404
