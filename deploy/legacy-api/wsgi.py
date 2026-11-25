"""Production entry point for the legacy Flask app (gunicorn wsgi:app).

Imports the untouched bot3tts app, then — if Gmail API credentials are configured — routes
its email through the Gmail API, because Render's free plan blocks outbound SMTP.
"""

import logging
import os

from app import app  # bot3tts/app.py (copied to /app in the image)
from gmail_mailer import GmailApiMailer

logging.basicConfig(level=logging.INFO)

_creds = (
    os.getenv("GMAIL_CLIENT_ID", ""),
    os.getenv("GMAIL_CLIENT_SECRET", ""),
    os.getenv("GMAIL_REFRESH_TOKEN", ""),
)
if all(_creds):
    app.mail.send = GmailApiMailer(*_creds).send
    logging.getLogger("wsgi").info("email: Gmail API (HTTPS)")
else:
    logging.getLogger("wsgi").warning(
        "email: GMAIL_* not set — falling back to SMTP, which Render's free plan blocks"
    )
