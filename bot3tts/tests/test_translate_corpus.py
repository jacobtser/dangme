"""Corpus-first translation and greetings."""


def _post(client, text, frm="english", to="dangme"):
    return client.post(
        "/api/translate",
        json={"text": text, "from_language": frm, "to_language": to},
    ).get_json()


def test_greeting_comes_from_the_corpus_without_question_mark(auth_client):
    data = _post(auth_client, "Good morning")
    assert data["success"] and data["method"] == "corpus"
    assert data["translated_text"] and not data["translated_text"].endswith("?")
    for alt in data["alternatives"]:
        assert not alt["text"].endswith("?")


def test_phrase_with_several_forms_lists_alternatives(auth_client):
    data = _post(auth_client, "How are you?")
    assert data["method"] == "corpus"
    texts = [data["translated_text"]] + [a["text"] for a in data["alternatives"]]
    assert len(texts) >= 2
    # A question keeps its question mark.
    assert any(t.endswith("?") for t in texts)


def test_dangme_to_english_from_corpus(auth_client):
    data = _post(auth_client, "I na mo si.", "dangme", "english")
    assert data["success"] and data["method"] == "corpus"
    assert "thank" in data["translated_text"].lower()


def test_low_memory_falls_back_instead_of_crashing(auth_client, monkeypatch):
    import routes
    import translation_models as tm

    spec = tm.TranslationModelSpec(
        id="v2-en2dag", label="t", direction="en2dag", from_language="english",
        to_language="dangme", path="/nowhere", env_var=tm.ENV_EN2DAG,
    )
    monkeypatch.setattr(tm, "resolve_spec", lambda model_id: spec)
    monkeypatch.setattr(tm, "resident_bytes", lambda: 10 ** 10)  # far over the limit
    tm.reset_active_model()
    monkeypatch.setattr(routes, "do_translate", lambda t, f, to: ("version one", "rule-based"))
    data = auth_client.post(
        "/api/translate",
        json={"text": "Please open the blue door", "from_language": "english",
              "to_language": "dangme", "model": "v2-en2dag"},
    ).get_json()
    assert data["success"] and data["translated_text"] == "version one"
    assert data["model_fallback"] == "model-failed"


def test_clean_spelling_is_preferred(auth_client):
    data = _post(auth_client, "How are you?")
    best = data["translated_text"]
    assert not any("Ͱ" <= ch <= "Ͽ" for ch in best)
    assert best.endswith("?")


def test_unknown_model_is_rejected_before_corpus(auth_client):
    resp = auth_client.post(
        "/api/translate",
        json={"text": "Good morning", "from_language": "english", "to_language": "dangme", "model": "no-such-model"},
    )
    assert resp.status_code == 400
