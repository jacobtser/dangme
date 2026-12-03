import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

def _nfc(s): return unicodedata.normalize("NFC", str(s))
def _lower(s): return _nfc(s).strip().casefold()

class WordLadderGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source or {}
        self.words = []
        self.word_set = set()
        for w in self.vocab.keys():
            if not isinstance(w, str):
                continue
            nw = _nfc(w.strip())
            if not nw or " " in nw:
                continue
            if 3 <= len(nw) <= 8:
                self.words.append(nw)
                self.word_set.add(_lower(nw))
        self._build_ladders()
        logger.info("Word Ladder loaded %d words, %d ladders", len(self.words), len(self.ladders))

    def _one_letter_apart(self, a, b):
        a, b = _nfc(a), _nfc(b)
        if len(a) != len(b):
            return False
        diff = sum(1 for x, y in zip(a, b) if x != y)
        return diff == 1

    def _build_ladders(self):
        self.ladders = []
        by_len = {}
        for w in self.words:
            by_len.setdefault(len(w), []).append(w)
        for _ln, group in by_len.items():
            g = group[:400]
            for i, w1 in enumerate(g):
                for w2 in g[i+1:]:
                    if self._one_letter_apart(w1, w2):
                        self.ladders.append((w1, w2))
                        if len(self.ladders) >= 400:
                            return

    def get_question(self, difficulty='medium'):
        if not self.ladders:
            return {'success': False, 'error': 'No word ladders available'}
        start, target = random.choice(self.ladders)
        if random.choice([True, False]):
            start, target = target, start
        eng_start = self.vocab.get(start, '')
        eng_target = self.vocab.get(target, '')
        if isinstance(eng_start, list): eng_start = eng_start[0] if eng_start else ''
        if isinstance(eng_target, list): eng_target = eng_target[0] if eng_target else ''
        return {
            'success': True,
            'start_word': start,
            'target_word': target,
            'start_english': eng_start,
            'target_english': eng_target,
            'steps': 1,
            'difficulty': difficulty,
            'rule': 'Change exactly one letter at a time. Every step must be a real Dangme word.'
        }

    def check_step(self, current, next_word):
        cur = _lower(current)
        nxt = _lower(next_word)
        if not cur or not nxt:
            return {'valid_step': False, 'reason': 'Enter a word.'}
        if cur == nxt:
            return {'valid_step': False, 'reason': 'Enter a different word.'}
        if nxt not in self.word_set:
            return {'valid_step': False, 'reason': 'That word is not in the Dangme word list for this game.'}
        c = _nfc(current.strip())
        n = _nfc(next_word.strip())
        if len(c) != len(n):
            return {'valid_step': False, 'reason': 'Keep the same word length and change exactly one letter.'}
        diff = sum(1 for a, b in zip(c.casefold(), n.casefold()) if a != b)
        if diff != 1:
            return {'valid_step': False, 'reason': 'Change exactly one letter at a time.'}
        return {'valid_step': True}

_game_instance = None
def get_word_ladder_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = WordLadderGame(vocab_source)
    return _game_instance
