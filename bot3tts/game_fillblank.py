import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

class FillBlankGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.phrases = []
        for w, eng in self.vocab.items():
            parts = w.strip().split()
            if 3 <= len(parts) <= 10:
                self.phrases.append({
                    'dangme': unicodedata.normalize('NFC', w.strip()),
                    'english': eng[0] if isinstance(eng, list) else eng
                })
        logger.info(f"Fill Blank loaded {len(self.phrases)} phrases")

    def get_question(self, difficulty='medium'):
        phrase = random.choice(self.phrases)
        words = phrase['dangme'].split()
        if len(words) < 3:
            return self.get_question(difficulty)
        idx = random.randint(0, len(words) - 1)
        missing = words[idx]
        display_words = words[:]
        display_words[idx] = '______'

        distractors = []
        seen_phrase = set()
        for w in words:
            wc = unicodedata.normalize('NFC', w.strip())
            if wc != missing and wc not in seen_phrase:
                seen_phrase.add(wc)
                distractors.append(wc)
        random.shuffle(distractors)
        distractors = set(distractors[:3])
        pool = [w for w in self.vocab.keys() if len(w.split()) == 1 and len(w) >= 2]
        random.shuffle(pool)
        for w in pool:
            wc = unicodedata.normalize('NFC', w.strip())
            if wc != missing and wc not in distractors and len(distractors) < 3:
                distractors.add(wc)

        options = [missing] + list(distractors)[:3]
        random.shuffle(options)

        return {
            'success': True,
            'sentence': ' '.join(display_words),
            'missing_word': missing,
            'correct_answer': missing,
            'english': phrase['english'],
            'options': options,
            'difficulty': difficulty
        }

    def check_answer(self, answer, correct_answer):
        a = unicodedata.normalize('NFC', answer.strip().lower())
        c = unicodedata.normalize('NFC', correct_answer.strip().lower())
        return a == c

_game_instance = None
def get_fill_blank_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = FillBlankGame(vocab_source)
    return _game_instance
