#!/usr/bin/env python3
"""
proper_noun_guard.py
====================

Protect names and untranslatable nouns while the rest of a sentence is
translated.

The Dangme translation model treats every token as something to translate,
so a name such as **Ghana** can come back as a Dangme word or as gibberish.
This module separates the sentence into:

* protected spans (Ghana, Accra, Kwame Nkrumah, MTN, ...), and
* ordinary text.

The ordinary text is sent to the translator.  Protected spans are put back
exactly as the user wrote them.  If the model damages the temporary
placeholders, the module falls back to translating the sentence in segments
around the protected terms, which still guarantees the names survive.

Only terms that are *not* known to have a Dangme equivalent are protected.
Ordinary nouns such as "water", "book" and "house" are in
``translatable_lexicon.json`` and are translated normally.

Typical integration
-------------------
    from proper_noun_guard import get_proper_noun_guard

    guard = get_proper_noun_guard()

    def translate_core(text, from_lang, to_lang):
        ...
        return translated_text, method

    text, count, method = guard.translate(
        "Ghana is beautiful",
        "english",
        "dangme",
        translate_core,
    )

Use ``build_proper_noun_index.py`` to regenerate the JSON data files.
"""

from __future__ import annotations

import json
import logging
import re
import threading
from pathlib import Path
from typing import Callable, Dict, Iterable, List, Optional, Sequence, Set, Tuple

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
PROPER_NOUNS_FILE = BASE_DIR / "proper_nouns.json"
TRANSLATABLE_FILE = BASE_DIR / "translatable_lexicon.json"

_WORD_RE = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*", re.UNICODE)
_PLACEHOLDER_FIND_RE = re.compile(
    r"(?:Z\s*Q\s*X|J\s*Q\s*W)\s*(\d+)\s*Q\s*X\s*Z",
    re.IGNORECASE,
)
_EXTRA_SPAN_RE = re.compile(
    r"(?:https?://|www\.)\S+"
    r"|[\w.+-]+@[\w-]+(?:\.[\w-]+)+"
    r"|(?<!\w)@[A-Za-z0-9_]+"
    r"|(?<!\w)#[A-Za-z0-9_]+",
    re.IGNORECASE,
)
_GAP_RE = re.compile(r"^[\s\-–—.'’&/]*$")
_SENTENCE_BREAK_RE = re.compile(r"[.!?;:\n\r]")
_ABBREVIATIONS = {
    "mr", "mrs", "ms", "dr", "prof", "rev", "hon", "st", "sr", "jr",
    "no", "e.g", "i.e", "vs", "etc", "al", "inc", "ltd", "co",
}
# Capitalised words that are also common function words.  At the start of a
# sentence these are translated when the next word shows they are being used
# as a modal/verb ("May I come?", "Will you go?") rather than as a name or
# month ("May is a month", "Will is here").
_MODAL_START = {"may", "will", "can"}
_MODAL_FOLLOWERS = {
    "i", "you", "he", "she", "it", "we", "they", "me", "him", "her",
    "us", "them", "not", "the", "a", "an", "this", "that", "these",
    "those", "god", "everyone", "everybody", "someone", "somebody",
}
_SUBJECT_PRONOUNS = {"i", "you", "he", "she", "it", "we", "they", "me", "us", "them"}
_PREDICATE_STARTS = {
    "is", "are", "was", "were", "has", "have", "had", "will", "would",
    "can", "could", "said", "says", "came", "comes", "goes", "went",
    "lives", "lived", "works", "worked", "likes", "liked", "loves",
    "loved", "does", "did", "be", "been", "am", "seems", "became",
}
_FUNCTION_WORDS = {
    "and", "or", "but", "nor", "so", "yet", "of", "in", "on", "at",
    "to", "for", "from", "with", "by", "as", "than", "then", "that",
    "which", "who", "whom", "whose", "where", "when", "why", "how",
    "if", "because", "while", "after", "before", "between", "under",
    "over", "above", "below", "into", "onto", "upon", "about",
    "through", "during", "without", "within", "across", "along",
    "around", "behind", "beside", "besides", "near", "off", "out",
    "up", "down", "per", "via", "vs", "the", "a", "an", "this",
    "these", "those",
}


def _clean_term(term: str) -> str:
    term = (term or "").replace("\u2019", "'").replace("\u2018", "'")
    term = re.sub(r"\s+", " ", term).strip(" \t\r\n,;:!?\"“”")
    if term.endswith(".") and len(term) > 2 and not term.endswith(".."):
        term = term[:-1]
    return term


def _normalize_word(word: str) -> str:
    """Normalise one word for lookup (case, periods, possessive 's)."""
    word = (word or "").replace("\u2019", "'").lower().replace(".", "")
    if word.endswith("'s") and len(word) > 2:
        word = word[:-2]
    return word


def _phrase_words(phrase: str) -> Tuple[str, ...]:
    words = tuple(_normalize_word(w) for w in _WORD_RE.findall(phrase or ""))
    return tuple(w for w in words if w)


def _sentence_initial(text: str, start: int, prev_end: Optional[int]) -> bool:
    if prev_end is None:
        return True
    gap = text[prev_end:start]
    return bool(_SENTENCE_BREAK_RE.search(gap))


class ProperNounGuard:
    """Load the noun indexes and protect names during translation."""

    def __init__(
        self,
        proper_nouns_file: Optional[Path] = None,
        translatable_file: Optional[Path] = None,
        auto_reload: bool = False,
    ) -> None:
        self.proper_nouns_file = Path(proper_nouns_file or PROPER_NOUNS_FILE)
        self.translatable_file = Path(translatable_file or TRANSLATABLE_FILE)
        self.auto_reload = auto_reload

        self._protected: Dict[str, Tuple[str, str]] = {}
        self._by_first: Dict[str, List[Tuple[Tuple[str, ...], str, str]]] = {}
        self._ambiguous: Set[str] = set()
        self._always_translate: Set[str] = set()
        self._translatable: Set[str] = set()
        self._dangme_words: Set[str] = set()
        self._max_words = 1
        self._loaded = False
        self._load_lock = threading.Lock()

        self.load()

    # ------------------------------------------------------------------
    # Loading
    # ------------------------------------------------------------------
    def load(self) -> None:
        with self._load_lock:
            self._protected = {}
            self._by_first = {}
            self._ambiguous = set()
            self._always_translate = set()
            self._translatable = set()
            self._max_words = 1

            proper = self._read_json(self.proper_nouns_file)
            if proper:
                terms = proper.get("protected") or {}
                if isinstance(terms, list):
                    # Accept a simple list too.
                    terms = {str(t).lower(): f"{t}\tProper Nouns" for t in terms}
                for key, value in terms.items():
                    display, category = self._split_display(str(key), value)
                    norm = _phrase_words(display)
                    if not norm:
                        continue
                    phrase_key = " ".join(norm)
                    self._protected[phrase_key] = (display, category)
                    self._by_first.setdefault(norm[0], []).append(
                        (norm, display, category)
                    )
                    self._max_words = max(self._max_words, len(norm))
                for term in proper.get("ambiguous_case_sensitive") or []:
                    words = _phrase_words(str(term))
                    if words:
                        self._ambiguous.add(" ".join(words))
                for word in proper.get("always_translate") or []:
                    self._always_translate.add(_normalize_word(str(word)))

            for candidates in self._by_first.values():
                candidates.sort(key=lambda item: len(item[0]), reverse=True)

            lexical = self._read_json(self.translatable_file)
            if lexical:
                for word in lexical.get("words") or []:
                    self._translatable.add(_normalize_word(str(word)))
                for word in lexical.get("always_translate") or []:
                    self._always_translate.add(_normalize_word(str(word)))

            self._loaded = True
            logger.info(
                "ProperNounGuard: %s protected terms, %s translatable words",
                f"{len(self._protected):,}",
                f"{len(self._translatable):,}",
            )

    @staticmethod
    def _read_json(path: Path) -> Dict:
        try:
            if not path.exists():
                logger.warning("ProperNounGuard: file not found: %s", path)
                return {}
            with path.open("r", encoding="utf-8") as fh:
                data = json.load(fh)
            return data if isinstance(data, dict) else {}
        except Exception as exc:  # noqa: BLE001 - never break translation
            logger.warning("ProperNounGuard: could not read %s: %s", path, exc)
            return {}

    @staticmethod
    def _split_display(key: str, value) -> Tuple[str, str]:
        if isinstance(value, str) and "\t" in value:
            display, category = value.split("\t", 1)
            return _clean_term(display) or _clean_term(key), category or "Proper Nouns"
        if isinstance(value, (list, tuple)) and value:
            return _clean_term(str(value[0])) or _clean_term(key), str(value[-1])
        return _clean_term(key), "Proper Nouns"

    # ------------------------------------------------------------------
    # Runtime additions
    # ------------------------------------------------------------------
    def add_translatable(self, words: Iterable[str]) -> None:
        """Teach the guard which English words the dictionary can translate."""
        for word in words or ():
            for part in _WORD_RE.findall(str(word)):
                norm = _normalize_word(part)
                if norm:
                    self._translatable.add(norm)

    def add_dangme_words(self, words: Iterable[str]) -> None:
        """Teach the guard which words are ordinary Dangme (not names)."""
        for word in words or ():
            for part in _WORD_RE.findall(str(word)):
                norm = _normalize_word(part)
                if norm:
                    self._dangme_words.add(norm)

    def stats(self) -> Dict[str, int]:
        return {
            "protected_terms": len(self._protected),
            "translatable_words": len(self._translatable),
            "dangme_words": len(self._dangme_words),
            "ambiguous_case_sensitive": len(self._ambiguous),
            "max_phrase_words": self._max_words,
        }

    def search(self, query: str = "", category: str = "", limit: int = 100) -> List[Dict]:
        """Search protected terms (used by the admin/status endpoint)."""
        query_norm = _normalize_word(query)
        category_norm = (category or "").strip().lower()
        results: List[Dict] = []
        for phrase_key, (display, cat) in self._protected.items():
            if category_norm and cat.lower() != category_norm:
                continue
            if query_norm and query_norm not in phrase_key:
                continue
            results.append({"term": display, "category": cat})
        results.sort(key=lambda item: item["term"].lower())
        return results[: max(0, int(limit))]

    def categories(self) -> Dict[str, int]:
        """Return the number of protected terms in each category."""
        counts: Dict[str, int] = {}
        for _display, category in self._protected.values():
            counts[category] = counts.get(category, 0) + 1
        return dict(sorted(counts.items()))

    def is_protected(self, term: str) -> bool:
        words = _phrase_words(term)
        return bool(words and " ".join(words) in self._protected)

    # ------------------------------------------------------------------
    # Span detection
    # ------------------------------------------------------------------
    def find_protected_spans(
        self,
        text: str,
        from_lang: str = "english",
        to_lang: str = "dangme",
    ) -> List[Tuple[int, int, str, str, str]]:
        """Return ``(start, end, original, display, category)`` spans."""
        if not text:
            return []

        from_lang = (from_lang or "").lower()
        to_lang = (to_lang or "").lower()
        direction = f"{from_lang}->{to_lang}"

        spans: List[Tuple[int, int, str, str, str]] = []
        covered: List[Tuple[int, int]] = []

        # URLs, e-mail addresses, @handles and #hashtags are never translated.
        for match in _EXTRA_SPAN_RE.finditer(text):
            spans.append((match.start(), match.end(), match.group(0), match.group(0), "Identifier"))
            covered.append((match.start(), match.end()))

        tokens = [
            (m.start(), m.end(), m.group(0))
            for m in _WORD_RE.finditer(text)
        ]

        def overlaps_covered(start: int, end: int) -> bool:
            return any(start < c_end and end > c_start for c_start, c_end in covered)

        i = 0
        while i < len(tokens):
            start, end, token = tokens[i]
            if overlaps_covered(start, end):
                i += 1
                continue

            prev_end = tokens[i - 1][1] if i > 0 else None
            initial = _sentence_initial(text, start, prev_end)

            gazetteer = self._match_gazetteer(tokens, i, text)
            if gazetteer is not None:
                g_start, g_end, g_last, g_display, g_category = gazetteer
                # Avoid protecting a single, all-lowercase common word that
                # happens to be in a name list.
                original = text[g_start:g_end]
                if not self._case_allows(g_display, original, initial, tokens, g_last):
                    i += 1
                    continue
                spans.append((g_start, g_end, original, g_display, g_category))
                i = g_last + 1
                continue

            acronym = self._match_acronym(tokens, i, text)
            if acronym is not None:
                a_start, a_end, a_last = acronym
                spans.append((a_start, a_end, text[a_start:a_end], text[a_start:a_end], "Acronym"))
                i = a_last + 1
                continue

            group = self._match_name_group(tokens, i, text, direction, initial)
            if group is not None:
                n_start, n_end, n_last = group
                spans.append((n_start, n_end, text[n_start:n_end], text[n_start:n_end], "Proper Noun"))
                i = n_last + 1
                continue

            i += 1

        # Include trailing punctuation in the protected span so that the text
        # sent to the translator never starts with a stray comma or full stop.
        adjusted: List[Tuple[int, int, str, str, str]] = []
        for s_start, s_end, original, display, category in spans:
            if category != "Identifier":
                while s_end < len(text) and text[s_end] in ",.;:!?)]}»”’'\"":
                    s_end += 1
            adjusted.append((s_start, s_end, text[s_start:s_end], display, category))

        # Remove overlaps and sort.
        adjusted.sort(key=lambda item: (item[0], -(item[1] - item[0])))
        clean: List[Tuple[int, int, str, str, str]] = []
        for span in adjusted:
            if clean and span[0] < clean[-1][1]:
                continue
            clean.append(span)
        return clean

    def _match_gazetteer(
        self,
        tokens: Sequence[Tuple[int, int, str]],
        i: int,
        text: str,
    ) -> Optional[Tuple[int, int, int, str, str]]:
        first = _normalize_word(tokens[i][2])
        candidates = self._by_first.get(first)
        if not candidates:
            return None
        for phrase, display, category in candidates:
            n = len(phrase)
            if n == 0 or i + n > len(tokens):
                continue
            ok = True
            for offset in range(1, n):
                gap = text[tokens[i + offset - 1][1]:tokens[i + offset][0]]
                if not _GAP_RE.match(gap):
                    ok = False
                    break
                if _normalize_word(tokens[i + offset][2]) != phrase[offset]:
                    ok = False
                    break
            if ok:
                return tokens[i][0], tokens[i + n - 1][1], i + n - 1, display, category
        return None

    def _case_allows(
        self,
        display: str,
        original: str,
        initial: bool,
        tokens: Sequence[Tuple[int, int, str]],
        last_index: int,
    ) -> bool:
        """Reject lowercase usage of an ambiguous name (mark/Mark)."""
        key = " ".join(_phrase_words(display))
        if key not in self._ambiguous:
            return True
        first_char = next((ch for ch in original if ch.isalpha()), "")
        if not first_char or not first_char.isupper():
            return False
        if initial and len(key.split()) == 1:
            low = key
            next_word = ""
            if last_index + 1 < len(tokens):
                next_word = _normalize_word(tokens[last_index + 1][2])
            if low in _MODAL_START and next_word in _MODAL_FOLLOWERS:
                return False
            if next_word in _SUBJECT_PRONOUNS:
                # "Hope you are well", "Love you", "Mark me" -> ordinary
                # sentence-initial words, not names.
                return False
            # "Sweet mangoes..." -> adjective + noun, not the name "Sweet".
            if (next_word in self._translatable
                    and next_word not in _PREDICATE_STARTS
                    and next_word not in _FUNCTION_WORDS
                    and next_word not in _MODAL_FOLLOWERS):
                return False
        return True

    def _match_acronym(
        self,
        tokens: Sequence[Tuple[int, int, str]],
        i: int,
        text: str,
    ) -> Optional[Tuple[int, int, int]]:
        token = tokens[i][2]
        # A normal acronym: USA, UN, COVID, MTN
        if len(token) >= 2 and token.isupper() and any(ch.isalpha() for ch in token):
            return tokens[i][0], tokens[i][1], i
        # Dotted initials: U.S.A.  (tokens U, S, A)
        if len(token) == 1 and token.isupper():
            j = i
            letters = 0
            while j < len(tokens):
                start, end, word = tokens[j]
                if len(word) != 1 or not word.isupper():
                    break
                letters += 1
                if j > i:
                    gap = text[tokens[j - 1][1]:start]
                    if not _GAP_RE.match(gap):
                        break
                j += 1
            if letters >= 2:
                return tokens[i][0], tokens[j - 1][1], j - 1
        return None

    def _match_name_group(
        self,
        tokens: Sequence[Tuple[int, int, str]],
        i: int,
        text: str,
        direction: str,
        initial: bool,
    ) -> Optional[Tuple[int, int, int]]:
        """Detect a capitalised sequence such as ``Kwame Nkrumah``."""
        start, end, token = tokens[i]
        if not self._is_name_like(token):
            return None

        group_end = i
        while group_end + 1 < len(tokens):
            prev_start, prev_end, prev_word = tokens[group_end]
            next_start, next_end, next_word = tokens[group_end + 1]
            gap = text[prev_end:next_start]
            if not _GAP_RE.match(gap) or "&" in gap:
                break
            if "." in gap and _normalize_word(prev_word) not in _ABBREVIATIONS:
                break
            next_low = _normalize_word(next_word)
            if self._is_name_like(next_word):
                group_end += 1
                continue
            if next_low in _CONNECTORS_FOR_GROUP and group_end + 2 < len(tokens):
                after = tokens[group_end + 2]
                if self._is_name_like(after[2]):
                    group_end += 1
                    continue
            break

        # Trim leading/trailing connectors from the group.
        group_words = [tokens[k][2] for k in range(i, group_end + 1)]
        while group_words and _normalize_word(group_words[0]) in _CONNECTORS_FOR_GROUP:
            i += 1
            group_words.pop(0)
        while group_words and _normalize_word(group_words[-1]) in _CONNECTORS_FOR_GROUP:
            group_end -= 1
            group_words.pop()
        if not group_words:
            return None

        start = tokens[i][0]
        end = tokens[group_end][1]
        lowered = [_normalize_word(w) for w in group_words]
        direction = (direction or "").lower()

        def known_common(word: str) -> bool:
            if word in self._always_translate:
                return True
            if direction.endswith("->dangme"):
                return word in self._translatable
            if direction.endswith("->english"):
                return word in self._dangme_words
            return word in self._translatable

        # A single word at the start of a sentence is only protected when it
        # is not a known common word.  Ghana/Accra are already matched by the
        # gazetteer above; this mainly catches unknown names.
        if len(lowered) == 1:
            if known_common(lowered[0]):
                return None
            if initial and lowered[0] in _MODAL_START:
                next_word = ""
                if group_end + 1 < len(tokens):
                    next_word = _normalize_word(tokens[group_end + 1][2])
                if next_word in _MODAL_FOLLOWERS:
                    return None
            if initial:
                next_word = ""
                if group_end + 1 < len(tokens):
                    next_word = _normalize_word(tokens[group_end + 1][2])
                if next_word in _SUBJECT_PRONOUNS:
                    return None
            return start, end, group_end

        # Multi-word groups that consist entirely of ordinary words are
        # probably Title Case sentences, not names.
        if all(known_common(word) for word in lowered):
            # But an all-caps word anywhere in the group is a strong signal.
            if not any(word.isupper() for word in group_words):
                return None
        return start, end, group_end

    @staticmethod
    def _is_name_like(token: str) -> bool:
        if not token:
            return False
        if token.isupper() and any(ch.isalpha() for ch in token):
            return True
        return token[0].isupper()

    # ------------------------------------------------------------------
    # Masking / translation
    # ------------------------------------------------------------------
    def translate(
        self,
        text: str,
        from_lang: str,
        to_lang: str,
        translate_fn: Callable[[str, str, str], Tuple[str, str]],
    ) -> Tuple[str, int, str]:
        """Translate ``text`` while preserving protected spans.

        Returns ``(translated_text, protected_span_count, method)``.
        ``translate_fn`` must return ``(translated_text, method)``.
        """
        if not text:
            return text, 0, "none"
        if (from_lang or "").lower() == (to_lang or "").lower():
            return text, 0, "none"

        try:
            spans = self.find_protected_spans(text, from_lang, to_lang)
            if not spans:
                result, method = translate_fn(text, from_lang, to_lang)
                return result, 0, method

            masked, prefix, replacements = self._mask(text, spans)
            translated, method = translate_fn(masked, from_lang, to_lang)
            restored = self._restore(translated, replacements, prefix)
            if restored is not None:
                return restored, len(spans), method or "protected"

            logger.debug(
                "ProperNounGuard: placeholders damaged, using segmented translation"
            )
            segmented, seg_method = self._translate_segments(
                text, spans, translate_fn, from_lang, to_lang
            )
            return segmented, len(spans), seg_method or "protected-segmented"
        except Exception as exc:  # noqa: BLE001 - translation must still work
            logger.warning("ProperNounGuard: protection failed (%s); translating without it", exc)
            return translate_fn(text, from_lang, to_lang)

    def _mask(
        self,
        text: str,
        spans: Sequence[Tuple[int, int, str, str, str]],
    ) -> Tuple[str, str, List[Tuple[int, str]]]:
        upper = text.upper()
        prefix = "ZQX"
        for candidate in ("ZQX", "JQW", "VQK", "XQJ"):
            if candidate not in upper:
                prefix = candidate
                break
        parts: List[str] = []
        replacements: List[Tuple[int, str]] = []
        last = 0
        for index, (start, end, original, _display, _category) in enumerate(spans):
            parts.append(text[last:start])
            parts.append(f"{prefix}{index}QXZ")
            replacements.append((index, original))
            last = end
        parts.append(text[last:])
        return "".join(parts), prefix, replacements

    def _restore(
        self,
        translated: str,
        replacements: Sequence[Tuple[int, str]],
        prefix: str = "ZQX",
    ) -> Optional[str]:
        if not translated:
            return None
        found = [int(m.group(1)) for m in _PLACEHOLDER_FIND_RE.finditer(translated)]
        expected = [index for index, _ in replacements]
        if found != expected:
            return None
        restored = translated
        spaced_prefix = r"\s*".join(re.escape(ch) for ch in prefix)
        for index, original in replacements:
            placeholder = spaced_prefix + r"\s*" + str(index) + r"\s*Q\s*X\s*Z"
            # The rule-based translator wraps unknown words in square
            # brackets ("[ZQX0QXZ]").  Remove those brackets as well.
            pattern = re.compile(
                r"\[\s*" + placeholder + r"\s*\]" + r"|" + placeholder,
                re.IGNORECASE,
            )
            restored = pattern.sub(lambda _m, value=original: value, restored, count=1)
        if _PLACEHOLDER_FIND_RE.search(restored):
            return None
        return restored

    def _translate_segments(
        self,
        text: str,
        spans: Sequence[Tuple[int, int, str, str, str]],
        translate_fn: Callable[[str, str, str], Tuple[str, str]],
        from_lang: str,
        to_lang: str,
    ) -> Tuple[str, str]:
        parts: List[str] = []
        methods: List[str] = []
        last = 0
        for start, end, original, _display, _category in spans:
            chunk = text[last:start]
            if chunk.strip():
                translated, method = self._translate_chunk(
                    chunk, translate_fn, from_lang, to_lang
                )
                parts.append(translated)
                methods.append(method)
            else:
                parts.append(chunk)
            parts.append(original)
            last = end
        tail = text[last:]
        if tail.strip():
            translated, method = self._translate_chunk(tail, translate_fn, from_lang, to_lang)
            parts.append(translated)
            methods.append(method)
        else:
            parts.append(tail)

        method = methods[0] if methods else "protected"
        if len(set(methods)) > 1:
            method = "mixed"
        return "".join(parts), f"{method}-segmented"

    @staticmethod
    def _translate_chunk(
        chunk: str,
        translate_fn: Callable[[str, str, str], Tuple[str, str]],
        from_lang: str,
        to_lang: str,
    ) -> Tuple[str, str]:
        lead = chunk[: len(chunk) - len(chunk.lstrip())]
        trail = chunk[len(chunk.rstrip()):]
        core = chunk.strip()
        if not core:
            return chunk, "none"
        translated, method = translate_fn(core, from_lang, to_lang)
        if not translated:
            translated = core
        return f"{lead}{translated}{trail}", method or "none"


_CONNECTORS_FOR_GROUP = {
    "of", "the", "de", "da", "la", "le", "van", "von", "bin",
    "al", "el", "du", "des", "del", "di",
}

_guard: Optional[ProperNounGuard] = None
_guard_lock = threading.Lock()


def get_proper_noun_guard() -> ProperNounGuard:
    """Return the process-wide guard (created on first use)."""
    global _guard
    if _guard is None:
        with _guard_lock:
            if _guard is None:
                _guard = ProperNounGuard()
    return _guard


def reset_guard() -> None:
    """Clear the singleton (mainly for tests)."""
    global _guard
    with _guard_lock:
        _guard = None


__all__ = [
    "ProperNounGuard",
    "get_proper_noun_guard",
    "reset_guard",
]
