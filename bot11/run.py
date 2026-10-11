"""
bot11 — launcher
================
Runs the existing Dangme platform (Flask app in the project root) with the
bot11 redesign served on top, WITHOUT modifying the original backend.

How it works
------------
* Imports the unchanged `app` object from ../app.py.
* Layers a Jinja2 ChoiceLoader so templates resolve from `bot11/templates`
  first, then fall back to the original `../templates` for anything not yet
  redesigned. Every route name, hook id and backend behaviour is untouched.
* Mounts `bot11/static` at the URL prefix `/bot11/static/`, leaving the
  original `/static/` (audio, game images, app_main.js, ...) fully intact.

Run
---
    python bot11/run.py
    # or
    PORT=8080 python bot11/run.py

Revert
------
Simply run the app normally (python app.py). Nothing in the original
project is changed; bot11 is fully additive.
"""

import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)

# Make the project root importable (app.py, routes.py, extensions.py, ...)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from jinja2 import ChoiceLoader, FileSystemLoader
from flask import send_from_directory

# Importing the untouched application. This performs the normal startup
# (extensions, routes, database init) exactly as `python app.py` would.
from app import app  # noqa: E402

B11_TEMPLATES = os.path.join(BASE_DIR, "templates")
B11_STATIC = os.path.join(BASE_DIR, "static")
ORIG_TEMPLATES = os.path.join(ROOT_DIR, "templates")

# Keep the original template dir as the app's default so the DispatchingJinjaLoader
# fallback continues to resolve templates we have not redesigned.
app.template_folder = os.path.relpath(ORIG_TEMPLATES, ROOT_DIR)


def _install_bot11_loader():
    """Layer bot11 templates ahead of the original ones (idempotent)."""
    with app.app_context():
        env = app.jinja_env
        if env is None:  # pragma: no cover - Flask always creates it
            return
        # Avoid stacking the loader if this function somehow runs twice.
        if getattr(env, "_bot11_loader_installed", False):
            return
        env.loader = ChoiceLoader([FileSystemLoader(B11_TEMPLATES), env.loader])
        env._bot11_loader_installed = True


_install_bot11_loader()


@app.route("/bot11/static/<path:filename>")
def bot11_static(filename):
    """Serve the redesign's CSS/JS assets from bot11/static."""
    return send_from_directory(B11_STATIC, filename)


if __name__ == "__main__":
    port = int(os.getenv("PORT", "10000"))
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    print("\n  bot11 redesign is running")
    print("  -------------------------------")
    print(f"  Templates : {B11_TEMPLATES}")
    print(f"  Assets    : /bot11/static/")
    print(f"  Fallback  : {ORIG_TEMPLATES}")
    print(f"  URL       : http://127.0.0.1:{port}/\n")
    app.run(host="0.0.0.0", port=port, debug=debug, threaded=True)
