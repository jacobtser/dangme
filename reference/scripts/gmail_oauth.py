"""One-time: get a Gmail API refresh token for the legacy app's email (gmail.send scope only).

1. Google Cloud console: create a project, enable "Gmail API", configure the OAuth consent
   screen (External; add yourself as a test user, then PUBLISH to "In production" — in
   "Testing" status refresh tokens expire after 7 days), create an OAuth client of type
   "Desktop app" and download its JSON.
2. Run:  uv run python scripts/gmail_oauth.py path/to/client_secret.json
   A browser opens; sign in with the Gmail account that should send the emails and allow.
3. The script writes .secrets/gmail_oauth.json (gitignored) with client id/secret and the
   refresh token. Those three values go into Render as GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET /
   GMAIL_REFRESH_TOKEN. The token can only SEND mail as that account (no reading).
"""

import hashlib
import json
import secrets
import sys
import urllib.parse
import webbrowser
from base64 import urlsafe_b64encode
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import requests

SCOPE = "https://www.googleapis.com/auth/gmail.send"
OUT = Path(__file__).resolve().parents[1] / ".secrets" / "gmail_oauth.json"


def main() -> None:
    client = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    client = client.get("installed") or client.get("web") or client
    cid, csecret = client["client_id"], client["client_secret"]

    server = HTTPServer(("127.0.0.1", 0), BaseHTTPRequestHandler)
    redirect = f"http://127.0.0.1:{server.server_port}/"
    state = secrets.token_urlsafe(16)
    verifier = secrets.token_urlsafe(64)
    challenge = urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    result: dict[str, str] = {}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802
            q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(self.path).query))
            result.update(q)
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            msg = "Done — you can close this tab." if "code" in q else f"Error: {q}"
            self.wfile.write(f"<h2>{msg}</h2>".encode())

        def log_message(self, *args: object) -> None:
            pass

    server.RequestHandlerClass = Handler
    url = "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode(
        {
            "client_id": cid,
            "redirect_uri": redirect,
            "response_type": "code",
            "scope": SCOPE,
            "access_type": "offline",
            "prompt": "consent",
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
    )
    print("Opening browser for Google consent…\nIf it does not open, visit:\n" + url, flush=True)
    webbrowser.open(url)
    while "code" not in result and "error" not in result:
        server.handle_request()
    if result.get("state") != state or "code" not in result:
        sys.exit(f"Consent failed: {result.get('error', 'state mismatch')}")

    r = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "client_id": cid,
            "client_secret": csecret,
            "code": result["code"],
            "code_verifier": verifier,
            "grant_type": "authorization_code",
            "redirect_uri": redirect,
        },
        timeout=20,
    )
    r.raise_for_status()
    token = r.json()
    if "refresh_token" not in token:
        sys.exit("No refresh token returned — remove the app's access in your Google account and retry.")

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(
        json.dumps(
            {"client_id": cid, "client_secret": csecret, "refresh_token": token["refresh_token"]},
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Saved {OUT} (gitignored). Tell the agent it is ready.")


if __name__ == "__main__":
    main()
