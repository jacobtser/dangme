"""Integration coverage for the email-confirmation and SPA reset flow.

These tests use the same Flask app as the rest of the suite. Outbound mail is
captured in-process, so no SMTP connection is made and no real message is sent.
Each run uses a unique account and removes it afterwards.
"""

import re
from urllib.parse import urlparse
from uuid import uuid4

from app import app
from extensions import db
from models import ActivityLog, User

ORIGIN = "http://localhost:3100"


def _url_from(message, fragment):
    match = re.search(r"https?://\S+%s\S+" % re.escape(fragment), message.body)
    assert match, f"no {fragment} link in email body:\n{message.body}"
    return match.group(0).rstrip(".,)")


def _cleanup(username):
    with app.app_context():
        user = User.query.filter_by(username=username).first()
        if user is not None:
            ActivityLog.query.filter_by(user_id=user.id).delete()
            db.session.delete(user)
            db.session.commit()


def test_confirmation_and_password_reset(client, monkeypatch):
    suffix = uuid4().hex[:8]
    username = f"zz_test_{suffix}"
    email = f"{username}@example.com"
    old_password = "OldPass123!"
    new_password = "NewPass456!"
    sent = []
    monkeypatch.setattr(app.mail, "send", sent.append)

    _cleanup(username)
    try:
        response = client.post(
            "/bot11/api/register",
            json={
                "username": username,
                "email": email,
                "password": old_password,
                "confirm_password": old_password,
                "names": "Test Learner",
                "accepted_terms": True,
            },
            headers={"Origin": ORIGIN},
        )
        body = response.get_json()
        assert response.status_code == 200
        assert body["requires_confirmation"] is True
        assert body["email_sent"] is True
        assert email not in body["email"]  # masked on screen

        confirm_url = _url_from(sent[-1], "/confirm-email/")
        assert confirm_url.startswith(ORIGIN + "/confirm-email/")

        # An unconfirmed account cannot sign in, but is told how to fix it.
        response = client.post(
            "/bot11/api/login",
            json={"username": username, "password": old_password},
        )
        body = response.get_json()
        assert response.status_code == 403
        assert body["code"] == "email_unconfirmed"
        assert body["can_resend"] is True

        # Resending rotates the token; the newest link must be the valid one.
        before = len(sent)
        response = client.post(
            "/bot11/api/resend-confirmation",
            json={"identifier": username},
            headers={"Origin": ORIGIN},
        )
        assert response.status_code == 200
        assert response.get_json()["ok"] is True
        assert len(sent) == before + 1
        confirm_url = _url_from(sent[-1], "/confirm-email/")
        assert confirm_url.startswith(ORIGIN + "/confirm-email/")

        # The emailed link confirms the account and lands on the SPA's login page.
        response = client.get(urlparse(confirm_url).path)
        assert response.status_code == 302
        assert "confirmed=1" in response.headers["Location"]
        assert username in response.headers["Location"]

        response = client.post(
            "/bot11/api/login",
            json={"username": username, "password": old_password},
        )
        assert response.status_code == 200
        assert response.get_json()["ok"] is True
        client.get("/logout")

        # Reset links are single-use and point at the Next.js reset page.
        response = client.post(
            "/bot11/api/forgot-password",
            json={"email": email},
            headers={"Origin": ORIGIN},
        )
        assert response.status_code == 200
        reset_url = _url_from(sent[-1], "/reset-password/")
        assert reset_url.startswith(ORIGIN + "/reset-password/")
        token = urlparse(reset_url).path.rsplit("/", 1)[-1]

        response = client.post(
            "/bot11/api/reset-password",
            json={
                "token": token,
                "password": new_password,
                "confirm_password": new_password,
            },
        )
        assert response.status_code == 200
        assert response.get_json()["ok"] is True

        response = client.post(
            "/bot11/api/reset-password",
            json={
                "token": token,
                "password": new_password,
                "confirm_password": new_password,
            },
        )
        assert response.status_code == 400
        assert response.get_json()["code"] == "invalid_token"

        response = client.post(
            "/bot11/api/login",
            json={"username": username, "password": old_password},
        )
        assert response.status_code == 401
        response = client.post(
            "/bot11/api/login",
            json={"username": username, "password": new_password},
        )
        assert response.status_code == 200
        assert response.get_json()["ok"] is True
    finally:
        _cleanup(username)
