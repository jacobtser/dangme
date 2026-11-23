import random
import logging
import unicodedata
import re

logger = logging.getLogger(__name__)

PREPOSITIONS = {
    'mi': 'in, inside',
    'ngɛ': 'at, on, in (location)',
    'sisi': 'under, below',
    'jɛ': 'from',
    'kɛ': 'with, and',
    'he': 'on, about',
    'si': 'down, ground',
    'ma': 'up, on top',
    'nɔ': 'on, upon',
    'se': 'behind, after, back',
    'hɔ': 'near, beside',
    'tsɔ': 'through, via',
}

class PrepositionGame:
    def __init__(self, vocab_source):
        self.preposition_order = list(PREPOSITIONS.keys())
        self.sentences = self._extract_sentences(vocab_source)
        logger.info(f"Preposition game: {len(PREPOSITIONS)} prepositions, {len(self.sentences)} valid sentences")

    def _extract_sentences(self, vocab_source):
        sentences = []
        if not vocab_source:
            return sentences
        seen = set()
        for phrase, eng in vocab_source.items():
            words = phrase.strip().split()
            if len(words) < 2 or len(words) > 12:
                continue
            eng_text = eng[0] if isinstance(eng, list) else str(eng)
            norm = unicodedata.normalize('NFC', phrase.strip())
            if norm in seen:
                continue
            seen.add(norm)
            for prep, meaning in PREPOSITIONS.items():
                if prep in words:
                    sentences.append({
                        'dangme': norm,
                        'translation': eng_text,
                        'preposition': prep,
                        'prep_meaning': meaning
                    })
                    break
        sentences.sort(key=lambda s: len(s['dangme']))
        return sentences

    def get_question(self, difficulty='medium'):
        if not self.sentences:
            return self._fallback_question()
        sentence = random.choice(self.sentences)
        correct_prep = sentence['preposition']
        distractors = [p for p in self.preposition_order if p != correct_prep]
        random.shuffle(distractors)
        options = [correct_prep] + distractors[:3]
        random.shuffle(options)
        return {
            'success': True,
            'sentence': sentence['dangme'],
            'translation': sentence['translation'],
            'correct_answer': correct_prep,
            'prep_meaning': sentence['prep_meaning'],
            'options': options,
            'all_prepositions': {k: v for k, v in PREPOSITIONS.items()},
            'difficulty': difficulty
        }

    def _fallback_question(self):
        return {
            'success': True,
            'sentence': 'E ngɛ we ɔ mi',
            'translation': 'He is inside the house',
            'correct_answer': 'mi',
            'prep_meaning': 'in, inside',
            'options': ['mi', 'sisi', 'nɔ', 'he'],
            'all_prepositions': {k: v for k, v in PREPOSITIONS.items()},
            'difficulty': 'medium'
        }

    def check_answer(self, answer, correct_answer):
        return unicodedata.normalize('NFC', answer.strip().lower()) == unicodedata.normalize('NFC', correct_answer.strip().lower())

_game_instance = None
def get_preposition_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = PrepositionGame(vocab_source)
    return _game_instance
