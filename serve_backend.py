"""Run the Flask backend on a configurable port.

The original ``app.py`` hard-codes port 10000 in its ``__main__`` block.
Importing the app from here lets ``stack.ps1`` move the backend to another
port when 10000 is already taken, without editing the untouched backend.

    FLASK_PORT=10001 python serve_backend.py
"""

import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))

# translator/rules.py loads "MODEL TRAINER.json" relative to the current
# directory, so always run from the repo root no matter where we were called.
os.chdir(ROOT)
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app import app  # noqa: E402  (heavy import: loads routes + NMT model)


if __name__ == "__main__":
    port = int(os.environ.get("FLASK_PORT", "10000"))
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    print(f"[serve_backend] starting Flask on 0.0.0.0:{port}", flush=True)
    app.run(host="0.0.0.0", port=port, debug=debug, threaded=True)
