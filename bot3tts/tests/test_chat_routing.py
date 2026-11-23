"""The chat assistant must route real translations to the translation system."""

from chat_routing import detect_translation_request


def test_plain_english_translation_request():
    request = detect_translation_request(
        "How do you say good morning in Dangme?", "english", "english"
    )
    assert request is not None
    assert request.phrase == "good morning"
    assert request.from_language == "english"
    assert request.to_language == "dangme"
    assert request.needs_clarification is False


def test_quoted_phrase_and_explicit_target():
    request = detect_translation_request(
        "Please translate 'the book is on the table' into Dangme.", "english", "english"
    )
    assert request is not None
    assert request.phrase == "the book is on the table"
    assert request.to_language == "dangme"


def test_target_named_first():
    request = detect_translation_request(
        "In Dangme, how do you say thank you?", "english", "english"
    )
    assert request is not None
    assert request.phrase == "thank you"
    assert request.to_language == "dangme"


def test_dangme_word_into_english():
    request = detect_translation_request(
        'What does "m\u00e3" mean in English?', "english", "english"
    )
    assert request is not None
    assert request.phrase == "m\u00e3"
    assert request.from_language == "dangme"
    assert request.to_language == "english"


def test_this_language_uses_reply_language():
    request = detect_translation_request(
        "How do you say good morning in this language?", "english", "dangme"
    )
    assert request is not None
    assert request.phrase == "good morning"
    assert request.to_language == "dangme"


def test_this_language_without_a_reply_language_asks_for_clarification():
    request = detect_translation_request(
        "How do you say good morning in this language?", "english", "auto"
    )
    assert request is not None
    assert request.needs_clarification is True
    assert request.reason == "ambiguous_language"


def test_missing_phrase_asks_for_clarification():
    request = detect_translation_request(
        "How do you say this one in Dangme?", "english", "dangme"
    )
    assert request is not None
    assert request.phrase is None
    assert request.needs_clarification is True
    assert request.reason == "missing_phrase"


def test_context_can_supply_the_phrase():
    request = detect_translation_request(
        "Translate that to Dangme", "english", "dangme", context="good morning"
    )
    assert request is not None
    assert request.phrase == "good morning"
    assert request.needs_clarification is False


def test_general_language_question_is_not_a_translation_request():
    assert detect_translation_request("Tell me about Dangme tones.", "english", "english") is None
    assert detect_translation_request("What is the weather today?", "english", "english") is None


def test_translate_this_sentence_is_not_sent_to_the_ai_as_a_guess():
    request = detect_translation_request(
        "Can you translate this sentence to English?", "english", "english"
    )
    assert request is not None
    assert request.needs_clarification is True
    assert request.reason in {"missing_phrase", "same_direction"}
