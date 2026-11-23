"""
preprocess.py — Full preprocessing pipeline for Dangme ⇄ English parallel data.

Steps performed:
  1. Load raw JSON dictionary
  2. Expand one-to-many mappings (keep best / all variants)
  3. Unicode normalization (NFC)
  4. Whitespace normalization
  5. Duplicate removal
  6. Empty / too-short / too-long sentence filtering
  7. Length-ratio filtering
  8. Basic language sanity checks
  9. Token distribution analysis
  10. Generate preprocessing report
"""

import json
import os
import re
import unicodedata
from collections import Counter, defaultdict
from typing import Dict, List, Optional, Tuple

import config
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)


# ─────────────────────────────────────────────────────────────────────────────
# Utility helpers
# ─────────────────────────────────────────────────────────────────────────────

def normalize_unicode(text: str) -> str:
    """Apply NFC normalization — critical for Dangme diacritics."""
    return unicodedata.normalize("NFC", text)


def normalize_whitespace(text: str) -> str:
    """Collapse multiple spaces, strip leading/trailing whitespace."""
    return re.sub(r"\s+", " ", text).strip()


def normalize_punctuation(text: str) -> str:
    """Standardize punctuation: curly quotes → straight, em-dash → hyphen, etc."""
    text = text.replace("\u2018", "'").replace("\u2019", "'")   # curly single quotes
    text = text.replace("\u201c", '"').replace("\u201d", '"')   # curly double quotes
    text = text.replace("\u2014", " - ").replace("\u2013", "-") # em/en dash
    text = text.replace("\u00a0", " ")                          # non-breaking space
    text = text.replace("\u200b", "")                           # zero-width space
    return text


def full_normalize(text: str) -> str:
    """Apply all normalization steps."""
    text = normalize_unicode(text)
    text = normalize_punctuation(text)
    text = normalize_whitespace(text)
    return text


def count_tokens(text: str) -> int:
    """Rough whitespace-based token count."""
    return len(text.split())


def length_ratio(src: str, tgt: str) -> float:
    """Return max/min character length ratio between source and target."""
    ls, lt = len(src), len(tgt)
    if lt == 0 or ls == 0:
        return float("inf")
    return max(ls, lt) / min(ls, lt)


def is_valid_pair(
    src: str,
    tgt: str,
    min_tokens: int = config.MIN_TOKENS,
    max_tokens: int = config.MAX_TOKENS,
    max_ratio: float = config.MAX_LENGTH_RATIO,
) -> Tuple[bool, str]:
    """
    Return (is_valid, reason) for a sentence pair.
    """
    src_tok = count_tokens(src)
    tgt_tok = count_tokens(tgt)

    if src_tok < min_tokens:
        return False, "source_too_short"
    if tgt_tok < min_tokens:
        return False, "target_too_short"
    if src_tok > max_tokens:
        return False, "source_too_long"
    if tgt_tok > max_tokens:
        return False, "target_too_long"
    if length_ratio(src, tgt) > max_ratio:
        return False, "length_ratio_exceeded"

    return True, "ok"


# ─────────────────────────────────────────────────────────────────────────────
# Main preprocessor class
# ─────────────────────────────────────────────────────────────────────────────

class DataPreprocessor:
    """
    Loads the raw JSON dictionary, cleans it, and saves parallel sentence pairs.

    The raw JSON has two possible formats:
      • Key = Dangme phrase, Value = list of English translations
      • Key = English phrase, Value = list of Dangme translations

    Both directions are detected and merged.
    """

    def __init__(self) -> None:
        self.stats: Dict[str, int] = defaultdict(int)
        self.filter_reasons: Counter = Counter()

    # ── Loading ───────────────────────────────────────────────────────────────

    def load_raw(self, path: str) -> Dict:
        logger.info(f"Loading raw data from: {path}")
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        logger.info(f"Raw JSON keys (top-level): {list(data.keys())[:5]}…")
        return data

    # ── Expansion ─────────────────────────────────────────────────────────────

    def expand_pairs(self, raw: Dict) -> List[Tuple[str, str]]:
        """
        Expand the dictionary into flat (english, dangme) pairs.

        Handles:
          • dangme_to_english  → swap to (english, dangme)
          • english_to_dangme  → keep as (english, dangme)
          • Direct mapping with list of alternates → take ALL variants
        """
        pairs: List[Tuple[str, str]] = []

        for top_key, mapping in raw.items():
            if not isinstance(mapping, dict):
                logger.warning(f"Unexpected format for top-level key '{top_key}', skipping.")
                continue

            is_dangme_to_en = "dangme_to_english" in top_key.lower() or top_key == "dangme_to_english"

            for src_text, translations in mapping.items():
                if not isinstance(translations, list):
                    translations = [str(translations)]

                for tgt_text in translations:
                    tgt_text = str(tgt_text).strip()
                    src_text_clean = str(src_text).strip()

                    if not src_text_clean or not tgt_text:
                        continue

                    if is_dangme_to_en:
                        # Key = Dangme, value = English
                        pairs.append((tgt_text, src_text_clean))  # (en, dag)
                    else:
                        # Key = English, value = Dangme
                        pairs.append((src_text_clean, tgt_text))  # (en, dag)

        self.stats["raw_pairs"] = len(pairs)
        logger.info(f"Expanded {len(pairs):,} raw sentence pairs")
        return pairs

    # ── Cleaning ──────────────────────────────────────────────────────────────

    def clean_pairs(self, pairs: List[Tuple[str, str]]) -> List[Tuple[str, str]]:
        """Apply all cleaning steps and filter invalid pairs."""
        cleaned: List[Tuple[str, str]] = []
        seen: set = set()

        for en, dag in pairs:
            self.stats["total_input"] += 1

            # Normalize both sides
            en  = full_normalize(en)
            dag = full_normalize(dag)

            # Skip if numeric only (numbers in dict that aren't phrases)
            if en.strip().lstrip("-").isdigit() or dag.strip().lstrip("-").isdigit():
                self.filter_reasons["numeric_only"] += 1
                continue

            # Skip pure punctuation entries
            if not any(c.isalpha() for c in en) or not any(c.isalpha() for c in dag):
                self.filter_reasons["no_alpha"] += 1
                continue

            # Validity check
            valid, reason = is_valid_pair(en, dag)
            if not valid:
                self.filter_reasons[reason] += 1
                continue

            # Deduplication on (en, dag) pair
            key = (en.lower(), dag.lower())
            if key in seen:
                self.filter_reasons["duplicate"] += 1
                continue
            seen.add(key)

            cleaned.append((en, dag))

        self.stats["clean_pairs"] = len(cleaned)
        logger.info(f"After cleaning: {len(cleaned):,} valid pairs")
        return cleaned

    # ── Data augmentation (back-translation placeholder) ─────────────────────

    def augment_pairs(self, pairs: List[Tuple[str, str]]) -> List[Tuple[str, str]]:
        """
        Simple augmentation: add reverse pairs (Dangme→English as training signal).
        This is linguistically valid — we want a bidirectional model.

        For very low-resource settings we ALSO add the reverse direction
        as a separate training example with explicit direction markers.
        """
        augmented = list(pairs)
        # All source pairs are already (English, Dangme).
        # For augmentation, we do NOT swap because we train a directional model.
        # Instead we do minor variations: sentence case normalization.
        extras: List[Tuple[str, str]] = []
        for en, dag in pairs:
            # Sentence-case variant
            en_sc  = en[0].upper() + en[1:] if en else en
            dag_sc = dag[0].upper() + dag[1:] if dag else dag
            if (en_sc.lower(), dag_sc.lower()) != (en.lower(), dag.lower()):
                extras.append((en_sc, dag_sc))

        # Limit augmentation
        import random
        random.seed(config.RANDOM_SEED)
        limit = int(len(pairs) * config.TRAINING_CONFIG.augment_factor)
        random.shuffle(extras)
        augmented += extras[:limit]

        logger.info(f"After augmentation: {len(augmented):,} pairs")
        return augmented

    # ── Splitting ─────────────────────────────────────────────────────────────

    def split_data(
        self,
        pairs: List[Tuple[str, str]],
    ) -> Tuple[List, List, List]:
        """
        Split into train / val / test with stratification by sentence length bucket.
        Curriculum learning order: sort train split by source length.
        """
        import random
        random.seed(config.RANDOM_SEED)

        shuffled = list(pairs)
        random.shuffle(shuffled)

        n        = len(shuffled)
        n_test   = max(1, int(n * config.TEST_RATIO))
        n_val    = max(1, int(n * config.VAL_RATIO))
        n_train  = n - n_val - n_test

        train = shuffled[:n_train]
        val   = shuffled[n_train:n_train + n_val]
        test  = shuffled[n_train + n_val:]

        # Curriculum: sort train by source token length (easy → hard)
        if config.TRAINING_CONFIG.use_curriculum:
            train = sorted(train, key=lambda p: count_tokens(p[0]))
            logger.info("Curriculum learning: training data sorted by source length")

        logger.info(f"Split → Train: {len(train):,} | Val: {len(val):,} | Test: {len(test):,}")
        self.stats["train"] = len(train)
        self.stats["val"]   = len(val)
        self.stats["test"]  = len(test)

        return train, val, test

    # ── Analysis ──────────────────────────────────────────────────────────────

    def analyze_corpus(self, pairs: List[Tuple[str, str]], label: str = "corpus") -> Dict:
        """Compute token / length statistics."""
        en_lens  = [count_tokens(en) for en, _ in pairs]
        dag_lens = [count_tokens(dag) for _, dag in pairs]

        def stats(lst: list) -> Dict:
            if not lst:
                return {}
            return {
                "count": len(lst),
                "min":   min(lst),
                "max":   max(lst),
                "mean":  round(sum(lst) / len(lst), 2),
            }

        # Vocabulary sizes
        en_vocab  = set(w for en, _ in pairs for w in en.lower().split())
        dag_vocab = set(w for _, dag in pairs for w in dag.lower().split())

        analysis = {
            "label":       label,
            "total_pairs": len(pairs),
            "english":     stats(en_lens),
            "dangme":      stats(dag_lens),
            "en_vocab_size":  len(en_vocab),
            "dag_vocab_size": len(dag_vocab),
        }

        logger.info(
            f"[{label}] Pairs={len(pairs):,} | "
            f"EN vocab={len(en_vocab):,} | DAG vocab={len(dag_vocab):,} | "
            f"EN len mean={analysis['english'].get('mean')} | "
            f"DAG len mean={analysis['dangme'].get('mean')}"
        )
        return analysis

    # ── Report ────────────────────────────────────────────────────────────────

    def write_report(self, analysis: Dict, filter_reasons: Counter, stats: Dict) -> None:
        os.makedirs(config.REPORTS_DIR, exist_ok=True)
        report_path = os.path.join(config.REPORTS_DIR, "preprocessing_report.txt")

        with open(report_path, "w", encoding="utf-8") as f:
            f.write("DANGME NMT — PREPROCESSING REPORT\n")
            f.write("=" * 50 + "\n\n")

            f.write("PIPELINE STATISTICS\n")
            f.write("-" * 30 + "\n")
            for k, v in stats.items():
                f.write(f"  {k:<25} {v:>10,}\n")

            f.write("\nFILTER BREAKDOWN\n")
            f.write("-" * 30 + "\n")
            for reason, count in filter_reasons.most_common():
                f.write(f"  {reason:<30} {count:>8,}\n")

            f.write("\nCORPUS ANALYSIS\n")
            f.write("-" * 30 + "\n")
            for k, v in analysis.items():
                f.write(f"  {k}: {v}\n")

        logger.info(f"Preprocessing report saved → {report_path}")

    # ── Save ──────────────────────────────────────────────────────────────────

    def save_pairs(self, train, val, test, path: str) -> None:
        payload = {
            "train": [{"en": en, "dag": dag} for en, dag in train],
            "val":   [{"en": en, "dag": dag} for en, dag in val],
            "test":  [{"en": en, "dag": dag} for en, dag in test],
        }
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        logger.info(f"Cleaned data saved → {path}")

    # ── Main pipeline ─────────────────────────────────────────────────────────

    def run(self) -> Tuple[List, List, List]:
        """Execute full preprocessing pipeline. Returns (train, val, test)."""

        # 1. Load
        raw = self.load_raw(config.RAW_DATA_FILE)

        # 2. Expand
        pairs = self.expand_pairs(raw)

        # 3. Clean
        pairs = self.clean_pairs(pairs)

        # 4. Analyze pre-augmentation
        analysis = self.analyze_corpus(pairs, label="clean_corpus")

        # 5. Augment
        if config.TRAINING_CONFIG.use_augmentation:
            pairs = self.augment_pairs(pairs)

        # 6. Split
        train, val, test = self.split_data(pairs)

        # 7. Save
        self.save_pairs(train, val, test, config.CLEAN_DATA_FILE)

        # 8. Report
        self.write_report(analysis, self.filter_reasons, dict(self.stats))

        logger.info("Preprocessing complete ✔")
        return train, val, test


# ─────────────────────────────────────────────────────────────────────────────
# CLI entry point
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    preprocessor = DataPreprocessor()
    train, val, test = preprocessor.run()
    print(f"\nReady: {len(train):,} train | {len(val):,} val | {len(test):,} test pairs")
