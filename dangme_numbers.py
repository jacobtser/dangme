# -*- coding: utf-8 -*-
"""
dangme_numbers.py
=================
Standalone English <-> Dangme numeral / fraction / decimal / date / currency
translation layer.

This module is intentionally dependency-free (standard library only) so it can
be dropped into the Flask app, the NMT training pipeline, or any other tool.

Design goals
------------
* Arbitrarily large integers (Python bigints -> Dangme magnitude cycle).
* Decimals spoken digit-by-digit with ``ngmlóbí``.
* Fractions using the corpus-attested ``mi dlami <denominator> mi <numer>``
  pattern, with ``fã`` for one half and ``kɛ``-joined mixed numbers.
* Ordinals using the ``-ne`` suffix (``etɛne``, ``eywiɛne`` ...).
* Percent using ``lafa mi gba mi <number>`` (per project owner).
* Dates, clock times, currency amounts and numeric ranges (best effort,
  corpus-driven where the corpus is consistent).
* A reverse parser for Dangme number phrases, so the same module can serve
  Dangme -> English and the TTS layer.

Corpus sources used to fix the vocabulary:
  MAIN_CORPORA_REFINED.jsonl (dictionary_mine.repaired.json + Bible/jw text)
  Dangme-English Dictionary.pdf
  Compounding in Dangme.pdf
"""

from __future__ import annotations

import math
import re
import unicodedata
from decimal import Decimal, InvalidOperation
from fractions import Fraction
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple, Union

__all__ = [
    "DangmeNumbers",
    "number_translator",
    "is_number",
    "translate_number",
    "translate_decimal",
    "translate_numbers_in_text",
    "parse_dangme_number",
]

# ---------------------------------------------------------------------------
# Vocabulary
# ---------------------------------------------------------------------------

ZERO = "ekō bé"
NEGATIVE = "hĩɔ̃"
DECIMAL_MARKER = "ngmlóbí"
CONNECTOR = "kɛ"
E_NYA = "e nyã"          # remainder marker after akpé / magnitude
TEN = "nyɔ̃ngmã́"
TENS = "nyĩngmí"
HUNDRED = "lafá"
THOUSAND = "akpé"
MILLION = "ayɔ"
FRACTION_MARKER = "mi dlami"
FRACTION_OF = "mi"
HALF = "fã"
PERCENT = "lafa mi gba mi"

#: Toned cardinal forms used by the integer engine (app-compatible).
DIGITS: Dict[int, str] = {
    0: ZERO,
    1: "kákē",
    2: "ényɔ̃",
    3: "étɛ̃̄",
    4: "éywiɛ",
    5: "énũɔ̃",
    6: "ékpa",
    7: "kpaagō",
    8: "kpaanyɔ̃",
    9: "nɛ̃̄ɛ̃̄",
}

#: Un-toned / attributive cardinal forms used inside fractions, mixed
#: numbers and after numerals in the corpus.
FRACTION_DIGITS: Dict[int, str] = {
    1: "kake",
    2: "enyɔ",
    3: "etɛ",
    4: "eywiɛ",
    5: "enuɔ",
    6: "ekpa",
    7: "kpaago",
    8: "kpaanyɔ",
    9: "nɛɛ",
    10: "nyɔngma",
}

#: Ordinal forms. 1 is special: "kekleekle" alone, "kakene" in compounds.
ORDINAL_ONE = "kekleekle"
ORDINAL_ONE_COMPOUND = "kakene"
ORDINAL_UNITS: Dict[int, str] = {
    1: ORDINAL_ONE,
    2: "enyɔne",
    3: "etɛne",
    4: "eywiɛne",
    5: "enuɔne",
    6: "ekpane",
    7: "kpaagone",
    8: "kpaanyɔne",
    9: "nɛɛne",
    10: "nyɔngmane",
    20: "nyĩngmí enyɔne",
    30: "nyĩngmí etɛne",
    40: "nyĩngmí eywiɛne",
    50: "nyĩngmí enuɔne",
    60: "nyĩngmí ekpane",
    70: "nyĩngmí kpaagone",
    80: "nyĩngmí kpaanyɔne",
    90: "nyĩngmí nɛɛne",
    100: "lafane",
    1000: "akpene",
}

MONTHS: Dict[str, str] = {
    "january": "Jɔ̃ne", "jan": "Jɔ̃ne",
    "february": "Lãmĩ", "feb": "Lãmĩ",
    "march": "Mããle", "mar": "Mããle",
    "april": "Nɔ̃ɔ̃le", "apr": "Nɔ̃ɔ̃le",
    "may": "Ongɔɔmã",
    "june": "Osabú", "jun": "Osabú",
    "july": "Yomle", "jul": "Yomle",
    "august": "Mãya", "aug": "Mãya",
    "september": "Lemɔ", "sep": "Lemɔ", "sept": "Lemɔ",
    "october": "Kɔle", "oct": "Kɔle",
    "november": "Sɛklɛ", "nov": "Sɛklɛ",
    "december": "Mãja", "dec": "Mãja",
}

MONTH_NUMBERS: Dict[int, str] = {
    1: "Jɔ̃ne", 2: "Lãmĩ", 3: "Mããle", 4: "Nɔ̃ɔ̃le",
    5: "Ongɔɔmã", 6: "Osabú", 7: "Yomle", 8: "Mãya",
    9: "Lemɔ", 10: "Kɔle", 11: "Sɛklɛ", 12: "Mãja",
}

#: Currency map. Corpus-attested forms first, then common modern ones.
CURRENCY: Dict[str, str] = {
    "cedi": "sídi", "cedis": "sídi",
    "pesewa": "pɛsɛwa", "pesewas": "pɛsɛwa",
    "dollar": "dɔla", "dollars": "dɔla",
    "euro": "euro", "euros": "euro",
    "pound": "sí", "pounds": "sí",
    "pence": "pɛnsi", "penny": "pɛnsi",
    "yen": "yɛn",
    "cowrie": "kpã̀", "cowries": "kpã̀",
    "franc": "fraŋ", "francs": "fraŋ",
}

CURRENCY_SYMBOLS: Dict[str, str] = {
    "$": "dɔla", "€": "euro", "£": "sí", "¥": "yɛn",
    "₵": "sídi", "GH₵": "sídi",
}

ERA_MAP: Dict[str, str] = {
    "bce": "L.F.K.", "bc": "L.F.K.",
    "ce": "K.F.S.", "ad": "K.F.S.",
}

#: English number-word vocabulary for the parser.
_EN_ONES: Dict[str, int] = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14,
    "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18,
    "nineteen": 19,
}
_EN_TENS: Dict[str, int] = {
    "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50,
    "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
}
_EN_SCALES: Dict[str, int] = {
    "thousand": 10 ** 3,
    "million": 10 ** 6,
    "billion": 10 ** 9,
    "trillion": 10 ** 12,
    "quadrillion": 10 ** 15,
    "quintillion": 10 ** 18,
    "sextillion": 10 ** 21,
    "septillion": 10 ** 24,
    "octillion": 10 ** 27,
    "nonillion": 10 ** 30,
    "decillion": 10 ** 33,
}
_EN_ORDINALS: Dict[str, int] = {
    "first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5,
    "sixth": 6, "seventh": 7, "eighth": 8, "ninth": 9, "tenth": 10,
    "eleventh": 11, "twelfth": 12, "thirteenth": 13, "fourteenth": 14,
    "fifteenth": 15, "sixteenth": 16, "seventeenth": 17, "eighteenth": 18,
    "nineteenth": 19, "twentieth": 20, "thirtieth": 30, "fortieth": 40,
    "fiftieth": 50, "sixtieth": 60, "seventieth": 70, "eightieth": 80,
    "ninetieth": 90, "hundredth": 100, "thousandth": 1000,
    "millionth": 10 ** 6, "billionth": 10 ** 9,
}
_EN_FRACTION_WORDS: Dict[str, int] = {
    "half": 2, "halves": 2, "third": 3, "thirds": 3,
    "quarter": 4, "quarters": 4, "fourth": 4, "fourths": 4,
    "fifth": 5, "fifths": 5, "sixth": 6, "sixths": 6,
    "seventh": 7, "sevenths": 7, "eighth": 8, "eighths": 8,
    "ninth": 9, "ninths": 9, "tenth": 10, "tenths": 10,
    "eleventh": 11, "twelfth": 12, "twentieth": 20,
    "hundredth": 100, "thousandth": 1000,
}

_ALL_NUMBER_WORDS = (
    list(_EN_ONES) + list(_EN_TENS) + list(_EN_SCALES)
    + list(_EN_ORDINALS) + list(_EN_FRACTION_WORDS) + ["and", "point"]
)
_NUMBER_WORD_RE = re.compile(
    r"(?<![\w])(?:" + "|".join(
        sorted((re.escape(w) for w in _ALL_NUMBER_WORDS), key=len, reverse=True)
    ) + r")(?![\w])",
    re.IGNORECASE,
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def _digits_only(text: str) -> str:
    """Remove comma/underscore grouping and surrounding spaces."""
    return re.sub(r"[,_\u00a0 ]", "", text.strip())


def _is_int_string(text: str) -> bool:
    return bool(re.fullmatch(r"[+-]?\d+", _digits_only(text)))


def _is_decimal_string(text: str) -> bool:
    t = _digits_only(text)
    return bool(re.fullmatch(r"[+-]?(?:\d+\.\d*|\.\d+)", t))


def _magnitude_phrase(k: int) -> str:
    """Dangme magnitude word for 10**(6 + 3k).

    ayɔ, ayɔ akpé, ayɔ lele kpé, ayɔ mĩ ayɔ, ayɔ mĩ ayɔ akpé, ...
    """
    if k < 0:
        raise ValueError("magnitude index must be >= 0")
    return "ayɔ" + (" mĩ ayɔ" * (k // 3)) + ["", " akpé", " lele kpé"][k % 3]


# ---------------------------------------------------------------------------
# Main class
# ---------------------------------------------------------------------------


class DangmeNumbers:
    """Rule-based English->Dangme numeral translator plus reverse parser."""

    # -- Integers ---------------------------------------------------------

    def int_to_dangme(self, number: int) -> str:
        """Translate an arbitrary-size integer into Dangme words."""
        if isinstance(number, bool):  # bool is an int subclass
            number = int(number)
        if number < 0:
            return f"{NEGATIVE} {self.int_to_dangme(-number)}"
        if number == 0:
            return ZERO
        if number < 10:
            return DIGITS[number]
        if number == 10:
            return TEN
        if number < 20:
            return f"{TEN} {CONNECTOR} {DIGITS[number - 10]}"
        if number < 100:
            tens, units = divmod(number, 10)
            base = f"{TENS} {DIGITS[tens]}"
            return base if units == 0 else f"{base} {CONNECTOR} {DIGITS[units]}"
        if number < 1000:
            hundreds, rem = divmod(number, 100)
            base = HUNDRED if hundreds == 1 else f"{HUNDRED} {DIGITS[hundreds]}"
            return base if rem == 0 else f"{base} {CONNECTOR} {self.int_to_dangme(rem)}"
        if number < 10 ** 6:
            thousands, rem = divmod(number, 1000)
            base = THOUSAND if thousands == 1 else f"{THOUSAND} {self.int_to_dangme(thousands)}"
            return base if rem == 0 else f"{base} {CONNECTOR} {E_NYA} {self.int_to_dangme(rem)}"

        # 10**6 and above
        k = 0
        mag = 10 ** 6
        while mag * 1000 <= number:
            mag *= 1000
            k += 1
        multiplier, rem = divmod(number, mag)
        base = _magnitude_phrase(k)
        if multiplier > 1:
            base = f"{base} {self.int_to_dangme(multiplier)}"
        if rem:
            base = f"{base} {CONNECTOR} {E_NYA} {self.int_to_dangme(rem)}"
        return base

    def int_to_english(self, number: int) -> str:
        """Standard short-scale English for the reverse direction."""
        if number < 0:
            return f"minus {self.int_to_english(-number)}"
        if number < 20:
            for word, value in _EN_ONES.items():
                if value == number:
                    return word
        if number < 100:
            tens, units = divmod(number, 10)
            tw = next(w for w, v in _EN_TENS.items() if v == tens * 10)
            return tw if units == 0 else f"{tw}-{self.int_to_english(units)}"
        if number < 1000:
            hundreds, rem = divmod(number, 100)
            head = f"{self.int_to_english(hundreds)} hundred"
            return head if rem == 0 else f"{head} and {self.int_to_english(rem)}"
        for scale, word in (
            (10 ** 33, "decillion"), (10 ** 30, "nonillion"),
            (10 ** 27, "octillion"), (10 ** 24, "septillion"),
            (10 ** 21, "sextillion"), (10 ** 18, "quintillion"),
            (10 ** 15, "quadrillion"), (10 ** 12, "trillion"),
            (10 ** 9, "billion"), (10 ** 6, "million"),
            (10 ** 3, "thousand"),
        ):
            if number >= scale:
                main, rem = divmod(number, scale)
                head = f"{self.int_to_english(main)} {word}"
                return head if rem == 0 else f"{head} {self.int_to_english(rem)}"
        # Fallback: digit-by-digit (very large numbers beyond vocabulary)
        return " ".join(self.int_to_english(int(d)) for d in str(number))

    # -- Decimals ---------------------------------------------------------

    def decimal_to_dangme(self, text: Union[str, Decimal, float]) -> str:
        """Translate a decimal string/number to Dangme.

        ``12.05`` -> ``nyɔ̃ngmã́ kɛ ényɔ̃ kɛ ngmlóbí ekō bé énũɔ̃``
        ``0.5``   -> ``ngmlóbí énũɔ̃``
        """
        raw = _nfc(str(text)).strip()
        raw = _digits_only(raw)
        negative = raw.startswith("-")
        raw = raw.lstrip("+-")
        if "." not in raw:
            return self.int_to_dangme(-int(raw) if negative else int(raw))
        whole, frac = raw.split(".", 1)
        whole = whole or "0"
        parts: List[str] = []
        if int(whole) != 0 or not frac.strip("0"):
            parts.append(self.int_to_dangme(int(whole)))
            if frac:
                parts.append(CONNECTOR)
        if frac:
            parts.append(DECIMAL_MARKER)
            for ch in frac:
                d = int(ch)
                parts.append(ZERO if d == 0 else DIGITS[d])
        result = " ".join(parts)
        return f"{NEGATIVE} {result}" if negative else result

    # -- Fractions --------------------------------------------------------

    def _fraction_cardinal(self, n: int) -> str:
        """Cardinal form used inside a fraction phrase (un-toned 1-10)."""
        if n in FRACTION_DIGITS:
            return FRACTION_DIGITS[n]
        # Larger denominators fall back to the integer engine; this is the
        # corpus pattern for e.g. hundreds/thousands in fraction phrases.
        return self.int_to_dangme(n)

    def fraction_to_dangme(self, numerator: int, denominator: int) -> str:
        """Translate a proper/improper fraction, including mixed numbers."""
        if denominator == 0:
            raise ZeroDivisionError("fraction denominator cannot be 0")
        negative = (numerator < 0) != (denominator < 0)
        n, d = abs(int(numerator)), abs(int(denominator))
        if d == 1:
            result = self.int_to_dangme(n)
        elif d == 2 and n == 1:
            result = HALF
        elif d == 2:
            # two halves, three halves (improper -> mixed below)
            whole, rem = divmod(n, d)
            if whole == 0:
                result = f"{HALF} {self._fraction_cardinal(n)}"
            elif rem == 0:
                result = self.int_to_dangme(whole)
            else:
                result = f"{self._fraction_cardinal(whole)} {CONNECTOR} {self.fraction_to_dangme(rem, d)}"
        else:
            whole, rem = divmod(n, d)
            if whole and rem:
                result = (f"{self._fraction_cardinal(whole)} {CONNECTOR} "
                          f"{self.fraction_to_dangme(rem, d)}")
            elif whole:
                result = self.int_to_dangme(whole)
            else:
                denom = self._fraction_cardinal(d)
                numer = self._fraction_cardinal(n)
                result = f"{FRACTION_MARKER} {denom} {FRACTION_OF} {numer}"
        return f"{NEGATIVE} {result}" if negative else result

    # -- Ordinals ---------------------------------------------------------

    def ordinal_to_dangme(self, number: int) -> str:
        """Translate an ordinal integer, e.g. 3 -> ``etɛne``."""
        if number <= 0:
            raise ValueError("ordinals start at 1")
        if number in ORDINAL_UNITS:
            return ORDINAL_UNITS[number]
        # Compose: translate the cardinal, then ordinalise the final word.
        card = self.int_to_dangme(number)
        words = card.split()
        if not words:
            return card
        words[-1] = self._ordinalise_word(words[-1])
        return " ".join(words)

    def _ordinalise_word(self, word: str) -> str:
        mapping = {
            "kákē": ORDINAL_ONE_COMPOUND,
            "ényɔ̃": "enyɔne",
            "étɛ̃̄": "etɛne",
            "éywiɛ": "eywiɛne",
            "énũɔ̃": "enuɔne",
            "ékpa": "ekpane",
            "kpaagō": "kpaagone",
            "kpaanyɔ̃": "kpaanyɔne",
            "nɛ̃̄ɛ̃̄": "nɛɛne",
            "nyɔ̃ngmã́": "nyɔngmane",
            "lafá": "lafane",
            "akpé": "akpene",
            "ayɔ": "ayɔne",
        }
        if word in mapping:
            return mapping[word]
        # already an ordinal or a connector word
        return word if word.endswith("ne") else f"{word}ne"

    # -- Percent ----------------------------------------------------------

    def percent_to_dangme(self, value: Union[int, float, str, Decimal, Fraction]) -> str:
        """``30%`` -> ``lafa mi gba mi nyĩngmí etɛ``."""
        if isinstance(value, Fraction):
            body = (self.fraction_to_dangme(value.numerator, value.denominator)
                    if value.denominator != 1 else self.int_to_dangme(value.numerator))
        elif isinstance(value, int):
            body = self.int_to_dangme(value)
        else:
            body = self._number_to_dangme(value)
        return f"{PERCENT} {body}"

    # -- Generic dispatch -------------------------------------------------

    def _number_to_dangme(self, value: Union[int, float, Decimal, Fraction, str]) -> str:
        if isinstance(value, bool):
            value = int(value)
        if isinstance(value, int):
            return self.int_to_dangme(value)
        if isinstance(value, Fraction):
            return self.fraction_to_dangme(value.numerator, value.denominator)
        if isinstance(value, Decimal):
            if value == value.to_integral_value():
                return self.int_to_dangme(int(value))
            return self.decimal_to_dangme(value)
        if isinstance(value, float):
            if math.isfinite(value) and float(value).is_integer():
                return self.int_to_dangme(int(value))
            return self.decimal_to_dangme(Decimal(str(value)))
        if isinstance(value, str):
            parsed = self.parse_english_expression(value)
            if parsed is None:
                raise ValueError(f"not a number expression: {value!r}")
            return parsed
        raise TypeError(f"unsupported number type: {type(value)!r}")

    def translate_value(self, value: Union[int, float, Decimal, Fraction, str]) -> str:
        """Public alias for translating a numeric value."""
        if isinstance(value, str):
            parsed = self.parse_english_expression(value)
            if parsed is None:
                raise ValueError(f"not a number expression: {value!r}")
            return parsed
        return self._number_to_dangme(value)

    # -- English expression parser ---------------------------------------

    def parse_english_expression(self, raw: str) -> Optional[str]:
        """Translate an English number expression.

        Handles digits (``1,234.50``), fractions (``1/4``), mixed numbers
        (``2 3/4``), English words (``three and a half``), percents
        (``30%``, ``30 percent``), ordinals (``3rd``, ``third``),
        currency (``5 cedis``), dates (``December 26, 2004``), clock times
        and ranges.
        """
        if raw is None:
            return None
        text = _nfc(str(raw)).strip()
        if not text:
            return None

        # 1. Dates and times before generic numbers.
        for fn in (self._try_date, self._try_time):
            out = fn(text)
            if out is not None:
                return out

        # 2. Currency.
        out = self._try_currency(text)
        if out is not None:
            return out

        # 3. Percent.
        out = self._try_percent(text)
        if out is not None:
            return out

        # 4. Ranges.
        out = self._try_range(text)
        if out is not None:
            return out

        # 5. Ordinals (digit or word).
        out = self._try_ordinal(text)
        if out is not None:
            return out

        # 6. Mixed number: "2 3/4", "3 and a half", "three and a half".
        out = self._try_mixed(text)
        if out is not None:
            return out

        # 7. Fraction: "1/4", "three fourths", "one out of four".
        out = self._try_fraction(text)
        if out is not None:
            return out

        # 8. Plain decimal / integer digits.
        stripped = _digits_only(text)
        if _is_decimal_string(stripped):
            return self.decimal_to_dangme(stripped)
        if _is_int_string(stripped):
            return self.int_to_dangme(int(stripped))

        # 9. English number words.
        out = self._try_english_words(text)
        if out is not None:
            return out

        return None

    # Backwards-compatible alias used by the old modules.
    def translate(self, value: Union[int, float, str, Decimal, Fraction]) -> Any:
        if isinstance(value, str):
            out = self.parse_english_expression(value)
            return out if out is not None else value
        return self._number_to_dangme(value)

    def translate_decimal(self, number_str: str) -> str:
        return self.decimal_to_dangme(number_str)

    # -- English word parser ---------------------------------------------

    def _try_english_words(self, text: str) -> Optional[str]:
        """Parse a pure English number-word phrase if possible."""
        value = self.parse_english_words(text)
        if value is None:
            return None
        return self._number_to_dangme(value)

    def parse_english_words(self, text: str) -> Optional[Union[int, Decimal, Fraction]]:
        """Parse English number words into a Python numeric value."""
        if not text:
            return None
        raw_low = _nfc(text).lower().replace("-", " ").strip()
        # Mixed number words: "three and a half", "one and one half".
        # Handle before the generic "and" removal, otherwise the whole part
        # is lost.
        mixed = re.fullmatch(r"(.+?)\s+and\s+(.+)", raw_low)
        if mixed:
            left_tokens = re.sub(r"[^\w\s]", " ", mixed.group(1)).split()
            right_tokens = re.sub(r"[^\w\s]", " ", mixed.group(2)).split()
            if right_tokens and right_tokens[-1] in _EN_FRACTION_WORDS:
                left_val = self._parse_cardinal(left_tokens)
                right_val = self._parse_word_tokens(right_tokens)
                if left_val is not None and isinstance(right_val, Fraction):
                    return Fraction(left_val) + right_val
        low = re.sub(r"\band\b", " ", raw_low)
        low = re.sub(r"[^\w\s./%]", " ", low)
        low = re.sub(r"\s+", " ", low).strip()
        if not low:
            return None
        tokens = low.split()
        if not tokens:
            return None
        negative = False
        if tokens[0] in ("minus", "negative"):
            negative = True
            tokens = tokens[1:]
        if not tokens:
            return None
        try:
            value = self._parse_word_tokens(tokens)
        except (ValueError, ZeroDivisionError):
            return None
        if value is None:
            return None
        return -value if negative else value

    def _parse_word_tokens(self, tokens: Sequence[str]) -> Optional[Union[int, Decimal, Fraction]]:
        # "one out of four" / "1 in 4" style (words or digits)
        joined = " ".join(tokens)
        # Already handled by _try_fraction for digits; here words only.
        m = re.fullmatch(r"(\w+|\d+)\s+(?:out of|in)\s+(\w+|\d+)", joined)
        if m:
            left = self._word_or_digit_value(m.group(1))
            right = self._word_or_digit_value(m.group(2))
            if left is None or right is None or right == 0:
                return None
            return Fraction(int(left), int(right))

        # Fraction words: "half", "two thirds", "a quarter" ...
        for idx, tok in enumerate(tokens):
            if tok in _EN_FRACTION_WORDS:
                denom = _EN_FRACTION_WORDS[tok]
                left_tokens = list(tokens[:idx])
                if left_tokens in ([], ["a"], ["an"], ["one"]):
                    numerator = 1
                else:
                    numerator = self._parse_cardinal(left_tokens)
                    if numerator is None:
                        return None
                return Fraction(int(numerator), denom)

        # Decimal: "one point five"
        if "point" in tokens:
            idx = tokens.index("point")
            whole_tokens = tokens[:idx]
            frac_tokens = tokens[idx + 1:]
            whole = self._parse_cardinal(whole_tokens) if whole_tokens else 0
            if whole is None:
                return None
            digits = []
            for tok in frac_tokens:
                if tok not in _EN_ONES:
                    return None
                digits.append(str(_EN_ONES[tok]))
            if not digits and whole is None:
                return None
            return Decimal(f"{int(whole)}.{''.join(digits) if digits else 0}")

        # Plain cardinal words.
        return self._parse_cardinal(tokens)

    def _word_or_digit_value(self, token: str) -> Optional[int]:
        if token.isdigit():
            return int(token)
        return _EN_ONES.get(token) or _EN_TENS.get(token)

    def _parse_cardinal(self, tokens: Sequence[str]) -> Optional[int]:
        """Parse English cardinal words (no fractions/decimals)."""
        if not tokens:
            return 0
        total = 0
        current = 0
        for tok in tokens:
            if tok in _EN_ONES:
                current += _EN_ONES[tok]
            elif tok in _EN_TENS:
                current += _EN_TENS[tok]
            elif tok in _EN_SCALES:
                scale = _EN_SCALES[tok]
                if current == 0:
                    current = 1
                total += current * scale
                current = 0
            elif tok in ("hundred",):
                if current == 0:
                    current = 1
                current *= 100
            else:
                return None
        return total + current

    # -- Ordinals parsing -------------------------------------------------

    def _try_ordinal(self, text: str) -> Optional[str]:
        low = text.lower().strip()
        m = re.fullmatch(r"(\d+)(?:st|nd|rd|th)", low)
        if m:
            return self.ordinal_to_dangme(int(m.group(1)))
        if low in _EN_ORDINALS:
            return self.ordinal_to_dangme(_EN_ORDINALS[low])
        return None

    # -- Fraction parsing -------------------------------------------------

    def _try_fraction(self, text: str) -> Optional[str]:
        t = _nfc(text).strip()
        # numeric slash fraction, optional spaces: 1/4, 3 / 10
        m = re.fullmatch(r"([+-]?\d+)\s*/\s*([+-]?\d+)", t)
        if m:
            return self.fraction_to_dangme(int(m.group(1)), int(m.group(2)))
        # "two halves" is a count of half-units, not 2/2 = 1.
        m = re.fullmatch(r"(.+?)\s+halves", t, re.IGNORECASE)
        if m:
            count = self.parse_english_words(m.group(1))
            if isinstance(count, int) and count > 0:
                return f"{HALF} {self._fraction_cardinal(count)}"
        # "one out of four" / "1 out of 4" / "one in four"
        m = re.fullmatch(r"(.+?)\s+(?:out of|in)\s+(.+)", t, re.IGNORECASE)
        if m:
            left = self._parse_atomic_value(m.group(1))
            right = self._parse_atomic_value(m.group(2))
            if left is not None and right not in (None, 0):
                return self.fraction_to_dangme(int(left), int(right))
        # English fraction words: "three fourths", "one half"
        return self._try_english_words(t)

    def _parse_atomic_value(self, text: str) -> Optional[int]:
        t = text.strip().lower()
        if t.isdigit():
            return int(t)
        if t in _EN_ONES:
            return _EN_ONES[t]
        if t in _EN_TENS:
            return _EN_TENS[t]
        return None

    # -- Mixed numbers ----------------------------------------------------

    def _try_mixed(self, text: str) -> Optional[str]:
        t = _nfc(text).strip()
        # 2 3/4
        m = re.fullmatch(r"([+-]?\d+)\s+(\d+)\s*/\s*(\d+)", t)
        if m:
            whole, num, den = int(m.group(1)), int(m.group(2)), int(m.group(3))
            sign = -1 if whole < 0 else 1
            whole_abs = abs(whole)
            frac = Fraction(num, den)
            if sign < 0:
                frac = -frac
            total = Fraction(whole_abs) + frac
            return self.fraction_to_dangme(total.numerator, total.denominator)
        # 3 and a half / three and a half / 3 and 1/2
        m = re.fullmatch(
            r"(.+?)\s+and\s+(?:a\s+|an\s+)?(.+)", t, re.IGNORECASE)
        if m:
            left = self._parse_atomic_value(m.group(1))
            if left is None:
                left = self._parse_cardinal(_nfc(m.group(1)).lower().replace("-", " ").split())
            right_raw = m.group(2).strip()
            right: Optional[Union[int, Fraction]] = None
            rm = re.fullmatch(r"(\d+)\s*/\s*(\d+)", right_raw)
            if rm:
                right = Fraction(int(rm.group(1)), int(rm.group(2)))
            else:
                parts = right_raw.lower().replace("-", " ").split()
                if parts and parts[0] in ("a", "an"):
                    parts = parts[1:]
                if len(parts) == 1 and parts[0] in _EN_FRACTION_WORDS:
                    right = Fraction(1, _EN_FRACTION_WORDS[parts[0]])
                elif len(parts) == 2 and parts[1] in _EN_FRACTION_WORDS:
                    numerator = self._parse_cardinal([parts[0]])
                    if numerator is not None:
                        right = Fraction(numerator, _EN_FRACTION_WORDS[parts[1]])
            if left is not None and right is not None:
                total = Fraction(int(left)) + right
                return self.fraction_to_dangme(total.numerator, total.denominator)
        return None

    # -- Percent parsing --------------------------------------------------

    def _try_percent(self, text: str) -> Optional[str]:
        t = _nfc(text).strip()
        m = re.fullmatch(r"(.+?)\s*(?:%|percent|per cent)", t, re.IGNORECASE)
        if not m:
            return None
        body = m.group(1).strip()
        value: Optional[Union[int, Decimal, Fraction]] = None
        stripped = _digits_only(body)
        if _is_int_string(stripped):
            value = int(stripped)
        elif _is_decimal_string(stripped):
            value = Decimal(stripped)
        else:
            fm = re.fullmatch(r"(\d+)\s*/\s*(\d+)", body)
            if fm:
                value = Fraction(int(fm.group(1)), int(fm.group(2)))
            else:
                value = self.parse_english_words(body)
        if value is None:
            return None
        return self.percent_to_dangme(value)

    # -- Ranges -----------------------------------------------------------

    def _try_range(self, text: str) -> Optional[str]:
        t = _nfc(text).strip()
        # "from 5 to 10"
        m = re.fullmatch(r"from\s+(.+?)\s+to\s+(.+)", t, re.IGNORECASE)
        if m:
            left, right = self._parse_atomic_value(m.group(1)), self._parse_atomic_value(m.group(2))
            if left is not None and right is not None:
                return (f"{CONNECTOR} je {self.int_to_dangme(left)} "
                        f"{CONNECTOR} ya si {self.int_to_dangme(right)}")
        # "5-10", "5 - 10", en/em dash
        m = re.fullmatch(r"(\d[\d,]*)\s*[-\u2013\u2014]\s*(\d[\d,]*)", t)
        if m:
            left, right = int(_digits_only(m.group(1))), int(_digits_only(m.group(2)))
            return f"{self.int_to_dangme(left)} {CONNECTOR} ya si {self.int_to_dangme(right)}"
        return None

    # -- Dates ------------------------------------------------------------

    def _try_date(self, text: str) -> Optional[str]:
        t = _nfc(text).strip()
        era = ""
        em = re.search(r"\b(B\.?C\.?E\.?|C\.?E\.?|A\.?D\.?|B\.?C\.?)\b", t, re.IGNORECASE)
        if em:
            key = re.sub(r"[^a-z]", "", em.group(1).lower())
            era = ERA_MAP.get(key, "")
            t = (t[:em.start()] + t[em.end():]).strip(" ,")

        # ISO: 2004-12-26
        m = re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})", t)
        if m:
            year, month, day = map(int, m.groups())
            return self._format_date(year, month, day, era)

        # Month day[, year]
        month_names = "|".join(sorted(MONTHS, key=len, reverse=True))
        m = re.fullmatch(
            rf"({month_names})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{{1,4}}))?",
            t, re.IGNORECASE)
        if m:
            month = MONTHS[m.group(1).lower().rstrip(".")]
            day = int(m.group(2))
            year = int(m.group(3)) if m.group(3) else None
            return self._format_date(year, month, day, era, month_word=month)

        # day Month [year]
        m = re.fullmatch(
            rf"(\d{{1,2}})(?:st|nd|rd|th)?\s+(?:of\s+)?({month_names})\.?(?:\s*,?\s*(\d{{1,4}}))?",
            t, re.IGNORECASE)
        if m:
            day = int(m.group(1))
            month = MONTHS[m.group(2).lower().rstrip(".")]
            year = int(m.group(3)) if m.group(3) else None
            return self._format_date(year, month, day, era, month_word=month)
        return None

    def _format_date(
        self,
        year: Optional[int],
        month: Union[int, str],
        day: int,
        era: str = "",
        month_word: Optional[str] = None,
    ) -> str:
        if month_word is None:
            month_word = MONTH_NUMBERS[int(month)] if isinstance(month, int) else str(month)
        day_word = self.ordinal_to_dangme(day) if day > 0 else self.int_to_dangme(day)
        out = f"{month_word} ligbi {day_word}"
        if year is not None:
            out += f", jeha {self.int_to_dangme(year)}"
            if era:
                out += f" {era}"
        elif era:
            out += f" {era}"
        return out

    # -- Clock times ------------------------------------------------------

    def _try_time(self, text: str) -> Optional[str]:
        t = _nfc(text).strip()
        m = re.fullmatch(r"(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?",
                         t, re.IGNORECASE)
        if not m:
            return None
        hour = int(m.group(1))
        minute = int(m.group(2))
        suffix = (m.group(4) or "").lower().replace(".", "")
        prefix = ""
        if suffix in ("am",):
            prefix = "mɔtu "
        elif suffix in ("pm",):
            prefix = "nyɔ mi "
        out = f"{prefix}ngmlɛ {self.int_to_dangme(hour)}"
        if minute:
            out += f" {CONNECTOR} miniti {self.int_to_dangme(minute)}"
        return out

    # -- Currency ---------------------------------------------------------

    def _try_currency(self, text: str) -> Optional[str]:
        t = _nfc(text).strip()
        # symbol first: $5.50
        m = re.fullmatch(r"([$€£¥₵]|GH₵)\s*(\d[\d,]*(?:\.\d+)?)", t)
        if m:
            currency = CURRENCY_SYMBOLS.get(m.group(1), m.group(1))
            return f"{currency} {self._amount_word(m.group(2))}"
        # amount then word: 5 cedis, 1.5 pence
        m = re.fullmatch(r"(\d[\d,]*(?:\.\d+)?)\s+([A-Za-z]+)", t)
        if m:
            cur = CURRENCY.get(m.group(2).lower())
            if cur:
                return f"{cur} {self._amount_word(m.group(1))}"
        return None

    def _amount_word(self, amount: str) -> str:
        a = _digits_only(amount)
        if _is_int_string(a):
            return self.int_to_dangme(int(a))
        if _is_decimal_string(a):
            return self.decimal_to_dangme(a)
        return amount

    # -- Text-level replacement ------------------------------------------

    def translate_numbers_in_text(self, text: str, direction: str = "en2dag") -> str:
        """Replace numeric expressions inside a sentence.

        This is the hook used by the translation pipeline: it does not try to
        translate the surrounding language, only the numbers/fractions/dates.
        """
        if not text:
            return text
        if direction == "dag2en":
            return self._replace_dangme_numbers_in_text(text)
        return self._replace_english_numbers_in_text(text)

    def _replace_english_numbers_in_text(self, text: str) -> str:
        out = _nfc(text)

        # Dates, times, currency, percent, ranges: full-span regexes.
        patterns: List[Tuple[re.Pattern, Any]] = []

        month_names = "|".join(sorted(MONTHS, key=len, reverse=True))
        patterns.append((
            re.compile(
                rf"\b(?:{month_names})\.?\s+\d{{1,2}}(?:st|nd|rd|th)?(?:\s*,?\s*\d{{1,4}})?\b",
                re.IGNORECASE),
            lambda m: self._try_date(m.group(0)) or m.group(0),
        ))
        patterns.append((
            re.compile(r"\b(?:at\s+)?\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)\b",
                       re.IGNORECASE),
            lambda m: self._try_time(m.group(0)) or m.group(0),
        ))
        patterns.append((
            re.compile(r"(?:[$€£¥₵]|GH₵)\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s+"
                       r"(?:cedis?|pesewas?|dollars?|euros?|pounds?|pence|penny|yen|cowries?)\b",
                       re.IGNORECASE),
            lambda m: self._try_currency(m.group(0)) or m.group(0),
        ))
        patterns.append((
            re.compile(r"\b\d[\d,.]*\s*(?:%|percent\b|per cent\b)", re.IGNORECASE),
            lambda m: self._try_percent(m.group(0)) or m.group(0),
        ))
        patterns.append((
            re.compile(r"\bfrom\s+\d[\d,.]*\s+to\s+\d[\d,.]*\b", re.IGNORECASE),
            lambda m: self._try_range(m.group(0)) or m.group(0),
        ))
        patterns.append((
            re.compile(r"\b\d[\d,]*\s*[-\u2013\u2014]\s*\d[\d,]*\b"),
            lambda m: self._try_range(m.group(0)) or m.group(0),
        ))
        patterns.append((
            re.compile(r"\b\d+\s*/\s*\d+\b"),
            lambda m: self._try_fraction(m.group(0)) or m.group(0),
        ))
        patterns.append((
            re.compile(r"\b\d[\d,]*\.\d+\b"),
            lambda m: self.decimal_to_dangme(m.group(0)),
        ))
        patterns.append((
            re.compile(r"\b\d{1,3}(?:,\d{3})+\b|\b\d+\b"),
            lambda m: self.int_to_dangme(int(_digits_only(m.group(0)))),
        ))

        for pattern, repl in patterns:
            out = pattern.sub(repl, out)

        # English number words (longest match first).
        out = self._replace_english_number_words(out)
        return out

    def _is_number_word(self, word: str) -> bool:
        w = word.lower()
        return (
            w in _EN_ONES or w in _EN_TENS or w in _EN_SCALES
            or w == "hundred"
            or w in _EN_FRACTION_WORDS or w in _EN_ORDINALS
            or w in ("and", "point", "a", "an", "out", "of", "in")
        )

    def _replace_english_number_words(self, text: str) -> str:
        """Replace runs of English number words with Dangme words."""
        tokens = re.split(r"(\W+)", text)
        result: List[str] = []
        i = 0
        while i < len(tokens):
            tok = tokens[i]
            starts_number = (
                tok
                and tok.isalpha()
                and tok.lower() not in ("and", "point", "a", "an", "out", "of", "in")
                and self._is_number_word(tok)
            )
            if starts_number:
                j = i
                run: List[str] = []
                while j < len(tokens):
                    w = tokens[j]
                    if w and w.isalpha() and self._is_number_word(w):
                        run.append(w)
                        j += 2  # skip the separator token
                    else:
                        break
                if run:
                    candidate = " ".join(run)
                    parsed = self.parse_english_expression(candidate)
                    if parsed is not None:
                        result.append(parsed)
                        i = j - 1
                        continue
            result.append(tok)
            i += 1
        return "".join(result)

    def _replace_dangme_numbers_in_text(self, text: str) -> str:
        """Best-effort Dangme number phrase -> English digits/words."""
        # Keep this conservative: replace standalone numeric phrases only.
        def repl(match: re.Match) -> str:
            parsed = self.parse_dangme_number(match.group(0))
            if parsed is None:
                return match.group(0)
            return self._dangme_parse_to_english(parsed)

        pattern = re.compile(
            r"\b(?:hĩɔ̃\s+)?(?:ekō bé|kákē|ényɔ̃|étɛ̃̄|éywiɛ|énũɔ̃|ékpa|kpaagō|"
            r"kpaanyɔ̃|nɛ̃̄ɛ̃̄|lafá|akpé|ayɔ|nyɔ̃ngmã́|nyĩngmí|kɛ|e|nyã|"
            r"ngmlóbí|mi dlami|fã|kake|enyɔ|etɛ|eywiɛ|enuɔ|ekpa|kpaago|"
            r"kpaanyɔ|nɛɛ|nyɔngma|mi|lafa|gba|ne)+",
            re.IGNORECASE)
        return pattern.sub(repl, text)

    def _dangme_parse_to_english(self, parsed: Dict[str, Any]) -> str:
        kind = parsed.get("kind")
        if kind == "int":
            return str(parsed["value"])
        if kind == "decimal":
            return str(parsed["value"])
        if kind == "fraction":
            frac = parsed["value"]
            return f"{frac.numerator}/{frac.denominator}"
        if kind == "percent":
            return f"{parsed['value']}%"
        if kind == "ordinal":
            return f"{parsed['value']}"
        return str(parsed.get("value", ""))

    # -- Reverse parser ---------------------------------------------------

    def parse_dangme_number(self, text: str) -> Optional[Dict[str, Any]]:
        """Parse a Dangme number phrase into a structured value.

        Returns a dict with a ``kind`` key:
          int / decimal / fraction / percent / ordinal
        """
        raw = _nfc(text).strip().strip(".,;:")
        if not raw:
            return None
        low = self._strip_dangme_diacritics(raw.lower())

        # percent
        if low.startswith("lafa mi gba mi"):
            body = raw[len("lafa mi gba mi"):].strip()
            inner = self.parse_dangme_number(body)
            if inner and inner["kind"] in ("int", "decimal", "fraction"):
                return {"kind": "percent", "value": inner["value"]}
            return None

        # negative
        negative = low.startswith("hio")
        if negative:
            inner_text = raw.split(None, 1)[1] if " " in raw else ""
            inner = self.parse_dangme_number(inner_text)
            if inner and inner["kind"] in ("int", "decimal", "fraction"):
                val = inner["value"]
                if isinstance(val, Fraction):
                    return {"kind": "fraction", "value": -val}
                return {"kind": inner["kind"], "value": -val}
            return None

        # fraction
        if low.startswith("mi dlami") or low.startswith("fa"):
            frag = self._parse_dangme_fraction(raw)
            if frag is not None:
                return {"kind": "fraction", "value": frag}
            return None

        # decimal
        if "ngmlobi" in low:
            idx = low.index("ngmlobi")
            left = raw[:idx]
            right = raw[idx + len("ngmlobi"):]
            left_val = 0
            if left.strip():
                left_obj = self.parse_dangme_number(left)
                if left_obj and left_obj["kind"] == "int":
                    left_val = left_obj["value"]
            digits = []
            for tok in right.split():
                word = self._strip_dangme_diacritics(tok.lower())
                if word in ("eko", "eko be"):
                    digits.append("0")
                else:
                    d = self._dangme_digit_value(tok)
                    if d is None:
                        return None
                    digits.append(str(d))
            if not digits:
                return None
            return {"kind": "decimal", "value": Decimal(f"{left_val}.{''.join(digits)}")}

        # ordinal
        if low.endswith("ne") or low in ("kekleekle",):
            value = self._parse_dangme_ordinal(raw)
            if value is not None:
                return {"kind": "ordinal", "value": value}
            return None

        # integer
        value = self._parse_dangme_integer(raw)
        if value is not None:
            return {"kind": "int", "value": value}
        return None

    def _parse_dangme_fraction(self, raw: str) -> Optional[Fraction]:
        low = self._strip_dangme_diacritics(raw.lower())
        # half forms
        if low in ("fa", "fa kake", "fa enyɔ", "fa enyo"):
            return Fraction(1, 2) if low in ("fa", "fa kake") else Fraction(2, 2)
        m = re.match(r"^fa\s+(.+)$", low)
        if m:
            num = self._dangme_value_or_none(m.group(1))
            if num is not None:
                return Fraction(num, 2)
        m = re.match(r"^mi dlami\s+(.+?)\s+mi\s+(.+)$", low)
        if not m:
            return None
        denom = self._dangme_value_or_none(m.group(1))
        numer = self._dangme_value_or_none(m.group(2))
        if denom is None or numer is None or denom == 0:
            return None
        return Fraction(numer, denom)

    def _parse_dangme_ordinal(self, raw: str) -> Optional[int]:
        low = self._strip_dangme_diacritics(raw.lower())
        ord_map = {
            "kekleekle": 1, "kakene": 1,
            "enyone": 2, "etene": 3, "eywiene": 4,
            "enuone": 5, "ekpane": 6, "kpaagone": 7,
            "kpaanyone": 8, "neene": 9, "nyongmane": 10,
            "lafane": 100, "akpene": 1000,
        }
        if low in ord_map:
            return ord_map[low]
        # compound: strip final "ne" and parse cardinal
        if low.endswith("ne"):
            stem = low[:-2]
            value = self._parse_dangme_integer(stem)
            if value is not None:
                return value
        return None

    def _parse_dangme_integer(self, raw: str) -> Optional[int]:
        words = [w for w in self._strip_dangme_diacritics(raw.lower()).split()
                 if w not in ("ke", "e", "nya", "nyaa")]
        if not words:
            return None
        # magnitude phrases first (longest match)
        max_k = max(0, (len(words) - 1) // 3) + 1
        for k in range(3 * max_k + 3, -1, -1):
            phrase = _magnitude_phrase(k).split()
            phrase = [self._strip_dangme_diacritics(w) for w in phrase]
            plen = len(phrase)
            for idx in range(len(words) - plen + 1):
                if words[idx:idx + plen] == phrase:
                    left, right = words[:idx], words[idx + plen:]
                    mult, rem = self._split_multiplier(right)
                    left_val = self._parse_sub_thousand(left) if left else 1
                    mult_val = self._parse_sub_thousand(mult) if mult else 1
                    if mult_val == 0:
                        return None
                    value = left_val * mult_val * (10 ** (6 + 3 * k))
                    if rem:
                        rem_val = self._parse_dangme_integer(" ".join(rem))
                        if rem_val is None:
                            return None
                        value += rem_val
                    return value
        # thousands
        for idx, w in enumerate(words):
            if w == "akpe":
                left, right = words[:idx], words[idx + 1:]
                mult, rem = self._split_multiplier(right)
                left_val = self._parse_sub_thousand(left) if left else 1
                mult_val = self._parse_sub_thousand(mult) if mult else 1
                if mult_val == 0:
                    return None
                value = left_val * mult_val * 1000
                if rem:
                    rem_val = self._parse_dangme_integer(" ".join(rem))
                    if rem_val is None:
                        return None
                    value += rem_val
                return value
        return self._parse_sub_thousand(words)

    def _split_multiplier(self, tokens: Sequence[str]) -> Tuple[List[str], List[str]]:
        for idx in range(len(tokens) - 2):
            if list(tokens[idx:idx + 3]) == ["ke", "e", "nya"]:
                return list(tokens[:idx]), list(tokens[idx + 3:])
        if tokens and tokens[0] in ("nya", "nyaa"):
            return [], list(tokens[1:])
        return list(tokens), []

    def _parse_sub_thousand(self, words: Sequence[str]) -> Optional[int]:
        if not words:
            return 0
        total = 0
        i = 0
        while i < len(words):
            w = words[i]
            if w in ("lafa",):
                mult = 1
                if i + 1 < len(words):
                    v = self._dangme_digit_value(words[i + 1])
                    if v is not None and 1 <= v <= 9:
                        mult, i = v, i + 1
                total += 100 * mult
            elif w in ("nyingmi",):
                mult = 1
                if i + 1 < len(words):
                    v = self._dangme_digit_value(words[i + 1])
                    if v is not None and 1 <= v <= 9:
                        mult, i = v, i + 1
                total += 10 * mult
            elif w in ("nyongma",):
                total += 10
            else:
                v = self._dangme_digit_value(w)
                if v is None:
                    return None
                total += v
            i += 1
        return total

    def _dangme_digit_value(self, word: str) -> Optional[int]:
        w = self._strip_dangme_diacritics(word.lower())
        table = {
            "kake": 1, "kakee": 1,
            "enyo": 2, "ete": 3, "eywie": 4, "enuo": 5,
            "ekpa": 6, "kpaago": 7, "kpaanyo": 8, "nee": 9,
            "nyongma": 10, "nyingmi": 10,
        }
        if w in table:
            return table[w]
        if w in ("eko", "eko be"):
            return 0
        return None

    def _dangme_value_or_none(self, text: str) -> Optional[int]:
        parsed = self.parse_dangme_number(text)
        if parsed and parsed["kind"] in ("int", "ordinal"):
            return int(parsed["value"])
        return None

    def _strip_dangme_diacritics(self, text: str) -> str:
        """Normalise Dangme diacritics so matching is robust."""
        text = unicodedata.normalize("NFD", text)
        text = "".join(c for c in text if unicodedata.category(c) != "Mn")
        text = text.replace("ɔ", "o").replace("ɛ", "e")
        text = re.sub(r"[^a-z0-9\s./]", "", text)
        return re.sub(r"\s+", " ", text).strip()

    # -- Convenience ------------------------------------------------------

    def is_number(self, text: str) -> bool:
        return self.parse_english_expression(text) is not None

    def to_english_words(self, value: Union[int, float, Decimal, Fraction, str]) -> str:
        """English side helper used for TTS / reverse direction."""
        if isinstance(value, str):
            parsed = self.parse_english_expression(value)
            if parsed is None:
                return value
            # re-parse to a Python value via the same expression logic
            value = self._expression_to_python(value)
        if isinstance(value, bool):
            value = int(value)
        if isinstance(value, int):
            return self.int_to_english(value)
        if isinstance(value, Fraction):
            return f"{self.int_to_english(value.numerator)} over {self.int_to_english(value.denominator)}"
        if isinstance(value, Decimal):
            if value == value.to_integral_value():
                return self.int_to_english(int(value))
            whole, frac = str(value).split(".", 1)
            return (f"{self.int_to_english(int(whole))} point "
                    + " ".join(self.int_to_english(int(d)) for d in frac))
        if isinstance(value, float):
            return self.to_english_words(Decimal(str(value)))
        return str(value)

    def _expression_to_python(self, text: str) -> Union[int, Decimal, Fraction]:
        t = _digits_only(_nfc(text).strip())
        if _is_int_string(t):
            return int(t)
        if _is_decimal_string(t):
            return Decimal(t)
        m = re.fullmatch(r"([+-]?\d+)\s*/\s*([+-]?\d+)", _nfc(text).strip())
        if m:
            return Fraction(int(m.group(1)), int(m.group(2)))
        m = re.fullmatch(r"([+-]?\d+)\s+(\d+)\s*/\s*(\d+)", _nfc(text).strip())
        if m:
            return Fraction(int(m.group(1))) + Fraction(int(m.group(2)), int(m.group(3)))
        parsed = self.parse_english_words(text)
        if parsed is None:
            raise ValueError(text)
        return parsed


# ---------------------------------------------------------------------------
# Module-level singleton + compatibility wrappers
# ---------------------------------------------------------------------------

number_translator = DangmeNumbers()


def is_number(text: str) -> bool:
    """True if the text is a number expression we can translate."""
    return number_translator.is_number(text)


def translate_number(text: str) -> str:
    """Translate one number/date/currency expression to Dangme.

    On failure the original text is returned unchanged, which keeps the
    function safe to call from a translation pipeline.
    """
    if text is None:
        return text
    result = number_translator.parse_english_expression(text)
    return result if result is not None else str(text)


def translate_decimal(number_str: str) -> str:
    """Backwards-compatible alias for the old number modules."""
    return number_translator.decimal_to_dangme(number_str)


def translate_numbers_in_text(text: str, direction: str = "en2dag") -> str:
    """Replace numeric expressions in a sentence (see class docstring)."""
    return number_translator.translate_numbers_in_text(text, direction=direction)


def parse_dangme_number(text: str) -> Optional[Dict[str, Any]]:
    """Parse a Dangme number phrase into a structured value."""
    return number_translator.parse_dangme_number(text)


# ---------------------------------------------------------------------------
# CLI smoke-test
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import sys

    samples = sys.argv[1:] or [
        "0", "1", "7", "10", "11", "21", "40", "100", "101", "999",
        "1000", "1001", "2500", "10000", "999999", "1000000",
        "12345678901234567890", "3.14", "0.5", "12.05", "-2.5",
        "1/4", "3/10", "2/3", "1/2", "2 3/4", "3 and a half",
        "one out of four", "30%", "lafa mi gba mi nyĩngmí etɛ",
        "3rd", "11th", "December 26, 2004", "5 cedis", "$5.50",
        "from 1914 to 1918", "1,234,567",
    ]
    for s in samples:
        print(f"{s!r:45} -> {translate_number(s)!r}")
