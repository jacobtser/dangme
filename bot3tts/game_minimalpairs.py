import os
import random
import unicodedata
import logging
from collections import defaultdict

logger = logging.getLogger(__name__)

# User-facing intonation categories for basic recorded phonetics.
# plain == falling; nasal-falling == nasal.
INTONATION_ORDER = [
    "plain",
    "nasal",
    "rising",
    "macron",
    "nasal-rising",
    "nasal-macron",
]

INTONATION_LABELS = {
    "plain": "Plain (same as falling)",
    "nasal": "Nasal (same as nasal-falling)",
    "rising": "Rising",
    "macron": "Macron / level",
    "nasal-rising": "Nasal + rising",
    "nasal-macron": "Nasal + macron",
}

INTONATION_NOTE = (
    "Plain is the same as falling intonation. "
    "Nasal-falling intonation is the same as nasal intonation."
)


def _nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s)


def _nfd(s: str) -> str:
    return unicodedata.normalize("NFD", s)


def _base(s: str) -> str:
    return "".join(ch for ch in _nfd(s) if unicodedata.category(ch) != "Mn").upper()


def _marks(s: str) -> set[str]:
    return {unicodedata.name(ch, "") for ch in _nfd(s) if unicodedata.category(ch) == "Mn"}


def _intonation(s: str):
    marks = _marks(s)
    has_tilde = "COMBINING TILDE" in marks
    has_acute = "COMBINING ACUTE ACCENT" in marks
    has_grave = "COMBINING GRAVE ACCENT" in marks
    has_macron = "COMBINING MACRON" in marks
    # User mapping: plain same as falling; nasal-falling same as nasal.
    if has_tilde and has_acute:
        return "nasal-rising"
    if has_tilde and has_macron:
        return "nasal-macron"
    if has_tilde:
        return "nasal"  # includes nasal-falling
    if has_acute:
        return "rising"
    if has_macron:
        return "macron"
    # plain or falling(grave) -> plain
    if has_grave or not marks:
        return "plain"
    # Unknown mark combo: ignore for this basic-phonetics game.
    return None


class MinimalPairsGame:
    def __init__(self, vocab_source=None, audio_dir=None):
        self.vocab = vocab_source or {}
        self.audio_dir = audio_dir or os.path.join(
            os.path.dirname(os.path.abspath(__file__)), "static", "audio_files"
        )
        self.families = self._build_families()
        logger.info("Minimal Pairs: %d intonation families", len(self.families))

    def _build_families(self):
        if not os.path.isdir(self.audio_dir):
            logger.warning("Minimal Pairs audio dir missing: %s", self.audio_dir)
            return []
        by_base = defaultdict(dict)
        for fn in os.listdir(self.audio_dir):
            if not fn.lower().endswith(".wav"):
                continue
            name = _nfc(os.path.splitext(fn)[0])
            # Basic recorded phonetics: keep short single-syllable/phonetic forms.
            if len(name) > 6 or " " in name or "-" in name:
                continue
            b = _base(name)
            if not b or not b.isalpha():
                continue
            cat = _intonation(name)
            if cat not in INTONATION_ORDER:
                continue
            # Prefer the first seen recording for a category/base.
            by_base[b].setattrdefault if False else None
            by_base[b].setdefault(cat, name)

        families = []
        for b, cats in by_base.items():
            # Need a full set so the learner chooses among all requested intonations.
            if all(c in cats for c in INTONATION_ORDER):
                families.append({"base": b, "members": {c: cats[c] for c in INTONATION_ORDER}})
        families.sort(key=lambda x: x["base"])
        return families

    def get_question(self, difficulty="medium", level=1):
        if not self.families:
            return {"success": False, "error": "No basic phonetic intonation families available"}
        # Level controls progression through families; difficulty can also offset.
        try:
            level = max(1, int(level))
        except Exception:
            level = 1
        pool = self.families
        # Use level to rotate deterministically-ish but still varied.
        idx = (level - 1 + random.randint(0, max(0, len(pool) - 1))) % len(pool)
        family = pool[idx]
        correct_cat = random.choice(INTONATION_ORDER)
        prompt_word = family["members"][correct_cat]
        options = [family["members"][c] for c in INTONATION_ORDER]
        random.shuffle(options)
        return {
            "success": True,
            "prompt_word": prompt_word,
            "correct_answer": prompt_word,
            "correct_intonation": correct_cat,
            "options": options,
            "description": INTONATION_NOTE,
            "english": INTONATION_LABELS.get(correct_cat, correct_cat),
            "difficulty": difficulty,
            "level": level,
            "family_root": family["base"],
            "intonation_labels": INTONATION_LABELS,
            "intonation_order": INTONATION_ORDER,
            "note": INTONATION_NOTE,
        }

    def check_answer(self, answer, correct_answer):
        return _nfc(answer).strip().casefold() == _nfc(correct_answer).strip().casefold()


_game_instance = None


def get_minimal_pairs_game(vocab_source=None):
    global _game_instance
    if _game_instance is None:
        _game_instance = MinimalPairsGame(vocab_source=vocab_source)
    return _game_instance
