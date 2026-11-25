"""Route tests for the chat translation preflight and /api/chat interception."""

from __future__ import annotations


def _post(client, path, payload):
    return client.post(path, json=payload)


def test_chat_route_not_translated_when_general(client, monkeypatch):
    """Ordinary chat should not be routed to the translation system."""
    monkeypatch.setitem(client.application.config, "LOGIN_DISABLED", True)

    called = {}
    def fake_translate(text, from_lang, to_lang):
        called["called"] = True
        return f"[{text}]", "neural"
    import routes
    monkeypatch.setattr(routes, "do_translate", fake_translate)

    response = _post(client, "/api/chat/route", {
        "message": "Tell me about Dangme vowels.",
        "input_language": "english",
        "response_language": "dangme",
    })
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["routed"] is False
    assert "called" not in called


def test_chat_route_translates_phrase(client, monkeypatch):
    """Explicit translation requests go through do_translate, not the LLM."""
    monkeypatch.setitem(client.application.config, "LOGIN_DISABLED", True)

    calls = []
    def fake_translate(text, from_lang, to_lang):
        calls.append((text, from_lang, to_lang))
        return "ma kɛ", "neural"
    import routes
    monkeypatch.setattr(routes, "do_translate", fake_translate)

    response = _post(client, "/api/chat/route", {
        "message": "How do you say good morning in Dangme?",
        "input_language": "english",
        "response_language": "english",
    })
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["routed"] is True
    assert data["answer"] == "ma kɛ"
    assert data["original"] == "good morning"
    assert data["from_language"] == "english"
    assert data["to_language"] == "dangme"
    assert calls == [("good morning", "english", "dangme")]


def test_chat_route_missing_phrase_asks_for_clarification(client, monkeypatch):
    """No random AI guesses when the phrase is missing."""
    monkeypatch.setitem(client.application.config, "LOGIN_DISABLED", True)
    import routes
    monkeypatch.setattr(routes, "do_translate", lambda text, from_lang, to_lang: (text, "none"))

    response = _post(client, "/api/chat/route", {
        "message": "How do you say this in Dangme?",
        "input_language": "english",
        "response_language": "dangme",
    })
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is False
    assert data["routed"] is True
    assert data["reason"] == "missing_phrase"
    assert "phrase" in data["error"].lower()


def test_chat_api_intercepts_translation_before_ai(client, monkeypatch):
    """The /api/chat endpoint handles translation requests itself."""
    monkeypatch.setitem(client.application.config, "LOGIN_DISABLED", True)
    import routes

    ai_called = []
    def fake_call_groq(prompt):
        ai_called.append(True)
        return {"success": True, "response": "AI should not be reached", "provider": "Groq"}

    calls = []
    def fake_translate(text, from_lang, to_lang):
        calls.append((text, from_lang, to_lang))
        return "ma kɛ", "neural"

    monkeypatch.setattr(routes, "call_groq", fake_call_groq)
    monkeypatch.setattr(routes, "do_translate", fake_translate)

    response = _post(client, "/api/chat", {
        "message": "What is good morning in Dangme?",
        "input_language": "english",
        "response_language": "english",
    })
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["routed"] is True
    assert data["answer"] == "ma kɛ"
    assert ai_called == []


def test_chat_api_general_still_allows_ai(client, monkeypatch):
    """General chat is not blocked by the translation preflight."""
    monkeypatch.setitem(client.application.config, "LOGIN_DISABLED", True)
    import routes

    calls = []
    def fake_call_groq(prompt):
        calls.append(prompt)
        return {"success": True, "response": "Hello there", "provider": "Groq"}
    monkeypatch.setattr(routes, "call_groq", fake_call_groq)
    # The route only calls Groq when a key is configured. CI has no .env, so
    # set a dummy key; the fake above means no network call is made.
    monkeypatch.setattr(routes, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(routes, "do_translate", lambda text, from_lang, to_lang: (text, "none"))

    response = _post(client, "/api/chat", {
        "message": "Hello, how are you?",
        "input_language": "english",
        "response_language": "english",
    })
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["routed"] is False
    assert data["answer"] == "Hello there"
    assert len(calls) == 1
