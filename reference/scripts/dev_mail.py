"""Local mail catcher for development — no real email is sent.

Listens on 127.0.0.1:1025 (SMTP). Every message the apps send (account confirmation,
password reset…) is printed with its links and saved to `.dev-mail/` as .eml + .html.

Run (from repo root):  uv run --with aiosmtpd python scripts/dev_mail.py
Legacy app settings (bot3tts/.env): MAIL_SERVER=127.0.0.1, MAIL_PORT=1025, MAIL_USE_TLS=false
"""

import re
import time
from email import message_from_bytes, policy
from pathlib import Path

from aiosmtpd.controller import Controller

OUT = Path(__file__).resolve().parents[1] / ".dev-mail"
OUT.mkdir(exist_ok=True)
LINK = re.compile(r"https?://[^\s\"'<>]+")


class Catcher:
    async def handle_DATA(self, server, session, envelope):  # noqa: N802 (aiosmtpd API)
        msg = message_from_bytes(envelope.content, policy=policy.default)
        stamp = time.strftime("%Y%m%d-%H%M%S")
        (OUT / f"{stamp}.eml").write_bytes(envelope.content)

        html = msg.get_body(preferencelist=("html",))
        text = msg.get_body(preferencelist=("plain",))
        if html is not None:
            (OUT / f"{stamp}.html").write_text(html.get_content(), encoding="utf-8")
        body = (text or html).get_content() if (text or html) else ""
        links = sorted(set(LINK.findall(body)))

        print("\n" + "=" * 70, flush=True)
        print(f"To:      {', '.join(envelope.rcpt_tos)}")
        print(f"Subject: {msg['subject']}")
        for link in links:
            print(f"  LINK -> {link}")
        print(f"Saved:   {OUT / stamp}.eml", flush=True)
        return "250 Message accepted"


if __name__ == "__main__":
    controller = Controller(Catcher(), hostname="127.0.0.1", port=1025)
    controller.start()
    print("Dev mail catcher on 127.0.0.1:1025 — confirmation links will appear here.", flush=True)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        controller.stop()
