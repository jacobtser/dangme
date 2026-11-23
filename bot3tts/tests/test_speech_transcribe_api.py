"""Route tests for the Voice Translator speech-to-text endpoint."""

from __future__ import annotations

from io import BytesIO

import pytest


WEBM_AUDIO = b"\x1a\x45\xdf\xa3" + (b"\x00" * 2048)
WAV_AUDIO = b"RIFF" + (b"\x00" * 4) + b"WAVE" + (b"\x00" * 2048)


class FakeResponse:
    def __init__(self, status_code=200, payload=None, text=""):
        self.status_code = status_code
        self._payload = payload or {}
        self.text = text

    def json(self):
        return self._payload


def _post_audio(client, audio=WEBM_AUDIO, filename="voice-note.webm", mime="audio/webm"):
    return client.post(
        "/api/speech/transcribe",
        data={
            "audio": (BytesIO(audio), filename, mime),
            "language": "en",
        },
        content_type="multipart/form-data",
    )


@pytest.fixture
def stt_client(client, monkeypatch):
    """Client with login disabled and a deterministic test API key."""
    monkeypatch.setitem(client.application.config, "LOGIN_DISABLED", True)
    import routes

    monkeypatch.setattr(routes, "GROQ_API_KEY", "test-groq-key")
    return client


def test_transcribe_returns_whisper_text(stt_client, monkeypatch):
    import routes

    captured = {}

    def fake_post(url, headers=None, data=None, files=None, timeout=None):
        captured.update(
            {
                "url": url,
                "headers": headers or {},
                "data": data or {},
                "files": files or {},
                "timeout": timeout,
            }
        )
        return FakeResponse(payload={"text": "Good morning, how are you?"})

    monkeypatch.setattr(routes.requests, "post", fake_post)

    response = _post_audio(stt_client)

    assert response.status_code == 200
    body = response.get_json()
    assert body["success"] is True
    assert body["text"] == "Good morning, how are you?"
    assert body["language"] == "en"
    assert captured["url"].endswith("/audio/transcriptions")
    assert captured["headers"]["Authorization"] == "Bearer test-groq-key"
    assert captured["data"]["model"] == routes.GROQ_STT_MODEL
    assert captured["data"]["language"] == "en"
    assert captured["files"]["file"][0] == "voice-note.webm"
    assert captured["timeout"] == 60


def test_transcribe_accepts_wav_container(stt_client, monkeypatch):
    import routes

    monkeypatch.setattr(
        routes.requests,
        "post",
        lambda *args, **kwargs: FakeResponse(payload={"text": "Thank you"}),
    )

    response = _post_audio(stt_client, audio=WAV_AUDIO, filename="voice-note.wav", mime="audio/wav")

    assert response.status_code == 200
    assert response.get_json()["text"] == "Thank you"


def test_transcribe_rejects_missing_audio(stt_client):
    response = stt_client.post("/api/speech/transcribe", data={}, content_type="multipart/form-data")
    assert response.status_code == 400
    assert response.get_json()["success"] is False


def test_transcribe_rejects_unknown_audio_type(stt_client):
    response = _post_audio(
        stt_client,
        audio=b"not really audio" * 200,
        filename="voice-note.bin",
        mime="application/octet-stream",
    )
    assert response.status_code == 415
    assert response.get_json()["success"] is False


def test_transcribe_rejects_invalid_container(stt_client):
    response = _post_audio(stt_client, audio=b"garbage" * 500)
    assert response.status_code == 415
    assert response.get_json()["success"] is False


def test_transcribe_reports_empty_speech(stt_client, monkeypatch):
    import routes

    monkeypatch.setattr(
        routes.requests,
        "post",
        lambda *args, **kwargs: FakeResponse(payload={"text": "   "}),
    )

    response = _post_audio(stt_client)
    assert response.status_code == 422
    assert "No speech" in response.get_json()["error"]


def test_transcribe_handles_groq_rate_limit(stt_client, monkeypatch):
    import routes

    monkeypatch.setattr(
        routes.requests,
        "post",
        lambda *args, **kwargs: FakeResponse(status_code=429, text="rate limited"),
    )

    response = _post_audio(stt_client)
    assert response.status_code == 429
    assert response.get_json()["success"] is False


def test_transcribe_requires_login(client, monkeypatch):
    monkeypatch.setitem(client.application.config, "LOGIN_DISABLED", False)
    response = _post_audio(client)
    assert response.status_code in (302, 401)
