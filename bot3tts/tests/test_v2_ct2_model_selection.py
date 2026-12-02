import pytest

import routes
import translation_models as model_registry
from translation_models import (
    ENV_DAG2EN,
    ENV_EN2DAG,
    TextTooLong,
    TranslationModelSpec,
    available_specs,
    public_models,
    resolve_spec,
)


def _fake_ct2(tmp_path, direction, model_id):
    path = tmp_path / model_id
    path.mkdir()
    (path / "config.json").write_text("{}", encoding="utf-8")
    (path / "model.bin").write_bytes(b"x" * (1024 * 1024 + 1))
    return str(path)


def _spec(model_id="v2-en2dag", direction="en2dag", from_lang="english", to_lang="dangme"):
    return TranslationModelSpec(
        id=model_id,
        label=f"Test {model_id}",
        direction=direction,
        from_language=from_lang,
        to_language=to_lang,
        path=r"C:\fake\ct2-model",
        env_var=ENV_EN2DAG if direction == "en2dag" else ENV_DAG2EN,
    )


class FakeModel:
    def __init__(self, outcome="V2 translation"):
        self.outcome = outcome
        self.calls = []

    def translate(self, text):
        self.calls.append(text)
        if isinstance(self.outcome, Exception):
            raise self.outcome
        return self.outcome


class PassthroughGuard:
    """Minimal noun guard that forwards text to the V2 callback."""

    def __init__(self):
        self.calls = []

    def translate(self, text, from_lang, to_lang, translate_fn):
        self.calls.append((text, from_lang, to_lang))
        result, method = translate_fn(text, from_lang, to_lang)
        return result, 0, method


class MaskingGuard:
    """Mimic a protected name being masked, translated, then restored."""

    def __init__(self, name="Kwame Nkrumah"):
        self.name = name
        self.seen = []

    def translate(self, text, from_lang, to_lang, translate_fn):
        masked = text.replace(self.name, "ZQX0QXZ")
        self.seen.append(masked)
        translated, method = translate_fn(masked, from_lang, to_lang)
        return translated.replace("ZQX0QXZ", self.name), 1, method


def test_no_checkpoint_without_env_or_default(monkeypatch):
    monkeypatch.delenv(ENV_EN2DAG, raising=False)
    monkeypatch.delenv(ENV_DAG2EN, raising=False)
    monkeypatch.setattr(model_registry, "DEFAULT_CT2_PATHS", {})
    assert available_specs() == []
    assert [model["id"] for model in public_models()] == ["default"]


def test_checkpoint_discovery_uses_allowlist(tmp_path, monkeypatch):
    en = _fake_ct2(tmp_path, "en2dag", "en2dag_int8")
    da = _fake_ct2(tmp_path, "dag2en", "dag2en_int8")
    monkeypatch.delenv(ENV_EN2DAG, raising=False)
    monkeypatch.delenv(ENV_DAG2EN, raising=False)
    monkeypatch.setattr(
        model_registry,
        "DEFAULT_CT2_PATHS",
        {"v2-en2dag": en, "v2-dag2en": da},
    )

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
    monkeypatch.setattr(model_registry, "DEFAULT_CT2_PATHS", {})
    with pytest.raises(model_registry.UnknownTranslationModel):
        resolve_spec("not-a-real-model")


def test_models_endpoint_is_public_and_carries_copy(client, monkeypatch):
    monkeypatch.setattr(model_registry, "available_specs", lambda: [_spec()])

    response = client.get("/api/translate/models")
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert [model["id"] for model in data["models"]] == ["default", "v2-en2dag"]
    assert data["copy"]["selector_label"] == "Translation version"
    assert data["max_chars"] == model_registry.MAX_SOURCE_CHARS


def test_default_request_keeps_existing_translation_pipeline(auth_client, monkeypatch):
    monkeypatch.setattr(model_registry, "resolve_spec", lambda model_id: None)
    monkeypatch.setattr(
        routes, "do_translate", lambda text, from_lang, to_lang: ("default result", "neural")
    )
    # Without a scorable model the default path is exactly do_translate. The
    # scored CT2 path is covered in test_default_ct2_confidence.py.
    monkeypatch.setattr(routes, "new_translator_loaded", False)
    monkeypatch.setattr(routes.translator, "_get_ct2_neural", lambda: None)

    response = auth_client.post(
        "/api/translate",
        json={"text": "Please open the blue door", "from_language": "english", "to_language": "dangme"},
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
    monkeypatch.setattr(model_registry, "DEFAULT_CT2_PATHS", {})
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
    fake = FakeModel("V2 translation")
    monkeypatch.setattr(
        model_registry,
        "resolve_spec",
        lambda model_id: spec if model_id == "v2-en2dag" else None,
    )
    monkeypatch.setattr(
        model_registry,
        "translate_with_model_scored",
        lambda resolved, value, n=3: [{"text": fake.translate(value), "confidence": 0.9}],
    )
    guard = PassthroughGuard()
    monkeypatch.setattr(routes, "noun_guard", guard)

    def unexpected_default(*args, **kwargs):
        pytest.fail("Default pipeline must not be used when the selected model succeeds")

    monkeypatch.setattr(routes, "do_translate", unexpected_default)

    response = auth_client.post(
        "/api/translate",
        json={
            "text": "Please open the blue door",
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
    assert fake.calls == ["Please open the blue door"]
    assert guard.calls == [("Please open the blue door", "english", "dangme")]


def test_v2_translation_uses_noun_guard_with_model_callback(auth_client, monkeypatch):
    spec = _spec()
    fake = FakeModel("V2 translation of ZQX0QXZ")
    guard = MaskingGuard()
    monkeypatch.setattr(model_registry, "resolve_spec", lambda model_id: spec)
    monkeypatch.setattr(
        model_registry,
        "translate_with_model_scored",
        lambda resolved, value, n=3: [{"text": fake.translate(value), "confidence": 0.9}],
    )
    monkeypatch.setattr(routes, "noun_guard", guard)
    monkeypatch.setattr(
        routes,
        "do_translate",
        lambda text, from_lang, to_lang: pytest.fail("Default path must not run"),
    )

    response = auth_client.post(
        "/api/translate",
        json={
            "text": "Please open the blue door Kwame Nkrumah",
            "from_language": "english",
            "to_language": "dangme",
            "model": "v2-en2dag",
        },
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["translated_text"] == "V2 translation of Kwame Nkrumah"
    assert data["method"] == "protected+neural:v2-en2dag"
    assert guard.seen == ["Please open the blue door ZQX0QXZ"]
    assert fake.calls == ["Please open the blue door ZQX0QXZ"]


def test_wrong_direction_falls_back_without_review_flag(auth_client, monkeypatch):
    spec = _spec()
    monkeypatch.setattr(model_registry, "resolve_spec", lambda model_id: spec)
    monkeypatch.setattr(
        model_registry,
        "translate_with_model_scored",
        pytest.fail,  # wrong-direction requests must never touch a V2 model
    )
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
    def fail_model(resolved, value, n=3):
        raise RuntimeError("checkpoint unavailable")

    monkeypatch.setattr(model_registry, "translate_with_model_scored", fail_model)
    monkeypatch.setattr(routes, "noun_guard", PassthroughGuard())
    monkeypatch.setattr(
        routes,
        "do_translate",
        lambda text, from_lang, to_lang: ("default result", "neural"),
    )

    response = auth_client.post(
        "/api/translate",
        json={
            "text": "Please open the blue door",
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


def test_oversized_v2_request_is_rejected(auth_client, monkeypatch):
    spec = _spec()
    monkeypatch.setattr(model_registry, "resolve_spec", lambda model_id: spec)
    def too_long(resolved, value, n=3):
        raise TextTooLong(model_registry.PUBLIC_COPY["long_text_error"])

    monkeypatch.setattr(model_registry, "translate_with_model_scored", too_long)
    monkeypatch.setattr(routes, "noun_guard", PassthroughGuard())

    response = auth_client.post(
        "/api/translate",
        json={
            "text": "word " * 400,
            "from_language": "english",
            "to_language": "dangme",
            "model": "v2-en2dag",
        },
    )
    assert response.status_code == 413
    data = response.get_json()
    assert data["success"] is False
    assert "one short sentence" in data["error"]


class RecordingTokenizer:
    def __init__(self):
        self.encode_calls = []
        self.source_ids = [42, 2]  # MarianTokenizer.encode() appends EOS (id 2).

    def encode(self, text, *args, **kwargs):
        self.encode_calls.append((text, args, kwargs))
        return list(self.source_ids)

    def convert_ids_to_tokens(self, ids):
        return ["Hello", "</s>"] if list(ids) == self.source_ids else [str(i) for i in ids]

    def convert_tokens_to_ids(self, tokens):
        return [2 if token == "</s>" else 42 for token in tokens]

    def decode(self, ids, **kwargs):
        return "V2 output"


class RecordingTranslator:
    def __init__(self):
        self.batches = []

    def translate_batch(self, batch, **kwargs):
        self.batches.append((batch, kwargs))

        class Result:
            hypotheses = [["V2", "output", "</s>"]]
            scores = [-0.1]

        return [Result()]


def test_marian_eos_token_is_kept_for_ct2(monkeypatch):
    """Regression: dropping EOS changes beam output versus the live CT2 service."""
    model = model_registry.CT2Model(_spec())
    tokenizer = RecordingTokenizer()
    translator = RecordingTranslator()
    monkeypatch.setattr(model, "_ensure_loaded", lambda: (translator, tokenizer))

    assert model.token_count("  Hello  ") == 2
    assert tokenizer.encode_calls[-1] == ("Hello", (), {})

    assert model.translate("  Hello  ") == "V2 output"
    assert tokenizer.encode_calls[-1] == ("Hello", (), {})
    assert translator.batches[0][0] == [["Hello", "</s>"]]


def test_translate_with_model_uses_resident_model_for_whole_call(monkeypatch):
    spec = _spec()
    fake = FakeModel("V2 output")
    calls = []

    def get_model(resolved):
        calls.append("get_model")
        return fake

    monkeypatch.setattr(model_registry, "get_model", get_model)
    assert model_registry.translate_with_model(spec, "  Hello  ") == "V2 output"
    assert calls == ["get_model"]
    assert fake.calls == ["  Hello  "]
