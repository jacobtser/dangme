"""Routing helpers for the Dangme chat assistant.

The chatbot is allowed to answer general language questions itself, but it must
never invent a translation.  This module recognises explicit translation
requests, extracts the phrase the learner wants translated, and decides which
direction the request should take.  ``routes.py`` then sends that phrase through
the existing translation system (``do_translate``), not through the LLM.
"""

from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Optional

VALID_LANGUAGES = {"english", "dangme"}

# A language mentioned after "in", "to", "into", or "for".
_LANG = (
    r"(?:dangme|dangbe|english|"
    r"(?:the\s+)?local\s+(?:local\s+)?(?:dialect|language)|"
    r"our\s+(?:language|dialect)|"
    r"this\s+(?:language|dialect|line)|"
    r"that\s+(?:language|dialect|line))"
)

# Longest patterns first.  Each pattern must expose a "phrase" group; the
# target group is optional because some requests omit the direction.
_PATTERNS = [
    re.compile(
        r"\b(?:can\s+you\s+|could\s+you\s+|please\s+)?"
        r"(?:translate|convert|render)\s+(?:the\s+)?(?:word\s+|phrase\s+|sentence\s+|text\s+)?"
        r"(?P<phrase>.+?)\s+(?:in)?to\s+(?P<target>" + _LANG + r")\b",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:translate|convert|render)\s+(?:in)?to\s+(?P<target>" + _LANG + r")\s*[:\-]\s*"
        r"(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:how\s+(?:do|can|would|should)\s+(?:you|i|we)\s+(?:say|write|translate|call)|"
        r"how\s+to\s+(?:say|write|translate)|what\s+do\s+you\s+call)\s+"
        r"(?P<phrase>.+?)\s+in\s+(?P<target>" + _LANG + r")\b",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\bwhat(?:'s|\s+is)\s+(?P<phrase>.+?)\s+in\s+(?P<target>" + _LANG + r")\b",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\bwhat(?:'s|\s+is)\s+the\s+(?P<target>" + _LANG + r")"
        r"\s+(?:word|translation|meaning|equivalent|term)\s+(?:for|of)\s+(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:the\s+)?(?P<target>" + _LANG + r")"
        r"\s+(?:word|translation|meaning|equivalent|term)\s+(?:for|of)\s+(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:say|write|spell|pronounce)\s+(?P<phrase>.+?)\s+in\s+(?P<target>" + _LANG + r")\b",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\bwhat\s+does\s+(?P<phrase>.+?)\s+mean\s+in\s+(?P<target>" + _LANG + r")\b",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:in|for)\s+(?P<target>" + _LANG + r")\s*,?\s*"
        r"(?:how\s+(?:do|can)\s+(?:you|i)\s+say|what\s+is|what's)\s+(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\bwhat(?:'s|\s+is)\s+(?P<phrase>.+?)\s+called\s+in\s+(?P<target>" + _LANG + r")\b",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:give|show)\s+me\s+(?:the\s+)?(?P<target>" + _LANG + r")"
        r"\s+(?:word|translation|equivalent|term)\s+(?:for|of)\s+(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:the\s+)?(?P<target>" + _LANG + r")\s+translation\s+of\s+(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\bwhat(?:'s|\s+is)\s+the\s+(?P<target>" + _LANG + r")\s+(?:for|of)\s+(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    # Requests that omit the direction still route to the translation system:
    # English -> Dangme by default, Dangme -> English when the phrase is Dangme.
    re.compile(
        r"\b(?:can\s+you\s+|could\s+you\s+|please\s+)?(?:translate|convert|render)\b"
        r"(?:\s+(?:this|that))?\s*[:,]?\s*(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
    re.compile(
        r"\b(?:how\s+(?:do|can|would|should)\s+(?:you|i|we)\s+say|how\s+to\s+say)\s+"
        r"(?P<phrase>.+)$",
        re.IGNORECASE | re.DOTALL,
    ),
]

# A quoted phrase is the strongest signal.  Apostrophes are included, but the
# common contractions ("don't") won't form a pair unless the learner typed two.
_QUOTED = re.compile(
    r'"([^"\n]{1,300})"|“([^”\n]{1,300})”|‘([^’\n]{1,300})’|'
    r"'([^'\n]{1,300})'|`([^`\n]{1,300})`|«([^»\n]{1,300})»|「([^」\n]{1,300})」"
)

_GENERIC_PHRASES = {
    "",
    "this",
    "that",
    "it",
    "this one",
    "that one",
    "the word",
    "the phrase",
    "the sentence",
    "this word",
    "that word",
    "this phrase",
    "that phrase",
    "this sentence",
    "that sentence",
    "something",
    "a word",
    "one",
    "the above",
    "above",
    "it please",
}

_DANGME_WORDS = {
    "ngɛ",
    "kɛ",
    "nɛ",
    "lɛ",
    "sɔle",
    "tsɔɔ",
    "hã",
    "gbe",
    "tsɛ",
    "kpe",
    "fɔ",
    "nyũ",
    "tsũ",
    "mã",
    "hĩ",
    "muɔ",
    "jokuɛ",
    "nyɛmi",
    "weku",
    "huno",
    "kɔni",
    "kpakpa",
    "tsuo",
    "agbo",
    "sika",
    "nyu",
    "tso",
    "ngo",
    "hla",
    "ngma",
    "kpá",
    "gba",
    "ngmlɔ",
}

_DANGME_MARKERS = re.compile(r"[ãõũĩɛɔƐƆɖŋɔ̃ɛ̃]", re.IGNORECASE)


@dataclass(frozen=True)
class TranslationRequest:
    """A recognised translation request.

    ``phrase`` is ``None`` when the learner clearly asked for a translation but
    did not say what to translate.  Callers should ask for clarification in that
    case instead of guessing.
    """

    phrase: Optional[str]
    from_language: str
    to_language: str
    matched: str
    needs_clarification: bool = False
    reason: str = ""

    @property
    def has_phrase(self) -> bool:
        return bool(self.phrase)


def normalize_language(value: str, fallback: Optional[str] = None) -> Optional[str]:
    """Map UI/API language names to ``english`` or ``dangme``."""
    text = (value or "").strip().lower()
    if text in VALID_LANGUAGES:
        return text
    if text in {"dangbe", "local", "local dialect", "local language", "our language", "our dialect"}:
        return "dangme"
    return fallback


def _looks_dangme(text: str) -> bool:
    if not text:
        return False
    if _DANGME_MARKERS.search(text):
        return True
    words = re.findall(r"[^\W\d_]+", text.lower(), flags=re.UNICODE)
    hits = sum(1 for word in words if word in _DANGME_WORDS)
    return hits >= 1 and hits / max(len(words), 1) >= 0.3


def _clean_phrase(raw: str) -> str:
    phrase = (raw or "").strip()
    phrase = re.sub(r"\s+", " ", phrase)
    phrase = phrase.strip(" \t\r\n.,!?;:\"'`“”‘’«»「」")
    phrase = re.sub(
        r"^(?:the\s+)?(?:word|phrase|sentence|text)\s+",
        "",
        phrase,
        flags=re.IGNORECASE,
    )
    phrase = re.sub(r"^(?:please\s+)?(?:say|write|spell|pronounce)\s+", "", phrase, flags=re.IGNORECASE)
    phrase = re.sub(r"\s+(?:please|for me)$", "", phrase, flags=re.IGNORECASE)
    return phrase.strip(" \t\r\n.,!?;:\"'`“”‘’«»「」")


def _quoted_phrase(message: str) -> Optional[str]:
    for match in _QUOTED.finditer(message):
        for group in match.groups():
            if group and group.strip():
                return _clean_phrase(group)
    return None


def _resolve_target(raw_target: Optional[str], response_language: str) -> Optional[str]:
    if not raw_target:
        return None
    target = raw_target.strip().lower()
    if "english" in target:
        return "english"
    if any(word in target for word in ("dangme", "dangbe", "local", "our ")):
        return "dangme"
    if "this" in target or "that" in target:
        # "this language" means the reply language selected in the UI.
        return normalize_language(response_language)
    return None


def _generic(phrase: str) -> bool:
    return _clean_phrase(phrase).lower() in _GENERIC_PHRASES


def detect_translation_request(
    message: str,
    input_language: str = "english",
    response_language: str = "english",
    context: Optional[str] = None,
) -> Optional[TranslationRequest]:
    """Return a translation request, or ``None`` for ordinary chat.

    ``context`` may be the previous user message.  It is only used when the
    learner says "translate that" or "how do you say this"; it is never used to
    replace an explicitly quoted phrase.
    """
    text = (message or "").strip()
    if not text:
        return None

    matched = ""
    raw_phrase = ""
    raw_target: Optional[str] = None

    for pattern in _PATTERNS:
        match = pattern.search(text)
        if not match:
            continue
        matched = match.group(0)
        raw_phrase = match.groupdict().get("phrase", "") or ""
        raw_target = match.groupdict().get("target")
        break

    if not matched:
        return None

    phrase = _quoted_phrase(text) or _clean_phrase(raw_phrase)
    if _generic(phrase) and context:
        candidate = _clean_phrase(context)
        if candidate and not _generic(candidate):
            phrase = candidate
    if _generic(phrase):
        phrase = ""

    source = normalize_language(input_language, fallback=None)
    target = _resolve_target(raw_target, response_language)
    ambiguous_target = bool(
        raw_target
        and ("this" in raw_target.lower() or "that" in raw_target.lower())
        and target is None
    )

    if not phrase:
        return TranslationRequest(
            phrase=None,
            from_language=source or "english",
            to_language=target or ("dangme" if (source or "english") == "english" else "english"),
            matched=matched,
            needs_clarification=True,
            reason="missing_phrase",
        )

    if ambiguous_target:
        return TranslationRequest(
            phrase=phrase,
            from_language=source or ("dangme" if _looks_dangme(phrase) else "english"),
            to_language=source or "dangme",
            matched=matched,
            needs_clarification=True,
            reason="ambiguous_language",
        )

    if source is None:
        source = "dangme" if _looks_dangme(phrase) else "english"

    # The UI may be set to English while the learner pasted a Dangme phrase.
    if target and target == source:
        if source == "english" and _looks_dangme(phrase):
            source = "dangme"
        elif source == "dangme" and not _looks_dangme(phrase):
            source = "english"
        else:
            return TranslationRequest(
                phrase=phrase,
                from_language=source,
                to_language=target,
                matched=matched,
                needs_clarification=True,
                reason="same_direction",
            )

    if target is None:
        target = "english" if source == "dangme" else "dangme"

    if target not in VALID_LANGUAGES or source not in VALID_LANGUAGES:
        return TranslationRequest(
            phrase=phrase,
            from_language=source or "english",
            to_language=target or "dangme",
            matched=matched,
            needs_clarification=True,
            reason="ambiguous_language",
        )

    return TranslationRequest(
        phrase=phrase,
        from_language=source,
        to_language=target,
        matched=matched,
    )
