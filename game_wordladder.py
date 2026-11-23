import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

class WordLadderGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.words = []
        for w in self.vocab.keys():
            if len(w.strip().split()) == 1 and 3 <= len(w) <= 8:
                self.words.append(unicodedata.normalize('NFC', w.strip()))
        self._build_ladders()
        logger.info(f"Word Ladder loaded {len(self.words)} words, {len(self.ladders)} ladders")

    def _build_ladders(self):
        self.ladders = []
        for i, w1 in enumerate(self.words):
            for j, w2 in enumerate(self.words):
                if i >= j:
                    continue
                diff = 0
                for k in range(min(len(w1), len(w2))):
                    if w1[k] != w2[k]:
                        diff += 1
                diff += abs(len(w1) - len(w2))
                if diff == 1:
                    self.ladders.append((w1, w2))
                    if len(self.ladders) >= 200:
                        return

    def get_question(self, difficulty='medium'):
        if not self.ladders:
            return {'success': False, 'error': 'No word ladders available'}
        pair = random.choice(self.ladders)
        if random.choice([True, False]):
            start, target = pair
        else:
            start, target = pair[1], pair[0]

        eng_start = self.vocab.get(start, '')
        eng_target = self.vocab.get(target, '')
        if isinstance(eng_start, list):
            eng_start = eng_start[0] if eng_start else ''
        if isinstance(eng_target, list):
            eng_target = eng_target[0] if eng_target else ''

        diff_idx = next((k for k in range(min(len(start), len(target))) if start[k] != target[k]), min(len(start), len(target)))

        return {
            'success': True,
            'start_word': start,
            'target_word': target,
            'start_english': eng_start,
            'target_english': eng_target,
            'diff_index': diff_idx,
            'steps': 1 + abs(len(start) - len(target)),
            'difficulty': difficulty
        }

    def check_step(self, current, next_word):
        if len(current) != len(next_word):
            return False
        diff = sum(1 for a, b in zip(current, next_word) if a != b)
        return diff == 1


_game_instance = None
def get_word_ladder_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = WordLadderGame(vocab_source)
    return _game_instance
