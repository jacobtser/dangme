import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

class SentenceBuilderGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.phrases = []
        for w, eng in self.vocab.items():
            parts = w.strip().split()
            # Three words or more: two-word dictionary phrases are not sentences.
            if 3 <= len(parts) <= 8:
                self.phrases.append({
                    'dangme': unicodedata.normalize('NFC', w.strip()),
                    'english': eng[0] if isinstance(eng, list) else eng
                })
        logger.info(f"Sentence Builder loaded {len(self.phrases)} phrases")

    def get_question(self, difficulty='medium'):
        phrase = random.choice(self.phrases)
        dangme = phrase['dangme']
        words = dangme.split()
        random.shuffle(words)

        return {
            'success': True,
            'scrambled_words': words,
            'correct_answer': dangme,
            'english': phrase['english'],
            'word_count': len(words),
            'difficulty': difficulty
        }

    def check_answer(self, answer, correct_answer):
        a = unicodedata.normalize('NFC', answer.strip().lower())
        c = unicodedata.normalize('NFC', correct_answer.strip().lower())
        return a == c


_game_instance = None
def get_sentence_builder_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = SentenceBuilderGame(vocab_source)
    return _game_instance
