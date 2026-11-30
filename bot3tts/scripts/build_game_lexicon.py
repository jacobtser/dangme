"""Build ``data/game_lexicon.json``: the clean word list the games draw from.

The games used to read the whole translation dictionary
(``data/MODEL_TRAINER.json``, 12,930 Dangme entries). About half of those
entries are long Bible or magazine sentences, some are wrong or awkward, and
the source text is copyrighted. None of that belongs in a word game.

This script keeps only short, clean entries and then asks the Version 2
translation models to check each one in both directions:

* dag2en: translate the Dangme; does the result match one of the English glosses?
* en2dag: translate the first English gloss; does the result match the Dangme?

Each entry gets a ``score`` from 0 to 1 (the better of the two checks). The
games use entries at or above ``GAME_MIN_SCORE`` first and fall back to the
filtered list only when a game needs more words than the checked set has.

Run from ``bot3tts/`` with a Python that has ``ctranslate2`` and
``transformers<5`` (the V2 tokenizers need the Marian SentencePiece files)::

    python scripts/build_game_lexicon.py            # filter + model check
    python scripts/build_game_lexicon.py --no-model # filter only (fast)

The output is a derived word list: short dictionary words and phrases only,
no corpus sentences.
"""

from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "MODEL_TRAINER.json"
OUTPUT = ROOT / "data" / "game_lexicon.json"
EN2DAG = ROOT / "checkpoints" / "v2-en2dag-ct2-int8"
DAG2EN = ROOT / "checkpoints" / "v2-dag2en-ct2-int8"

MAX_DANGME_WORDS = 4
MAX_DANGME_CHARS = 32
MAX_ENGLISH_WORDS = 5
MAX_ENGLISH_CHARS = 40

# Words that mark scripture or publication text, which is copyrighted and not
# everyday vocabulary. Matched on whole English words, case-insensitive.
SCRIPTURE_WORDS = {
    "jehovah", "god", "lord", "israel", "israelites", "jesus", "christ", "moses",
    "david", "abraham", "jacob", "joseph", "pharaoh", "egypt", "jerusalem",
    "judah", "levites", "levite", "tabernacle", "testimony", "covenant", "prophet",
    "priest", "priests", "altar", "sacrifice", "offering", "kingdom", "apostle",
    "disciples", "scripture", "scriptures", "bible", "verse", "psalm", "genesis",
    "witnesses", "congregation", "elders", "sin", "sins", "righteous", "wicked",
    "angel", "angels", "satan", "devil", "heaven", "heavens", "holy", "spirit",
    "worship", "idol", "idols", "temple", "sabbath", "circumcision", "babylon",
}

BAD_CHARS = re.compile(r"[0-9;:\[\]{}()<>\"“”‘’/\\|_=+*#@$%^&~`ʹ·]")


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text).strip()


def plain(text: str) -> str:
    """Lowercase, strip tone marks and punctuation for loose comparison."""
    decomposed = unicodedata.normalize("NFD", text.lower())
    no_marks = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^\w\s]", "", no_marks).strip()


def clean_gloss(gloss: str) -> str | None:
    gloss = nfc(gloss).strip(" .,!?")
    if not gloss or BAD_CHARS.search(gloss):
        return None
    words = gloss.split()
    if len(words) > MAX_ENGLISH_WORDS or len(gloss) > MAX_ENGLISH_CHARS:
        return None
    if any(w.lower().strip(".,!?'") in SCRIPTURE_WORDS for w in words):
        return None
    # A capitalised word after the first is almost always a proper name.
    if any(w[:1].isupper() for w in words[1:]):
        return None
    return gloss


def keep_dangme(word: str) -> bool:
    if not word or BAD_CHARS.search(word):
        return False
    if word.count(",") > 0 or word.endswith("."):
        return False
    words = word.split()
    if len(words) > MAX_DANGME_WORDS or len(word) > MAX_DANGME_CHARS:
        return False
    # Proper names (capitalised, multi-word) are scripture people and places.
    if len(words) > 1 and any(w[:1].isupper() for w in words[1:]):
        return False
    return True


def candidates() -> dict[str, list[str]]:
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    source = data.get("dangme_to_english", {})
    out: dict[str, list[str]] = {}
    for raw_dangme, raw_glosses in source.items():
        dangme = nfc(raw_dangme)
        if not keep_dangme(dangme):
            continue
        glosses = raw_glosses if isinstance(raw_glosses, list) else [raw_glosses]
        clean = []
        for gloss in glosses:
            value = clean_gloss(str(gloss))
            if value and value.lower() not in {c.lower() for c in clean}:
                clean.append(value)
        if clean:
            out[dangme] = clean[:4]
    return out


def similarity(a: str, b: str) -> float:
    a, b = plain(a), plain(b)
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    return difflib.SequenceMatcher(None, a, b).ratio()


def translate_all(model_dir: Path, texts: list[str], batch: int = 64) -> list[str]:
    import ctranslate2
    from transformers import MarianTokenizer

    tokenizer = MarianTokenizer.from_pretrained(str(model_dir))
    translator = ctranslate2.Translator(str(model_dir), device="cpu", compute_type="int8")
    results: list[str] = []
    for start in range(0, len(texts), batch):
        chunk = texts[start : start + batch]
        tokens = [tokenizer.convert_ids_to_tokens(tokenizer.encode(t)) for t in chunk]
        outputs = translator.translate_batch(tokens, beam_size=4, max_decoding_length=48)
        for out in outputs:
            ids = tokenizer.convert_tokens_to_ids(out.hypotheses[0])
            results.append(tokenizer.decode(ids, skip_special_tokens=True).strip())
        done = min(start + batch, len(texts))
        print(f"  {model_dir.name}: {done}/{len(texts)}", end="\r", file=sys.stderr)
    print(file=sys.stderr)
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--no-model", action="store_true", help="skip the V2 model check")
    args = parser.parse_args()

    entries = candidates()
    dangme_words = list(entries)
    print(f"{len(dangme_words)} short, clean entries kept", file=sys.stderr)

    scores = {word: None for word in dangme_words}
    model_note = "not checked"
    if not args.no_model and EN2DAG.exists() and DAG2EN.exists():
        started = time.time()
        back = translate_all(DAG2EN, dangme_words)
        forward = translate_all(EN2DAG, [entries[w][0] for w in dangme_words])
        for word, english_guess, dangme_guess in zip(dangme_words, back, forward):
            to_english = max(similarity(english_guess, g) for g in entries[word])
            to_dangme = similarity(dangme_guess, word)
            scores[word] = round(max(to_english, to_dangme), 3)
        model_note = f"V2 CT2 int8 two-way check, {time.time() - started:.0f}s"

    lexicon = {
        word: {"english": entries[word], "score": scores[word]}
        for word in sorted(dangme_words, key=lambda w: plain(w))
    }
    checked = [s for s in scores.values() if s is not None]
    summary = {
        "source": "data/MODEL_TRAINER.json (dangme_to_english), filtered",
        "check": model_note,
        "entries": len(lexicon),
        "score_at_least_0.6": sum(1 for s in checked if s >= 0.6),
        "built": time.strftime("%Y-%m-%d"),
    }
    OUTPUT.write_text(
        json.dumps({"about": summary, "words": lexicon}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    print(json.dumps(summary, indent=2), file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
