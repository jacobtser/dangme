"""
web_app.py — Local web interface for the Dangme ⇄ English NMT translator.

Runs a lightweight Flask server at http://127.0.0.1:5000
with a clean HTML/JS UI for interactive translation.

Usage:
    python web_app.py
"""

import os
import sys

import config
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)

# ── HTML template (embedded — no external files needed) ──────────────────────
HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dangme ⇄ English Translator</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      background: #f0f4f8;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 40px 20px;
    }
    h1 {
      color: #1a365d;
      font-size: 2rem;
      margin-bottom: 6px;
    }
    .subtitle {
      color: #4a5568;
      margin-bottom: 36px;
      font-size: 0.95rem;
    }
    .card {
      background: white;
      border-radius: 16px;
      box-shadow: 0 4px 24px rgba(0,0,0,0.10);
      padding: 32px;
      width: 100%;
      max-width: 780px;
    }
    .direction-row {
      display: flex;
      gap: 12px;
      margin-bottom: 20px;
    }
    .direction-btn {
      flex: 1;
      padding: 12px;
      border: 2px solid #e2e8f0;
      border-radius: 10px;
      cursor: pointer;
      background: white;
      font-size: 0.95rem;
      color: #4a5568;
      transition: all .2s;
    }
    .direction-btn.active {
      border-color: #3182ce;
      background: #ebf8ff;
      color: #2b6cb0;
      font-weight: 600;
    }
    label {
      display: block;
      font-size: 0.85rem;
      color: #718096;
      margin-bottom: 6px;
      font-weight: 500;
    }
    textarea {
      width: 100%;
      height: 120px;
      border: 2px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
      font-size: 1rem;
      resize: vertical;
      transition: border .2s;
      font-family: inherit;
    }
    textarea:focus {
      outline: none;
      border-color: #3182ce;
    }
    .btn-row {
      display: flex;
      gap: 10px;
      margin: 16px 0;
    }
    button.translate-btn {
      background: #3182ce;
      color: white;
      border: none;
      border-radius: 10px;
      padding: 12px 32px;
      font-size: 1rem;
      cursor: pointer;
      font-weight: 600;
      transition: background .2s;
    }
    button.translate-btn:hover { background: #2c5282; }
    button.translate-btn:disabled { background: #a0aec0; cursor: not-allowed; }
    button.clear-btn {
      background: #edf2f7;
      color: #4a5568;
      border: none;
      border-radius: 10px;
      padding: 12px 20px;
      font-size: 1rem;
      cursor: pointer;
      transition: background .2s;
    }
    button.clear-btn:hover { background: #e2e8f0; }
    .result-box {
      background: #f7fafc;
      border: 2px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px;
      min-height: 90px;
      font-size: 1.05rem;
      color: #2d3748;
      line-height: 1.6;
      word-break: break-word;
    }
    .meta {
      font-size: 0.80rem;
      color: #a0aec0;
      margin-top: 8px;
    }
    .error { color: #e53e3e; }
    .spinner {
      display: inline-block;
      width: 18px; height: 18px;
      border: 3px solid #bee3f8;
      border-top-color: #3182ce;
      border-radius: 50%;
      animation: spin .7s linear infinite;
      vertical-align: middle;
      margin-right: 8px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    hr { border: none; border-top: 1px solid #e2e8f0; margin: 24px 0; }
    .history { margin-top: 16px; }
    .history h3 { font-size: 0.9rem; color: #718096; margin-bottom: 12px; }
    .history-item {
      padding: 10px 14px;
      border-radius: 8px;
      background: #f7fafc;
      margin-bottom: 8px;
      font-size: 0.88rem;
      cursor: pointer;
      transition: background .15s;
    }
    .history-item:hover { background: #ebf8ff; }
    .history-src { color: #4a5568; font-weight: 500; }
    .history-tgt { color: #2b6cb0; margin-top: 2px; }
  </style>
</head>
<body>
  <h1>🌐 Dangme ⇄ English</h1>
  <p class="subtitle">Neural Machine Translation — Powered by fine-tuned MarianMT</p>

  <div class="card">
    <div class="direction-row">
      <button class="direction-btn active" id="btn-en2dag" onclick="setDir('en2dag')">
        🇬🇧 English → Dangme
      </button>
      <button class="direction-btn" id="btn-dag2en" onclick="setDir('dag2en')">
        🇬🇭 Dangme → English
      </button>
    </div>

    <label id="src-label">English text</label>
    <textarea id="src-text" placeholder="Type or paste text to translate…" oninput="autoResize(this)"></textarea>

    <div class="btn-row">
      <button class="translate-btn" id="translate-btn" onclick="translate()">Translate</button>
      <button class="clear-btn" onclick="clearAll()">Clear</button>
    </div>

    <label>Translation</label>
    <div class="result-box" id="result">—</div>
    <p class="meta" id="meta"></p>

    <hr>
    <div class="history">
      <h3>Recent Translations</h3>
      <div id="history-list"></div>
    </div>
  </div>

  <script>
    let direction = 'en2dag';
    let history   = [];

    function setDir(d) {
      direction = d;
      document.getElementById('btn-en2dag').classList.toggle('active', d === 'en2dag');
      document.getElementById('btn-dag2en').classList.toggle('active', d === 'dag2en');
      document.getElementById('src-label').textContent =
        d === 'en2dag' ? 'English text' : 'Dangme text';
      document.getElementById('src-text').placeholder =
        d === 'en2dag' ? 'Type English here…' : 'Type Dangme here…';
    }

    async function translate() {
      const text = document.getElementById('src-text').value.trim();
      if (!text) return;

      const btn = document.getElementById('translate-btn');
      const res = document.getElementById('result');
      btn.disabled = true;
      res.innerHTML = '<span class="spinner"></span>Translating…';
      document.getElementById('meta').textContent = '';

      try {
        const resp = await fetch('/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, direction })
        });
        const data = await resp.json();
        if (data.error) {
          res.innerHTML = `<span class="error">Error: ${data.error}</span>`;
        } else {
          res.textContent = data.translation;
          const conf = data.confidence ? ` | Confidence: ${(data.confidence * 100).toFixed(1)}%` : '';
          document.getElementById('meta').textContent =
            `Latency: ${data.latency_ms}ms${conf}`;
          addHistory(text, data.translation);
        }
      } catch (e) {
        res.innerHTML = `<span class="error">Network error: ${e.message}</span>`;
      } finally {
        btn.disabled = false;
      }
    }

    function addHistory(src, tgt) {
      history.unshift({ src, tgt });
      if (history.length > 10) history.pop();
      renderHistory();
    }

    function renderHistory() {
      const el = document.getElementById('history-list');
      el.innerHTML = history.map((h, i) =>
        `<div class="history-item" onclick="loadHistory(${i})">
           <div class="history-src">${escapeHtml(h.src)}</div>
           <div class="history-tgt">${escapeHtml(h.tgt)}</div>
         </div>`
      ).join('');
    }

    function loadHistory(i) {
      document.getElementById('src-text').value = history[i].src;
      document.getElementById('result').textContent = history[i].tgt;
    }

    function clearAll() {
      document.getElementById('src-text').value = '';
      document.getElementById('result').textContent = '—';
      document.getElementById('meta').textContent = '';
    }

    function autoResize(el) {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
    }

    function escapeHtml(s) {
      return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    }

    document.getElementById('src-text').addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.ctrlKey) translate();
    });
  </script>
</body>
</html>
"""


def create_app():
    """Create and configure the Flask app."""
    try:
        from flask import Flask, jsonify, request
    except ImportError:
        raise ImportError(
            "Flask is not installed. Install it with: pip install flask"
        )

    from inference import Translator

    app       = Flask(__name__)
    translator = Translator()

    @app.route("/")
    def index():
        return HTML_TEMPLATE

    @app.route("/translate", methods=["POST"])
    def translate():
        data      = request.get_json(force=True)
        text      = data.get("text", "").strip()
        direction = data.get("direction", "en2dag")

        if not text:
            return jsonify({"error": "No text provided"}), 400

        if direction not in ("en2dag", "dag2en"):
            return jsonify({"error": "Invalid direction"}), 400

        try:
            result = translator.translate(text, direction=direction)
            return jsonify({
                "translation": result["translation"],
                "confidence":  result.get("confidence"),
                "latency_ms":  result["latency_ms"],
            })
        except Exception as e:
            logger.error(f"Translation error: {e}")
            return jsonify({"error": str(e)}), 500

    @app.route("/health")
    def health():
        return jsonify({"status": "ok", "model_dir": config.BEST_MODEL_DIR})

    return app


def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default=config.WEB_HOST)
    parser.add_argument("--port", type=int, default=config.WEB_PORT)
    args = parser.parse_args()

    app = create_app()
    print(f"\n🌐 Dangme Translator UI running at http://{args.host}:{args.port}")
    print("   Press Ctrl+C to stop.\n")
    # threaded=True keeps audio/TTS requests from blocking translation.
    app.run(host=args.host, port=args.port, debug=False, threaded=True)


if __name__ == "__main__":
    main()
