# -*- coding: utf-8 -*-
"""Unit tests for proper_noun_guard.py.

Run with:
    & "C:\\Users\\jacob\\AppData\\Local\\Programs\\Python\\Python39\\python.exe" -m unittest test_proper_noun_guard -v
"""

import re
import unittest

from proper_noun_guard import ProperNounGuard

_WORD = re.compile(r"[A-Za-z]+(?:['’][A-Za-z]+)*")


def fake_translate(text, from_lang, to_lang):
    """Pretend every unprotected word has a Dangme form."""

    def replace(match):
        word = match.group(0)
        if "QXZ" in word.upper() or "QJW" in word.upper():
            return word
        return "dag_" + word.lower()

    if to_lang != "dangme":
        return text, "fake"
    return _WORD.sub(replace, text), "fake"


def destructive_translate(text, from_lang, to_lang):
    """A translator that destroys placeholders, forcing the segment fallback."""
    cleaned = re.sub(r"ZQX\d+QXZ", "", text, flags=re.IGNORECASE)
    return _WORD.sub(lambda m: "dag_" + m.group(0).lower(), cleaned), "fake"


def bracket_translate(text, from_lang, to_lang):
    """Simulate the rule translator wrapping unknown words in brackets."""
    return _WORD.sub(lambda m: "[" + m.group(0).lower() + "]", text), "fake"


class SpanDetectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.guard = ProperNounGuard()

    def texts(self, text, from_lang="english", to_lang="dangme"):
        return [span[2] for span in self.guard.find_protected_spans(text, from_lang, to_lang)]

    def test_country_and_city(self):
        found = self.texts("Ghana is a country in West Africa. Accra is the capital.")
        self.assertIn("Ghana", found)
        self.assertIn("Africa.", found)
        self.assertIn("Accra", found)

    def test_person_name(self):
        found = self.texts("I spoke to Kwame Nkrumah yesterday.")
        self.assertIn("Kwame Nkrumah", found)

    def test_ordinary_nouns_are_not_protected(self):
        found = self.texts("Water is life and the book is on the table.")
        lowered = [item.lower() for item in found]
        self.assertNotIn("water", lowered)
        self.assertNotIn("book", lowered)
        self.assertNotIn("table", lowered)

    def test_may_as_modal_is_not_protected(self):
        found = self.texts("May I come to the house?")
        self.assertNotIn("May", found)

    def test_may_as_month_is_protected(self):
        found = self.texts("May is my favourite month.")
        self.assertIn("May", found)

    def test_common_word_at_start_is_translated(self):
        found = self.texts("Hope you are well.")
        self.assertNotIn("Hope", found)

    def test_name_at_start_is_protected(self):
        found = self.texts("Grace is my friend.")
        self.assertIn("Grace", found)

    def test_ambiguous_lowercase_word_is_not_protected(self):
        found = self.texts("The mango is sweet.")
        self.assertNotIn("sweet", [item.lower() for item in found])

    def test_acronym_and_url(self):
        found = self.texts("UNICEF works with GES. Visit https://example.com or email a@b.com.")
        self.assertIn("UNICEF", found)
        self.assertIn("GES.", found)
        self.assertIn("https://example.com", found)
        self.assertIn("a@b.com", found)

    def test_possessive(self):
        found = self.texts("Ghana's capital is Accra.")
        self.assertIn("Ghana's", found)

    def test_repeated_names(self):
        found = self.texts("Ghana and Ghana and Ghana.")
        self.assertEqual(sum(1 for item in found if item.startswith("Ghana")), 3)

    def test_dangme_to_english_keeps_names(self):
        self.guard.add_dangme_words(["nyu", "wolo", "ngɛ"])
        found = self.texts("Ghana ngɛ nyu.", "dangme", "english")
        self.assertIn("Ghana", found)


class TranslationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.guard = ProperNounGuard()

    def test_ghana_survives(self):
        out, count, method = self.guard.translate(
            "Ghana is a beautiful country.", "english", "dangme", fake_translate
        )
        self.assertIn("Ghana", out)
        self.assertNotIn("dag_ghana", out)
        self.assertIn("dag_is", out)
        self.assertGreaterEqual(count, 1)
        self.assertEqual(method, "fake")

    def test_translatable_nouns_are_translated(self):
        out, _count, _method = self.guard.translate(
            "Water is life.", "english", "dangme", fake_translate
        )
        self.assertIn("dag_water", out)
        self.assertIn("dag_life", out)

    def test_multiword_name_and_city_survive(self):
        out, _count, _method = self.guard.translate(
            "Kwame Nkrumah was born in Accra.", "english", "dangme", fake_translate
        )
        self.assertIn("Kwame Nkrumah", out)
        self.assertIn("Accra", out)
        self.assertNotIn("dag_kwame", out)

    def test_fallback_when_placeholders_are_destroyed(self):
        out, count, method = self.guard.translate(
            "Ghana is a beautiful country.", "english", "dangme", destructive_translate
        )
        self.assertIn("Ghana", out)
        self.assertNotIn("dag_ghana", out)
        self.assertIn("dag_is", out)
        self.assertGreaterEqual(count, 1)
        self.assertIn("segmented", method)

    def test_bracketed_placeholders_are_restored_cleanly(self):
        out, count, _method = self.guard.translate(
            "Ghana is a beautiful country.", "english", "dangme", bracket_translate
        )
        self.assertIn("Ghana", out)
        self.assertNotIn("[Ghana]", out)
        self.assertNotIn("ZQX", out.upper())
        self.assertGreaterEqual(count, 1)

    def test_no_translation_when_languages_match(self):
        out, count, method = self.guard.translate(
            "Ghana is here.", "english", "english", fake_translate
        )
        self.assertEqual(out, "Ghana is here.")
        self.assertEqual(count, 0)
        self.assertEqual(method, "none")

    def test_text_without_names_is_untouched_by_guard(self):
        out, count, method = self.guard.translate(
            "Water is life.", "english", "dangme", fake_translate
        )
        self.assertEqual(out, "dag_water dag_is dag_life.")
        self.assertEqual(count, 0)
        self.assertEqual(method, "fake")

    def test_stats(self):
        stats = self.guard.stats()
        self.assertGreater(stats["protected_terms"], 1000)
        self.assertGreater(stats["translatable_words"], 1000)


if __name__ == "__main__":
    unittest.main(verbosity=2)
