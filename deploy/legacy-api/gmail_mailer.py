"""Send the legacy app's emails through the Gmail API (HTTPS) instead of SMTP.

Why: Render's free plan blocks outbound SMTP (ports 25/465/587), so Flask-Mail cannot reach
smtp.gmail.com. The Gmail API runs over HTTPS (443), which is allowed.

bot3tts is not modified: wsgi.py swaps `app.mail.send` for `GmailApiMailer.send`. Both call
sites in bot3tts/routes.py use `current_app.mail.send(msg)` with a flask_mail.Message.

Required env (secrets live in Render, never in git):
  GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN  (from scripts/gmail_oauth.py)
  MAIL_DEFAULT_SENDER = the Gmail address that granted consent
"""

from __future__ import annotations

import base64
import logging
import threading
import time

import requests

log = logging.getLogger("gmail_mailer")

TOKEN_URL = "https://oauth2.googleapis.com/token"  # noqa: S105 (URL, not a secret)
SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
TIMEOUT_S = 15
RETRIES = 3


class GmailApiMailer:
    def __init__(self, client_id: str, client_secret: str, refresh_token: str) -> None:
        self._client_id = client_id
        self._client_secret = client_secret
        self._refresh_token = refresh_token
        self._access_token: str | None = None
        self._expires_at = 0.0
        self._lock = threading.Lock()

    def _token(self) -> str:
        with self._lock:
            if self._access_token and time.time() < self._expires_at - 60:
                return self._access_token
            r = requests.post(
                TOKEN_URL,
                data={
                    "client_id": self._client_id,
                    "client_secret": self._client_secret,
                    "refresh_token": self._refresh_token,
                    "grant_type": "refresh_token",
                },
                timeout=TIMEOUT_S,
            )
            r.raise_for_status()
            body = r.json()
            self._access_token = body["access_token"]
            self._expires_at = time.time() + int(body.get("expires_in", 3600))
            return self._access_token

    def send(self, message) -> None:  # noqa: ANN001  (flask_mail.Message)
        raw = base64.urlsafe_b64encode(message.as_bytes()).decode("ascii")
        last_err: Exception | None = None
        for attempt in range(RETRIES):
            try:
                r = requests.post(
                    SEND_URL,
                    headers={"Authorization": f"Bearer {self._token()}"},
                    json={"raw": raw},
                    timeout=TIMEOUT_S,
                )
                if r.status_code == 401:  # token revoked/expired early: refresh once more
                    self._access_token = None
                if r.status_code in (401, 429) or r.status_code >= 500:
                    raise requests.HTTPError(f"Gmail API {r.status_code}", response=r)
                r.raise_for_status()
                # Log only the message id, never recipients or content (no PII in logs).
                log.info("gmail_api sent id=%s", r.json().get("id"))
                return
            except (requests.RequestException, KeyError) as e:
                last_err = e
                time.sleep(2**attempt)
        # Re-raise so the legacy code's existing try/except reports "could not send".
        raise RuntimeError(f"Gmail API send failed: {last_err}") from last_err
