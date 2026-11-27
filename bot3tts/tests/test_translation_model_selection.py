import pytest

import routes
import translation_models as model_registry
from translation_models import (
    ENV_DAG2EN,
    ENV_EN2DAG,
    TranslationModelSpec,
    available_specs,
    public_models,
    resolve_spec,
    split_text_for_model,
)


def _spec(model_id="v2-en2dag", direction="en2dag", from_lang="english", to_lang="dangme"):
    return TranslationModelSpec(
        id=model_id,
        label=f"Test {model_id}",
        direction=direction,
        from_language=from_lang,
        to_language=to_lang,
        env_var=ENV_EN2DAG if direction == "en2dag" else ENV_DAG2EN,
        path=r"C:\fake\model",
    )


class FakeModel:
    def __init__(self, outcome=None):
        self.outcome = outcome
        self.calls = []

    def translate(self, text):
        self.calls.append(text)
        if isinstance(self.outcome, Exception):
            raise self.outcome
        return self.outcome or ("V2 translation", False)


def _tokens(text):
    return len(text.split())


def test_split_text_keeps_sentences_separate():
    text = "One two three. Four five six. Seven eight nine."
    assert split_text_for_model(text, _tokens, max_tokens=20) == [
        "One two three.",
        "Four five six.",
        "Seven eight nine.",
    ]


def test_split_long_sentence_into_token_safe_pieces():
    text = " ".join(f"w{i}" for i in range(25))
    chunks = split_text_for_model(text, _tokens, max_tokens=10)
    assert chunks
    assert all(_tokens(chunk) <= 10 for chunk in chunks)
    assert " ".join(chunks) == text


def test_no_checkpoint_without_env(monkeypatch):
    monkeypatch.delenv(ENV_EN2DAG, raising=False)
    monkeypatch.delenv(ENV_DAG2EN, raising=False)
    assert available_specs() == []
    assert [model["id"] for model in public_models()] == ["default"]


def test_checkpoint_discovery_uses_env_allowlist(tmp_path, monkeypatch):
    for folder in ("en2dag", "dag2en"):
        checkpoints = tmp_path / folder
        checkpoints.mkdir()
        (checkpoints / "config.json").write_text("{}", encoding="utf-8")
        (checkpoints / "model.safetensors").write_bytes(b"fake-weights")
    monkeypatch.setenv(ENV_EN2DAG, str(tmp_path / "en2dag"))
    monkeypatch.setenv(ENV_DAG2EN, str(tmp_path / "dag2en"))

    specs = {spec.id: spec for spec in available_specs()}
    assert set(specs) == {"v2-en2dag", "v2-dag2en"}
    assert specs["v2-en2dag"].direction == "en2dag"
    assert specs["v2-dag2en"].direction == "dag2en"
    assert resolve_spec("v2_en2dag").id == "v2-en2dag"
    assert resolve_spec("default") is None

    models = public_models()
    assert [model["id"] for model in models] == ["default", "v2-en2dag", "v2-dag2en"]
    assert all("path" not in model for model in models)


def test_unknown_model_raises(monkeypatch):
    monkeypatch.delenv(ENV_EN2DAG, raising=False)
    monkeypatch.delenv(ENV_DAG2EN, raising=False)
    with pytest.raises(model_registry.UnknownTranslationModel):
        resolve_spec("not-a-real-model")


def test_models_endpoint_is_public_and_lists_configured_models(client, monkeypatch):
    monkeypatch.setattr(model_registry, "available_specs", lambda: [_spec()])

    response = client.get("/api/translate/models")
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert [model["id"] for model in data["models"]] == ["default", "v2-en2dag"]


def test_default_request_keeps_existing_translation_pipeline(auth_client, monkeypatch):
    monkeypatch.setattr(model_registry, "resolve_spec", lambda model_id: None)
    monkeypatch.setattr(
        routes, "do_translate", lambda text, from_lang, to_lang: ("default result", "neural")
    )

    response = auth_client.post(
        "/api/translate",
        json={"text": "Good morning", "from_language": "english", "to_language": "dangme"},
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["translated_text"] == "default result"
    assert data["method"] == "neural"
    assert data["model"] == "default"
    assert data["needs_review"] is False
    assert data["model_fallback"] is None


def test_unknown_model_is_rejected(auth_client, monkeypatch):
    monkeypatch.delenv(ENV_EN2DAG, raising=False)
    monkeypatch.delenv(ENV_DAG2EN, raising=False)
    response = auth_client.post(
        "/api/translate",
        json={"text": "Hello", "model": "mystery-model"},
    )
    assert response.status_code == 400
    data = response.get_json()
    assert data["success"] is False
    assert "Unknown translation model" in data["error"]


def test_selected_v2_model_is_used_and_marked_for_review(auth_client, monkeypatch):
    spec = _spec()
    fake = FakeModel(("V2 translation", False))
    monkeypatch.setattr(
        model_registry,
        "resolve_spec",
        lambda model_id: spec if model_id == "v2-en2dag" else None,
    )
    monkeypatch.setattr(model_registry, "get_model", lambda resolved: fake)

    def unexpected_default(*args, **kwargs):
        pytest.fail("Default pipeline must not be used when the selected model succeeds")

    monkeypatch.setattr(routes, "do_translate", unexpected_default)

    response = auth_client.post(
        "/api/translate",
        json={
            "text": "Good morning",
            "from_language": "english",
            "to_language": "dangme",
            "model": "v2-en2dag",
        },
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["translated_text"] == "V2 translation"
    assert data["method"] == "neural:v2-en2dag"
    assert data["model"] == "v2-en2dag"
    assert data["needs_review"] is True
    assert data["model_fallback"] is None


def test_wrong_direction_falls_back_without_review_flag(auth_client, monkeypatch):
    spec = _spec()
    monkeypatch.setattr(model_registry, "resolve_spec", lambda model_id: spec)
    monkeypatch.setattr(model_registry, "get_model", lambda resolved: FakeModel())
    monkeypatch.setattr(
        routes,
        "do_translate",
        lambda text, from_lang, to_lang: ("dictionary result", "rule-based"),
    )

    response = auth_client.post(
        "/api/translate",
        json={
            "text": "A nɔ́ nɛ",
            "from_language": "dangme",
            "to_language": "english",
            "model": "v2-en2dag",
        },
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["translated_text"] == "dictionary result"
    assert data["model"] == "default"
    assert data["needs_review"] is False
    assert data["model_fallback"] == "direction-not-supported"


def test_model_error_falls_back_without_breaking_translation(auth_client, monkeypatch):
    spec = _spec()
    monkeypatch.setattr(model_registry, "resolve_spec", lambda model_id: spec)
    monkeypatch.setattr(
        model_registry,
        "get_model",
        lambda resolved: FakeModel(RuntimeError("checkpoint unavailable")),
    )
    monkeypatch.setattr(
        routes,
        "do_translate",
        lambda text, from_lang, to_lang: ("default result", "neural"),
    )

    response = auth_client.post(
        "/api/translate",
        json={
            "text": "Good morning",
            "from_language": "english",
            "to_language": "dangme",
            "model": "v2-en2dag",
        },
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["translated_text"] == "default result"
    assert data["model"] == "default"
    assert data["needs_review"] is False
    assert data["model_fallback"] == "model-failed"
