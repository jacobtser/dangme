"""Run the legacy Flask app bound to 127.0.0.1 only (not reachable from the Wi-Fi network).

bot3tts/app.py hard-codes host 0.0.0.0; importing the app here avoids editing the frozen code.
It also sets the working directory to bot3tts/ because translator/rules.py loads
"MODEL TRAINER.json" relative to the current directory.

Run (from main-project root):  bot3tts\\.venv\\Scripts\\python.exe scripts\\run_legacy_flask.py
"""

import os
import sys
from pathlib import Path

# Dangme text (e.g. "ɔ", "ɛ") must not crash print() on a Windows cp1252 console.
for stream in (sys.stdout, sys.stderr):
    stream.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]

LEGACY = Path(__file__).resolve().parents[1] / "bot3tts"
os.chdir(LEGACY)
sys.path.insert(0, str(LEGACY))

# Resolve transformers' lazy exports on the main thread first: routes.py starts a background
# thread that imports MarianMTModel at the same time as warm_translator(), and the concurrent
# lazy import fails with "cannot import name 'MarianMTModel'".
from transformers import MarianMTModel, MarianTokenizer  # noqa: E402, F401
from translator import get_translator_service  # noqa: E402

from app import app  # noqa: E402  (heavy import: loads routes + NMT model)


def warm_translator(timeout_s: int = 300) -> None:
    """Make translation ready before serving.

    routes.py loads the MarianMT model in a background thread, but TranslationService would
    load a second copy lazily on the first /api/translate call (~1 min on CPU) — longer than
    the learner app's 30 s proxy timeout, so that request returned a 500. Loading both copies
    concurrently also races inside transformers ("Cannot copy out of meta tensor"). So: wait
    for routes' model, then hand that same instance to the service (one copy in memory).
    """
    import time

    import routes  # already imported by app; this is the same module object

    print("[legacy] waiting for translation model…", flush=True)
    deadline = time.time() + timeout_s
    while not routes.new_translator_loaded and time.time() < deadline:
        time.sleep(1)

    service = get_translator_service()
    if routes.new_translator_loaded and routes.new_translator is not None:
        service._neural = routes.new_translator
        print("[legacy] translation model ready (shared by routes + service)", flush=True)
    else:
        print("[legacy] translation model UNAVAILABLE — rules only", flush=True)


if __name__ == "__main__":
    warm_translator()
    port = int(os.environ.get("FLASK_PORT", "10000"))
    print(f"[legacy] Flask on http://127.0.0.1:{port} (local only)", flush=True)
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True)
