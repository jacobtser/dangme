"""Local dev mail catcher - saves emails to .dev-mail and prints them.

Run: py -3.11 scripts/dev_mail_catcher.py
Python 3.11 only: it uses the stdlib smtpd/asyncore modules, which Python 3.12 removed.
"""
import os
import smtpd
import asyncore
from datetime import datetime
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / ".dev-mail"
OUT.mkdir(exist_ok=True)


class Catcher(smtpd.SMTPServer):
    def process_message(self, peer, mailfrom, rcpttos, data, **kwargs):
        ts = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        msg = data.decode("utf8", errors="replace") if isinstance(data, bytes) else str(data)
        path = OUT / f"{ts}.eml"
        path.write_text(msg, encoding="utf8")
        print(f"\n=== Email captured: {path.name} ===")
        print(f"From: {mailfrom}")
        print(f"To: {', '.join(rcpttos)}")
        print(msg)
        print("=== End ===\n", flush=True)


if __name__ == "__main__":
    host = os.getenv("MAIL_HOST", "127.0.0.1")
    port = int(os.getenv("MAIL_PORT", "1025"))
    Catcher((host, port), None)
    print(f"Mail catcher listening on {host}:{port}, saving to {OUT}", flush=True)
    try:
        asyncore.loop()
    except KeyboardInterrupt:
        pass
