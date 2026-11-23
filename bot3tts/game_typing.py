import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

ALL_DANGME_CHARS = set([
    'ɛ', 'ɔ', 'á', 'ã', 'é', 'ɛ́', 'ɛ̃', 'í', 'ĩ', 'ó', 'ɔ́', 'ɔ̃', 'ú', 'ũ', '₵', 'ɛ̄', 'ɔ̄', 'ū', 'ō', 'ī', 'ē', 'ā',
    'ɛ̃̄', 'ɔ̃̄', 'ũ̄', 'ĩ̄', 'ã̄', 'ɛ̃́', 'ɔ̃́', 'ã́', 'ĩ́', 'ṹ',
    'à', 'è', 'ì', 'ò', 'ù', 'ɛ̀', 'ɔ̀',
    'â', 'ê', 'î', 'ô', 'û',
    'ŋ', 'ɲ',
    'ã̀', 'ɛ̃̀', 'ĩ̀', 'ɔ̃̀', 'ũ̀',
    'ā', 'ē', 'ī', 'ō', 'ū',
    'Ɔ', 'Ɛ'
])

class TypingGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.words = []
        for w in self.vocab.keys():
            parts = w.strip().split()
            if len(parts) == 1 and any(c in w for c in ALL_DANGME_CHARS):
                self.words.append(unicodedata.normalize('NFC', w.strip()))
        logger.info(f"Typing Game: {len(self.words)} words with special chars")

    def get_question(self, difficulty='medium'):
        count = {'easy': 5, 'medium': 8, 'hard': 12}.get(difficulty, 8)
        selected = random.sample(self.words, min(count, len(self.words)))
        return {
            'success': True,
            'words': selected,
            'total_words': len(selected),
            'difficulty': difficulty
        }

_game_instance = None
def get_typing_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = TypingGame(vocab_source)
    return _game_instance
