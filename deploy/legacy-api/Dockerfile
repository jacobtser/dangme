# Production image for the legacy Flask backend (bot3tts), used by real-user testing.
# Build context is the REPO ROOT; the root .dockerignore sends only bot3tts/ and
# deploy/legacy-api/. bot3tts code is NOT modified; deployment-specific code lives here.
#
# Render: runtime docker, dockerContext ., dockerfilePath ./deploy/legacy-api/Dockerfile
#
# Translation is rules-only on Render's free plan: the MarianMT checkpoint is gitignored and
# excluded from the context, so TranslationService finds no model and uses the 12,930-pair
# rule dictionary. A >=2 GB plan + shipping the model would enable neural translation.
#
# Email: Render free blocks SMTP, so wsgi.py routes mail through the Gmail API (HTTPS).

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONUTF8=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends libsndfile1 ffmpeg curl \
    && rm -rf /var/lib/apt/lists/*

COPY bot3tts/requirements.txt .
# CPU-only torch (much smaller); transformers<5 (see scripts/legacy-constraints.txt);
# psycopg for Neon Postgres (DATABASE_URI=postgresql+psycopg://...).
RUN pip install --extra-index-url https://download.pytorch.org/whl/cpu \
        -r requirements.txt "transformers>=4.36,<5" "psycopg[binary]>=3.2"

COPY bot3tts/ .
COPY deploy/legacy-api/wsgi.py deploy/legacy-api/gmail_mailer.py ./

# translator/rules.py loads "MODEL TRAINER.json" from the working directory.
RUN cp data/MODEL_TRAINER.json "MODEL TRAINER.json" \
    && mkdir -p audio_cache static/audio_files \
    && useradd -m -u 10001 appuser && chown -R appuser:appuser /app

USER appuser

# Render injects $PORT. One worker (512 MB plan); threads keep TTS from blocking requests.
CMD ["sh", "-c", "gunicorn -w 1 --threads 4 -b 0.0.0.0:${PORT:-10000} --timeout 120 --access-logfile - wsgi:app"]
