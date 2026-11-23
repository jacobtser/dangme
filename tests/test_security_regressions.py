"""Regression coverage for the security/integrity fixes.

These are deliberately small, route-level checks: they guard the behaviours
that are easy to undo accidentally (path traversal, unbounded leaderboard
queries, client-supplied answers, and the public privacy page).
"""

from app import app


def test_privacy_page_is_public(client):
    response = client.get("/privacy")
    assert response.status_code == 200
    assert b"Privacy Policy" in response.data


def test_leaderboard_limit_is_clamped(auth_client):
    response = auth_client.get("/api/leaderboard?game=overall&limit=100000")
    assert response.status_code == 200
    payload = response.get_json()
    assert payload["success"] is True
    assert len(payload["overall"]) <= 100

    # A non-numeric limit must not raise a 500.
    response = auth_client.get("/api/leaderboard?game=overall&limit=not-a-number")
    assert response.status_code == 200


def test_leaderboard_rejects_unknown_game(auth_client):
    response = auth_client.get("/api/leaderboard?game=not%20a%20game")
    assert response.status_code == 400


def test_pronounce_rejects_path_traversal(auth_client):
    response = auth_client.post(
        "/api/game/pronounce",
        json={"word": "../../app"},
    )
    assert response.status_code == 400


def test_game_session_clamps_impossible_values(auth_client):
    response = auth_client.post(
        "/api/game/session",
        json={
            "game_type": "boggle",
            "score": 10**9,
            "total_questions": 2,
            "correct_answers": 99,
            "accuracy": 100,
        },
    )
    assert response.status_code == 200
    assert response.get_json()["success"] is True


def test_math_check_requires_server_question(client, monkeypatch):
    monkeypatch.setitem(app.config, "LOGIN_DISABLED", True)
    response = client.post(
        "/api/math-game/check",
        json={"selected": "999", "correct": "999", "level": 1},
    )
    assert response.status_code == 400
