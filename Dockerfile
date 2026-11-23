FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# System libraries used by librosa / soundfile / audio decoding.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libsndfile1 \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN mkdir -p audio_cache static/audio_files /data \
    && useradd -m -u 10001 appuser \
    && chown -R appuser:appuser /app /data

USER appuser

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
    CMD curl -fsS http://127.0.0.1:10000/health || exit 1

# One worker by default: the translation models are memory-heavy, and the
# in-memory rate limiter is only shared when REDIS_URL is set.  Increase
# WEB_CONCURRENCY after configuring Redis and enough RAM.
CMD ["sh", "-c", "gunicorn -w ${WEB_CONCURRENCY:-1} -b 0.0.0.0:10000 --timeout 180 --access-logfile - app:app"]
