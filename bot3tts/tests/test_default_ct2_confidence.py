"""Default (CT2) model: confidence + alternatives without changing the result."""

import routes


class FakeCT2:
    def __init__(self, hypotheses):
        self.hypotheses = hypotheses
        self.calls = []

    def translate_scored(self, text, alternatives=4):
        self.calls.append(text)
        return self.hypotheses


def _use_ct2(monkeypatch, fake):
    monkeypatch.setattr(routes, "new_translator_loaded", False)
    monkeypatch.setattr(routes.translator, "_get_ct2_neural", lambda: fake)


def test_default_returns_confidence_and_alternatives(monkeypatch):
    fake = FakeCT2([
        {"text": "Jokuɛ ɔ yaa sukuu.", "confidence": 0.88},
        {"text": "Jokuɛ ɔ ngɛ sukuu yae.", "confidence": 0.72},
        {"text": "jokuɛ ɔ yaa sukuu", "confidence": 0.70},  # duplicate of best
    ])
    _use_ct2(monkeypatch, fake)

    out = routes.do_translate_scored("The child is going to school.", "english", "dangme")

    assert out["translated_text"] == "Jokuɛ ɔ yaa sukuu."
    assert out["confidence"] == 0.88
    assert out["alternatives"] == [
        {"text": "Jokuɛ ɔ ngɛ sukuu yae.", "confidence": 0.72, "source": "model"}
    ]
    assert out["model"] == "default"


def test_digits_keep_the_unscored_number_path(monkeypatch):
    fake = FakeCT2([{"text": "should not be used", "confidence": 0.9}])
    _use_ct2(monkeypatch, fake)
    monkeypatch.setattr(routes, "_translate_unprotected", lambda t, f, to: ("number path", "neural-ct2"))

    out = routes.do_translate_scored("I have 3 goats.", "english", "dangme")

    assert out["translated_text"] == "number path"
    assert out["confidence"] is None
    assert out["alternatives"] == []
    assert fake.calls == []


def test_model_echo_falls_back_to_existing_path(monkeypatch):
    fake = FakeCT2([{"text": "Hello there.", "confidence": 0.5}])
    _use_ct2(monkeypatch, fake)
    monkeypatch.setattr(routes, "_translate_unprotected", lambda t, f, to: ("rule result", "rule-based"))

    out = routes.do_translate_scored("Hello there.", "english", "dangme")

    assert out["translated_text"] == "rule result"
    assert out["confidence"] is None


def test_dangme_to_english_is_not_scored_here(monkeypatch):
    fake = FakeCT2([{"text": "x", "confidence": 0.9}])
    _use_ct2(monkeypatch, fake)
    assert routes._ct2_default_scored("Jokuɛ ɔ yaa sukuu.", "dangme", "english") is None
    assert fake.calls == []


def test_no_ct2_model_returns_none(monkeypatch):
    monkeypatch.setattr(routes, "new_translator_loaded", False)
    monkeypatch.setattr(routes.translator, "_get_ct2_neural", lambda: None)
    assert routes._ct2_default_scored("The child is going to school.", "english", "dangme") is None


def test_chat_ai_is_student_only(client, monkeypatch):
    """Dangme Buddy answers students only (server-side, not just hidden UI)."""
    from types import SimpleNamespace

    monkeypatch.setattr(routes, "current_user", SimpleNamespace(user_type="general", is_authenticated=True))
    with client.application.test_request_context("/api/chat", method="POST", json={"message": "hi"}):
        client.application.config["LOGIN_DISABLED"] = False
        view = client.application.view_functions["chat_with_ai"]
        # login_required wraps the view; call the inner function directly.
        inner = getattr(view, "__wrapped__", view)
        inner = getattr(inner, "__wrapped__", inner)
        response, status = inner()
    assert status == 403
