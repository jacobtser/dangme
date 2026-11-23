#!/usr/bin/env python3
"""
build_proper_noun_index.py
==========================

Build the compact noun indexes used at translation time by
``proper_noun_guard.py``.

The translator must not translate names such as **Ghana**, **Accra**,
**Kwame Nkrumah**, etc.  At the same time, ordinary nouns that *do* have a
Dangme equivalent (for example "water", "book", "house") must still be
translated.

This script separates the two groups:

* ``proper_nouns.json``
    Terms that must survive translation unchanged.  It combines the curated
    50k proper-noun list with Ghana-specific supplements, proper nouns found
    in the English/Dangme pair corpus, and a hand-written list of common
    countries, places, languages, organisations, titles, months and days.

* ``translatable_lexicon.json``
    English words that have at least one English -> Dangme pair in the
    corpus where the Dangme side is different.  These are the "nouns that
    can be translated".

Usage
-----
    python build_proper_noun_index.py
    python build_proper_noun_index.py --corpus MAIN_CORPORA_REFINED.jsonl
    python build_proper_noun_index.py --no-corpus

The generated files are intentionally plain JSON so they can be reviewed,
edited and committed.  Re-run the script whenever the corpus changes.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Set, Tuple

BASE_DIR = Path(__file__).resolve().parent

DEFAULT_CORPUS = BASE_DIR / "MAIN_CORPORA_REFINED.jsonl"
DEFAULT_PROPER_50K = BASE_DIR / "old training files" / "data" / "proper_noun_subset_50k.json"
DEFAULT_GHANA_SUPPLEMENT = (
    BASE_DIR / "old training files" / "data" / "proper_noun_subset_50k_ghana_supplement.json"
)
OUTPUT_PROPER = BASE_DIR / "proper_nouns.json"
OUTPUT_LEXICON = BASE_DIR / "translatable_lexicon.json"

# ---------------------------------------------------------------------------
# Hand-written terms.  These cover the gaps that matter most in day-to-day
# Dangme translation and are safe to ship even when the corpus is missing.
# ---------------------------------------------------------------------------

MANUAL_PROTECTED: Dict[str, str] = {
    # Countries / regions / cities
    "Ghana": "Countries",
    "Accra": "Countries",
    "Greater Accra": "Countries",
    "Ashanti": "Countries",
    "Ashanti Region": "Countries",
    "Central Region": "Countries",
    "Eastern Region": "Countries",
    "Northern Region": "Countries",
    "Upper East": "Countries",
    "Upper West": "Countries",
    "Volta Region": "Countries",
    "Western Region": "Countries",
    "Kumasi": "Countries",
    "Tema": "Countries",
    "Takoradi": "Countries",
    "Tamale": "Countries",
    "Cape Coast": "Countries",
    "Koforidua": "Countries",
    "Ho": "Countries",
    "Sunyani": "Countries",
    "Bolgatanga": "Countries",
    "Wa": "Countries",
    "Techiman": "Countries",
    "Obuasi": "Countries",
    "Tarkwa": "Countries",
    "Winneba": "Countries",
    "Nkawkaw": "Countries",
    "Keta": "Countries",
    "Ada": "Countries",
    "Prampram": "Countries",
    "Teshie": "Countries",
    "Nungua": "Countries",
    "Madina": "Countries",
    "Kasoa": "Countries",
    "Dodowa": "Countries",
    "Aburi": "Countries",
    "Somanya": "Countries",
    "Kpong": "Countries",
    "Akosombo": "Countries",
    "Aflao": "Countries",
    "Denu": "Countries",
    "Sogakope": "Countries",
    "Battor": "Countries",
    "Kpando": "Countries",
    "Hohoe": "Countries",
    "Jasikan": "Countries",
    "Nkwanta": "Countries",
    "Yendi": "Countries",
    "Salaga": "Countries",
    "Bawku": "Countries",
    "Navrongo": "Countries",
    "Bolgatanga": "Countries",
    "Damongo": "Countries",
    "Nalerigu": "Countries",
    "Walewale": "Countries",
    "Sefwi Wiawso": "Countries",
    "Bibiani": "Countries",
    "Berekum": "Countries",
    "Dormaa Ahenkro": "Countries",
    "Goaso": "Countries",
    "Kintampo": "Countries",
    "Atebubu": "Countries",
    "Mampong": "Countries",
    "Konongo": "Countries",
    "Agona": "Countries",
    "Swedru": "Countries",
    "Apam": "Countries",
    "Saltpond": "Countries",
    "Elmina": "Countries",
    "Axim": "Countries",
    "Half Assini": "Countries",
    "Sekondi": "Countries",
    "Tarkwa": "Countries",
    "Prestea": "Countries",
    "Bogoso": "Countries",
    "Asankragua": "Countries",
    "Enchi": "Countries",
    "Dunkwa": "Countries",
    "Asamankese": "Countries",
    "Suhum": "Countries",
    "Nsawam": "Countries",
    "Kibi": "Countries",
    "Begoro": "Countries",
    "Donkorkrom": "Countries",
    "Afram Plains": "Countries",
    # World countries / major cities
    "Africa": "Countries",
    "Europe": "Countries",
    "Asia": "Countries",
    "America": "Countries",
    "North America": "Countries",
    "South America": "Countries",
    "Australia": "Countries",
    "Antarctica": "Countries",
    "United States": "Countries",
    "United States of America": "Countries",
    "USA": "Countries",
    "U.S.A.": "Countries",
    "United Kingdom": "Countries",
    "UK": "Countries",
    "U.K.": "Countries",
    "Canada": "Countries",
    "China": "Countries",
    "India": "Countries",
    "Japan": "Countries",
    "Germany": "Countries",
    "France": "Countries",
    "Italy": "Countries",
    "Spain": "Countries",
    "Portugal": "Countries",
    "Netherlands": "Countries",
    "Belgium": "Countries",
    "Switzerland": "Countries",
    "Sweden": "Countries",
    "Norway": "Countries",
    "Denmark": "Countries",
    "Finland": "Countries",
    "Ireland": "Countries",
    "Scotland": "Countries",
    "England": "Countries",
    "Wales": "Countries",
    "Russia": "Countries",
    "Ukraine": "Countries",
    "Turkey": "Countries",
    "Egypt": "Countries",
    "Libya": "Countries",
    "Algeria": "Countries",
    "Morocco": "Countries",
    "Tunisia": "Countries",
    "Sudan": "Countries",
    "South Sudan": "Countries",
    "Ethiopia": "Countries",
    "Kenya": "Countries",
    "Uganda": "Countries",
    "Tanzania": "Countries",
    "Rwanda": "Countries",
    "Burundi": "Countries",
    "Somalia": "Countries",
    "Djibouti": "Countries",
    "Eritrea": "Countries",
    "Chad": "Countries",
    "Niger": "Countries",
    "Mali": "Countries",
    "Burkina Faso": "Countries",
    "Senegal": "Countries",
    "Gambia": "Countries",
    "Guinea": "Countries",
    "Guinea-Bissau": "Countries",
    "Sierra Leone": "Countries",
    "Liberia": "Countries",
    "Cote d'Ivoire": "Countries",
    "Côte d'Ivoire": "Countries",
    "Ivory Coast": "Countries",
    "Togo": "Countries",
    "Benin": "Countries",
    "Nigeria": "Countries",
    "Cameroon": "Countries",
    "Gabon": "Countries",
    "Congo": "Countries",
    "Democratic Republic of the Congo": "Countries",
    "Angola": "Countries",
    "Zambia": "Countries",
    "Zimbabwe": "Countries",
    "Malawi": "Countries",
    "Mozambique": "Countries",
    "South Africa": "Countries",
    "Namibia": "Countries",
    "Botswana": "Countries",
    "Lesotho": "Countries",
    "Eswatini": "Countries",
    "Madagascar": "Countries",
    "Mauritius": "Countries",
    "Seychelles": "Countries",
    "Cape Verde": "Countries",
    "Sao Tome": "Countries",
    "Equatorial Guinea": "Countries",
    "Central African Republic": "Countries",
    "Saudi Arabia": "Countries",
    "United Arab Emirates": "Countries",
    "UAE": "Countries",
    "Qatar": "Countries",
    "Kuwait": "Countries",
    "Iraq": "Countries",
    "Iran": "Countries",
    "Israel": "Countries",
    "Palestine": "Countries",
    "Jordan": "Countries",
    "Lebanon": "Countries",
    "Syria": "Countries",
    "Afghanistan": "Countries",
    "Pakistan": "Countries",
    "Bangladesh": "Countries",
    "Sri Lanka": "Countries",
    "Nepal": "Countries",
    "Bhutan": "Countries",
    "Myanmar": "Countries",
    "Thailand": "Countries",
    "Vietnam": "Countries",
    "Cambodia": "Countries",
    "Laos": "Countries",
    "Malaysia": "Countries",
    "Singapore": "Countries",
    "Indonesia": "Countries",
    "Philippines": "Countries",
    "South Korea": "Countries",
    "North Korea": "Countries",
    "Korea": "Countries",
    "Mongolia": "Countries",
    "New Zealand": "Countries",
    "Brazil": "Countries",
    "Argentina": "Countries",
    "Chile": "Countries",
    "Peru": "Countries",
    "Colombia": "Countries",
    "Venezuela": "Countries",
    "Ecuador": "Countries",
    "Bolivia": "Countries",
    "Paraguay": "Countries",
    "Uruguay": "Countries",
    "Cuba": "Countries",
    "Jamaica": "Countries",
    "Haiti": "Countries",
    "Mexico": "Countries",
    "Panama": "Countries",
    "Costa Rica": "Countries",
    "Honduras": "Countries",
    "Guatemala": "Countries",
    "Belize": "Countries",
    "El Salvador": "Countries",
    "Nicaragua": "Countries",
    "Dominican Republic": "Countries",
    "Puerto Rico": "Countries",
    "London": "Countries",
    "Paris": "Countries",
    "New York": "Countries",
    "Washington": "Countries",
    "Washington DC": "Countries",
    "Los Angeles": "Countries",
    "Chicago": "Countries",
    "Toronto": "Countries",
    "Berlin": "Countries",
    "Madrid": "Countries",
    "Rome": "Countries",
    "Amsterdam": "Countries",
    "Brussels": "Countries",
    "Geneva": "Countries",
    "Vienna": "Countries",
    "Moscow": "Countries",
    "Beijing": "Countries",
    "Shanghai": "Countries",
    "Tokyo": "Countries",
    "Dubai": "Countries",
    "Abu Dhabi": "Countries",
    "Cairo": "Countries",
    "Nairobi": "Countries",
    "Addis Ababa": "Countries",
    "Lagos": "Countries",
    "Abuja": "Countries",
    "Johannesburg": "Countries",
    "Cape Town": "Countries",
    "Lome": "Countries",
    "Lomé": "Countries",
    "Cotonou": "Countries",
    "Ouagadougou": "Countries",
    "Bamako": "Countries",
    "Dakar": "Countries",
    "Conakry": "Countries",
    "Monrovia": "Countries",
    "Freetown": "Countries",
    "Abidjan": "Countries",
    "Yamoussoukro": "Countries",
    # Languages / peoples
    "Dangme": "Languages",
    "Dangbe": "Languages",
    "Ga": "Languages",
    "Ga-Dangme": "Languages",
    "Akan": "Languages",
    "Twi": "Languages",
    "Fante": "Languages",
    "Ewe": "Languages",
    "English": "Languages",
    "French": "Languages",
    "Portuguese": "Languages",
    "Spanish": "Languages",
    "German": "Languages",
    "Arabic": "Languages",
    "Hausa": "Languages",
    "Yoruba": "Languages",
    "Igbo": "Languages",
    "Swahili": "Languages",
    "Krio": "Languages",
    "Pidgin": "Languages",
    "Latin": "Languages",
    "Hebrew": "Languages",
    "Greek": "Languages",
    "Chinese": "Languages",
    "Mandarin": "Languages",
    "Hindi": "Languages",
    "Japanese": "Languages",
    "Korean": "Languages",
    "Russian": "Languages",
    "Afrikaans": "Languages",
    "Zulu": "Languages",
    "Ashanti": "Languages",
    "Krobo": "Languages",
    "Krobo Odumase": "Countries",
    "Odumase": "Countries",
    # Organisations / institutions / brands
    "United Nations": "Organisations",
    "UN": "Organisations",
    "UNESCO": "Organisations",
    "UNICEF": "Organisations",
    "WHO": "Organisations",
    "World Health Organization": "Organisations",
    "World Bank": "Organisations",
    "IMF": "Organisations",
    "African Union": "Organisations",
    "AU": "Organisations",
    "ECOWAS": "Organisations",
    "Ghana Education Service": "Organisations",
    "GES": "Organisations",
    "University of Ghana": "Organisations",
    "KNUST": "Organisations",
    "Kwame Nkrumah University of Science and Technology": "Organisations",
    "University of Cape Coast": "Organisations",
    "UCC": "Organisations",
    "Ghana Broadcasting Corporation": "Organisations",
    "GBC": "Organisations",
    "Ghana Health Service": "Organisations",
    "GHS": "Organisations",
    "Ghana Police Service": "Organisations",
    "Ghana Armed Forces": "Organisations",
    "Electoral Commission": "Organisations",
    "Parliament of Ghana": "Organisations",
    "Supreme Court": "Organisations",
    "Google": "Organisations",
    "Microsoft": "Organisations",
    "Apple": "Organisations",
    "Facebook": "Organisations",
    "WhatsApp": "Organisations",
    "Instagram": "Organisations",
    "Twitter": "Organisations",
    "TikTok": "Organisations",
    "YouTube": "Organisations",
    "LinkedIn": "Organisations",
    "MTN": "Organisations",
    "Vodafone": "Organisations",
    "AirtelTigo": "Organisations",
    "Glo": "Organisations",
    "Telecel": "Organisations",
    "ECG": "Organisations",
    "GWCL": "Organisations",
    "SIC": "Organisations",
    "SSNIT": "Organisations",
    "GRA": "Organisations",
    "NHIS": "Organisations",
    "DVLA": "Organisations",
    "Ghana Water Company": "Organisations",
    "Electricity Company of Ghana": "Organisations",
    # Religion / scripture
    "God": "Religion",
    "Jesus": "Religion",
    "Christ": "Religion",
    "Jesus Christ": "Religion",
    "Holy Spirit": "Religion",
    "Allah": "Religion",
    "Jehovah": "Religion",
    "Bible": "Religion",
    "Quran": "Religion",
    "Koran": "Religion",
    "Torah": "Religion",
    "Christmas": "Religion",
    "Easter": "Religion",
    "Ramadan": "Religion",
    "Eid": "Religion",
    # Months and days
    "January": "Calendar",
    "February": "Calendar",
    "March": "Calendar",
    "April": "Calendar",
    "May": "Calendar",
    "June": "Calendar",
    "July": "Calendar",
    "August": "Calendar",
    "September": "Calendar",
    "October": "Calendar",
    "November": "Calendar",
    "December": "Calendar",
    "Monday": "Calendar",
    "Tuesday": "Calendar",
    "Wednesday": "Calendar",
    "Thursday": "Calendar",
    "Friday": "Calendar",
    "Saturday": "Calendar",
    "Sunday": "Calendar",
    # Titles / honorifics
    "Mr": "Titles",
    "Mr.": "Titles",
    "Mrs": "Titles",
    "Mrs.": "Titles",
    "Miss": "Titles",
    "Ms": "Titles",
    "Ms.": "Titles",
    "Dr": "Titles",
    "Dr.": "Titles",
    "Prof": "Titles",
    "Prof.": "Titles",
    "Professor": "Titles",
    "Rev": "Titles",
    "Rev.": "Titles",
    "Reverend": "Titles",
    "Pastor": "Titles",
    "Father": "Titles",
    "Imam": "Titles",
    "Sheikh": "Titles",
    "Chief": "Titles",
    "Nana": "Titles",
    "Hon": "Titles",
    "Hon.": "Titles",
    "Honourable": "Titles",
    "Honorable": "Titles",
    "President": "Titles",
    "Minister": "Titles",
    "MP": "Titles",
    "CEO": "Titles",
    "Sir": "Titles",
    "Madam": "Titles",
    "Mallam": "Titles",
    "Alhaji": "Titles",
    "Hajia": "Titles",
    "Ohemaa": "Titles",
    "Ohene": "Titles",
}

# Words that are always translated, even if a name list happens to contain
# the same spelling.  Matching for these is case-sensitive.
ALWAYS_TRANSLATE = {
    "a", "an", "the", "i", "me", "my", "mine", "you", "your", "yours",
    "he", "him", "his", "she", "her", "hers", "it", "its", "we", "us",
    "our", "ours", "they", "them", "their", "theirs", "this", "that",
    "these", "those", "who", "whom", "whose", "which", "what", "when",
    "where", "why", "how", "and", "or", "but", "if", "because", "so",
    "as", "than", "then", "there", "here", "not", "no", "yes", "is",
    "are", "was", "were", "be", "been", "being", "am", "do", "does",
    "did", "have", "has", "had", "will", "would", "can", "could",
    "shall", "should", "may", "might", "must", "of", "in", "on", "at",
    "to", "for", "from", "with", "by", "about", "into", "over", "after",
    "before", "between", "under", "above", "up", "down", "out", "off",
    "all", "some", "any", "many", "much", "more", "most", "very",
    "just", "also", "only", "own", "same", "other", "such", "both",
    "each", "few", "several", "every", "one", "two", "three", "four",
    "five", "six", "seven", "eight", "nine", "ten",
}

CONNECTORS = {
    "of", "the", "and", "de", "da", "la", "le", "van", "von", "bin",
    "al", "el", "du", "des", "del", "di", "y", "e",
}

# A small English common-word list used only to decide whether a capitalised
# word at the start of a sentence is a name or an ordinary noun.  The corpus
# lexicon is the main source; this is a safety net.
COMMON_ENGLISH = ALWAYS_TRANSLATE | {
    "water", "fire", "air", "earth", "land", "soil", "rain", "sun", "moon",
    "star", "sky", "sea", "river", "lake", "tree", "plant", "flower",
    "animal", "bird", "fish", "dog", "cat", "goat", "sheep", "cow",
    "man", "woman", "child", "children", "boy", "girl", "people", "person",
    "father", "mother", "brother", "sister", "family", "friend", "house",
    "home", "room", "door", "window", "school", "teacher", "student",
    "book", "pen", "paper", "food", "rice", "bread", "meat", "fish",
    "market", "money", "work", "job", "road", "car", "bus", "bicycle",
    "hospital", "doctor", "nurse", "medicine", "health", "life", "death",
    "day", "night", "morning", "evening", "time", "year", "month", "week",
    "hour", "minute", "today", "tomorrow", "yesterday", "love", "hope",
    "peace", "joy", "sorrow", "anger", "fear", "truth", "lie", "word",
    "language", "story", "song", "music", "dance", "game", "play",
    "king", "queen", "chief", "elder", "leader", "government", "law",
    "court", "police", "army", "war", "peace", "country", "city", "town",
    "village", "place", "world", "god", "church", "mosque", "prayer",
}

_WORD_RE = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*", re.UNICODE)
_SPACE_RE = re.compile(r"\s+")
_SAFE_TERM_RE = re.compile(r"^[^\W\d_][\w'’.\-&()/ ]*$", re.UNICODE)


def _clean_term(term: str) -> str:
    term = (term or "").replace("\u2019", "'").replace("\u2018", "'")
    term = _SPACE_RE.sub(" ", term).strip(" \t\r\n,;:!?\"“”")
    # Drop a single trailing period so "Dr." and "Dr" are the same entry.
    if term.endswith(".") and len(term) > 2 and not term.endswith(".."):
        term = term[:-1]
    return term


def _key(term: str) -> str:
    """Normalise a term for matching (case, periods and spacing)."""
    term = _clean_term(term).lower().replace(".", "")
    term = term.replace("-", " ").replace("–", " ").replace("—", " ")
    return _SPACE_RE.sub(" ", term).strip()


def _is_valid_term(term: str) -> bool:
    if not term or len(term) < 2:
        return False
    if not any(ch.isalpha() for ch in term):
        return False
    if sum(ch.isdigit() for ch in term) > 0:
        return False
    if "=" in term or "@" in term or "http" in term.lower():
        return False
    if not _SAFE_TERM_RE.match(term):
        return False
    words = term.split()
    if len(words) > 7:
        return False
    return True


def _add_protected(target: Dict[str, str], term: str, category: str) -> None:
    term = _clean_term(term)
    if not _is_valid_term(term):
        return
    key = term.lower()
    if key not in target:
        target[key] = f"{term}\t{category}"


def _iter_proper_noun_file(path: Path) -> Iterable[Tuple[str, str]]:
    if not path.exists():
        return
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001 - build script should keep going
        print(f"  ! could not read {path}: {exc}", file=sys.stderr)
        return
    if isinstance(data, dict):
        data = data.get("terms") or data.get("protected") or data.get("data") or []
    if not isinstance(data, list):
        return
    for item in data:
        if isinstance(item, str):
            yield item, "Proper Nouns"
        elif isinstance(item, dict):
            term = item.get("en") or item.get("term") or item.get("name")
            category = item.get("category") or "Proper Nouns"
            if term:
                yield str(term), str(category)


def _add_first_names(path: Path, protected: Dict[str, str]) -> int:
    """Add standalone first names extracted from full-name entries.

    The 50k list contains "Grace White", "Kofi Mensah", ... but not always
    "Grace" or "Kofi" on their own.  Without this, a sentence beginning
    "Grace is my friend" would treat Grace as an ordinary English word.
    """
    added = 0
    for term, category in _iter_proper_noun_file(path):
        if "name" not in (category or "").lower():
            continue
        words = _clean_term(term).split()
        if len(words) < 2:
            continue
        before = len(protected)
        _add_protected(protected, words[0], "First Names")
        if len(protected) > before:
            added += 1
    return added


def _english_tokens(text: str) -> List[str]:
    return _WORD_RE.findall(text or "")


def build_from_corpus(
    corpus_path: Path,
    protected: Dict[str, str],
    translatable: Set[str],
    max_rows: Optional[int] = None,
) -> Counter:
    stats: Counter = Counter()
    if not corpus_path.exists():
        print(f"  ! corpus not found: {corpus_path}", file=sys.stderr)
        return stats

    print(f"  reading {corpus_path.name} ...")
    with corpus_path.open("r", encoding="utf-8", errors="replace") as fh:
        for line_no, line in enumerate(fh, 1):
            if line_no == 1 and line.lstrip().startswith("#"):
                continue
            if max_rows is not None and stats["rows"] >= max_rows:
                break
            line = line.strip()
            if not line:
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError:
                stats["bad_json"] += 1
                continue

            eng = str(row.get("eng") or row.get("en") or row.get("english") or "").strip()
            dag = str(row.get("ada") or row.get("dag") or row.get("dangme") or "").strip()
            if not eng or not dag:
                continue
            stats["rows"] += 1

            eng_norm = _key(eng)
            dag_norm = _key(dag)

            # ---- untranslatable proper nouns (English == Dangme) ----------
            if eng_norm and eng_norm == dag_norm:
                has_upper = any(ch.isupper() for ch in eng)
                if has_upper and _is_valid_term(eng):
                    _add_protected(protected, eng, "Corpus Proper Nouns")
                    stats["proper_from_corpus"] += 1
                continue

            # ---- translatable English words -------------------------------
            toks = _english_tokens(eng)
            if not toks:
                continue
            for idx, tok in enumerate(toks):
                low = tok.lower()
                if len(low) < 2 or low.isdigit():
                    continue
                # Skip name-like tokens in the middle of a phrase; those are
                # not evidence that the English *word* is translatable.
                is_capitalised = tok[:1].isupper()
                next_cap = idx + 1 < len(toks) and toks[idx + 1][:1].isupper()
                prev_cap = idx > 0 and toks[idx - 1][:1].isupper()
                if is_capitalised and (next_cap or prev_cap) and low not in COMMON_ENGLISH:
                    continue
                if is_capitalised and idx > 0 and low not in COMMON_ENGLISH and low not in ALWAYS_TRANSLATE:
                    continue
                translatable.add(low)
            stats["translatable_rows"] += 1

    return stats


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus", type=Path, default=DEFAULT_CORPUS,
                        help="English/Dangme JSONL pair corpus")
    parser.add_argument("--proper-50k", type=Path, default=DEFAULT_PROPER_50K)
    parser.add_argument("--ghana-supplement", type=Path, default=DEFAULT_GHANA_SUPPLEMENT)
    parser.add_argument("--output-proper", type=Path, default=OUTPUT_PROPER)
    parser.add_argument("--output-lexicon", type=Path, default=OUTPUT_LEXICON)
    parser.add_argument("--no-corpus", action="store_true",
                        help="Only use the curated proper-noun lists")
    parser.add_argument("--max-rows", type=int, default=None,
                        help="Limit corpus rows (useful for testing)")
    args = parser.parse_args()

    protected: Dict[str, str] = {}
    translatable: Set[str] = set(ALWAYS_TRANSLATE) | COMMON_ENGLISH

    print("Building proper-noun index")
    for term, category in MANUAL_PROTECTED.items():
        _add_protected(protected, term, category)
    print(f"  manual terms          : {len(protected):>7,}")

    before = len(protected)
    for term, category in _iter_proper_noun_file(args.proper_50k):
        _add_protected(protected, term, category)
    print(f"  50k proper-noun list  : {len(protected) - before:>7,}")

    before = len(protected)
    for term, category in _iter_proper_noun_file(args.ghana_supplement):
        _add_protected(protected, term, category)
    print(f"  Ghana supplement      : {len(protected) - before:>7,}")

    first_names = _add_first_names(args.proper_50k, protected)
    first_names += _add_first_names(args.ghana_supplement, protected)
    print(f"  standalone first names: {first_names:>7,}")

    stats: Counter = Counter()
    if not args.no_corpus:
        before = len(protected)
        stats = build_from_corpus(args.corpus, protected, translatable, args.max_rows)
        print(f"  corpus proper nouns   : {len(protected) - before:>7,}")
        print(f"  corpus rows read      : {stats['rows']:>7,}")
        print(f"  translatable words    : {len(translatable):>7,}")

    # A term is ambiguous when its lowercase form is also a normal English
    # word (Mark/mark, May/may, Rose/rose, Sweet/sweet...).  Those are matched
    # case-sensitively so ordinary lowercase usage still gets translated.
    ambiguous = sorted(
        display.split("\t", 1)[0]
        for display in protected.values()
        if len(display.split("\t", 1)[0].split()) == 1
        and display.split("\t", 1)[0].lower() in translatable
        and display.split("\t", 1)[0].lower() not in {"ghana", "accra"}
    )

    proper_payload = {
        "version": 1,
        "description": (
            "Terms that must not be translated. Generated by "
            "build_proper_noun_index.py; edit MANUAL_PROTECTED in that script "
            "to add new terms."
        ),
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "corpus": str(args.corpus.name) if not args.no_corpus else None,
        "counts": {
            "protected": len(protected),
            "ambiguous_case_sensitive": len(ambiguous),
            "translatable": len(translatable),
        },
        # value format: "<display spelling>\t<category>"
        "protected": dict(sorted(protected.items())),
        "ambiguous_case_sensitive": ambiguous,
        # Words that are always translated even when capitalised (except in
        # an explicit multi-word protected phrase).  Keeps sentence-initial
        # common words working.
        "always_translate": sorted(ALWAYS_TRANSLATE),
    }

    lexicon_payload = {
        "version": 1,
        "description": (
            "English words with at least one English->Dangme pair in the "
            "corpus where the Dangme side differs. Used to distinguish "
            "translatable nouns from untranslatable proper nouns."
        ),
        "generated_at": proper_payload["generated_at"],
        "count": len(translatable),
        "words": sorted(translatable),
    }

    args.output_proper.parent.mkdir(parents=True, exist_ok=True)
    args.output_proper.write_text(
        json.dumps(proper_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    args.output_lexicon.write_text(
        json.dumps(lexicon_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    print("\nWrote:")
    print(f"  {args.output_proper}  ({args.output_proper.stat().st_size / 1024:,.0f} KB, "
          f"{len(protected):,} protected terms)")
    print(f"  {args.output_lexicon}  ({args.output_lexicon.stat().st_size / 1024:,.0f} KB, "
          f"{len(translatable):,} translatable words)")
    print(f"  ambiguous case-sensitive terms: {len(ambiguous):,}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
