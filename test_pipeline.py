"""
tests/test_pipeline.py — Unit and integration tests for the Dangme NMT pipeline.

Run with:
    python -m pytest tests/ -v
    python tests/test_pipeline.py   (standalone)
"""

import json
import os
import sys
import tempfile
import unittest

# Add parent directory to path so we can import project modules
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import config
from preprocess import (
    DataPreprocessor,
    full_normalize,
    is_valid_pair,
    length_ratio,
    normalize_unicode,
    normalize_whitespace,
)
from metrics import compute_bleu, compute_chrf


class TestNormalization(unittest.TestCase):
    """Tests for text normalization functions."""

    def test_unicode_nfc(self):
        # Dangme uses combining diacritics — NFC should normalize them
        text = "e\u0301"   # e + combining acute accent
        result = normalize_unicode(text)
        self.assertIsInstance(result, str)

    def test_whitespace_collapse(self):
        self.assertEqual(normalize_whitespace("  hello   world  "), "hello world")

    def test_curly_quotes(self):
        from preprocess import normalize_punctuation
        self.assertIn('"', normalize_punctuation('\u201chello\u201d'))

    def test_full_normalize_idempotent(self):
        text = "  Hello,   World!  "
        once  = full_normalize(text)
        twice = full_normalize(once)
        self.assertEqual(once, twice)


class TestValidation(unittest.TestCase):
    """Tests for sentence pair validation."""

    def test_valid_pair(self):
        valid, reason = is_valid_pair("Hello world", "Yεblɔ mi")
        self.assertTrue(valid)
        self.assertEqual(reason, "ok")

    def test_too_short(self):
        valid, reason = is_valid_pair("", "Yεblɔ mi")
        self.assertFalse(valid)
        self.assertIn("short", reason)

    def test_too_long_source(self):
        long_src = " ".join(["word"] * 200)
        valid, reason = is_valid_pair(long_src, "short")
        self.assertFalse(valid)

    def test_length_ratio_filter(self):
        valid, reason = is_valid_pair("Hi", "A very very long sentence indeed indeed indeed indeed indeed", max_ratio=2.0)
        self.assertFalse(valid)
        self.assertIn("ratio", reason)

    def test_length_ratio_calculation(self):
        r = length_ratio("Hello", "Hi")
        self.assertGreaterEqual(r, 1.0)


class TestPreprocessor(unittest.TestCase):
    """Tests for the DataPreprocessor class."""

    def setUp(self):
        self.proc = DataPreprocessor()

    def test_expand_pairs_dangme_to_english(self):
        raw = {
            "dangme_to_english": {
                "e yaa": ["He is going", "She is going"],
                "i yaa": ["I am going"],
            }
        }
        pairs = self.proc.expand_pairs(raw)
        self.assertGreater(len(pairs), 0)
        # Should produce (english, dangme) pairs
        en_texts = [en for en, dag in pairs]
        self.assertIn("He is going", en_texts)

    def test_clean_removes_duplicates(self):
        pairs = [
            ("Hello", "Yε"),
            ("Hello", "Yε"),   # duplicate
            ("Good morning", "Mɔtu"),
        ]
        cleaned = self.proc.clean_pairs(pairs)
        self.assertEqual(len(cleaned), 2)

    def test_clean_removes_numeric_only(self):
        pairs = [("1", "kakē"), ("Hello", "Yε")]
        cleaned = self.proc.clean_pairs(pairs)
        self.assertEqual(len(cleaned), 1)

    def test_clean_removes_empty(self):
        pairs = [("", "Yε"), ("Hello", ""), ("Hello", "Yε")]
        cleaned = self.proc.clean_pairs(pairs)
        self.assertEqual(len(cleaned), 1)

    def test_split_ratios(self):
        pairs = [{"en": f"sentence {i}", "dag": f"dagme {i}"} for i in range(100)]
        flat  = [(p["en"], p["dag"]) for p in pairs]
        train, val, test = self.proc.split_data(flat)
        total = len(train) + len(val) + len(test)
        self.assertEqual(total, 100)
        self.assertGreater(len(train), len(val))
        self.assertGreater(len(val), len(test))

    def test_analyze_corpus(self):
        pairs = [("Hello world", "Yε mi"), ("Good morning", "Mɔtu")]
        analysis = self.proc.analyze_corpus(pairs, "test")
        self.assertIn("total_pairs", analysis)
        self.assertEqual(analysis["total_pairs"], 2)


class TestMetrics(unittest.TestCase):
    """Tests for BLEU and chrF metric computation."""

    def test_bleu_perfect(self):
        hyps = ["the cat sat on the mat"]
        refs = ["the cat sat on the mat"]
        score = compute_bleu(hyps, refs)
        self.assertGreater(score, 90.0)

    def test_bleu_empty(self):
        score = compute_bleu([], [])
        self.assertEqual(score, 0.0)

    def test_bleu_range(self):
        hyps = ["this is a translation"]
        refs  = ["this is the reference"]
        score = compute_bleu(hyps, refs)
        self.assertGreaterEqual(score, 0.0)
        self.assertLessEqual(score, 100.0)

    def test_chrf_perfect(self):
        hyps = ["Yεblɔ mi"]
        refs  = ["Yεblɔ mi"]
        score = compute_chrf(hyps, refs)
        self.assertGreater(score, 90.0)

    def test_chrf_dangme_chars(self):
        # chrF handles sub-word character n-grams — better for diacritics
        hyps = ["e yaa kɛ"]
        refs  = ["e yaa kɛ mi"]
        score = compute_chrf(hyps, refs)
        self.assertGreater(score, 50.0)   # Should still score well


class TestFullDataPipeline(unittest.TestCase):
    """Integration test: load JSON → preprocess → split → save → reload."""

    def test_full_pipeline_on_real_data(self):
        """Only run if real data file exists."""
        if not os.path.exists(config.RAW_DATA_FILE):
            self.skipTest("RAW_DATA_FILE not found — skipping integration test")

        proc = DataPreprocessor()

        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".json", delete=False, encoding="utf-8"
        ) as f:
            tmp_path = f.name

        try:
            raw   = proc.load_raw(config.RAW_DATA_FILE)
            pairs = proc.expand_pairs(raw)
            pairs = proc.clean_pairs(pairs)

            self.assertGreater(len(pairs), 50, "Expected at least 50 valid pairs")

            train, val, test = proc.split_data(pairs)
            self.assertGreater(len(train), 0)
            self.assertGreater(len(val), 0)
            self.assertGreater(len(test), 0)

            proc.save_pairs(train, val, test, tmp_path)
            self.assertTrue(os.path.exists(tmp_path))

            with open(tmp_path, "r", encoding="utf-8") as f:
                saved = json.load(f)
            self.assertIn("train", saved)
            self.assertIn("val", saved)
            self.assertIn("test", saved)

        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)


def run_tests():
    """Run all tests and print a summary."""
    loader  = unittest.TestLoader()
    suite   = unittest.TestSuite()

    for cls in [
        TestNormalization,
        TestValidation,
        TestPreprocessor,
        TestMetrics,
        TestFullDataPipeline,
    ]:
        suite.addTests(loader.loadTestsFromTestCase(cls))

    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    sys.exit(run_tests())
