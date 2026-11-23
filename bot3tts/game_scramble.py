import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

class WordScrambleGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.words = []
        for w in self.vocab.keys():
            parts = w.strip().split()
            if len(parts) == 1 and len(w) >= 3:
                self.words.append(unicodedata.normalize('NFC', w))
        logger.info(f"Word Scramble: {len(self.words)} words loaded")

    def _grapheme_clusters(self, s):
        clusters = []
        for ch in unicodedata.normalize('NFC', s):
            if clusters and unicodedata.combining(ch):
                clusters[-1] += ch
            else:
                clusters.append(ch)
        return clusters

    def _scramble_word(self, word):
        clusters = self._grapheme_clusters(word)
        if len(clusters) < 3:
            return word
        scrambled = clusters[:]
        attempts = 0
        while ''.join(scrambled) == word and attempts < 20:
            random.shuffle(scrambled)
            attempts += 1
        if ''.join(scrambled) == word and len(scrambled) > 1:
            scrambled[0], scrambled[-1] = scrambled[-1], scrambled[0]
        return ''.join(scrambled)

    def _levenshtein(self, a, b):
        if len(a) < len(b):
            a, b = b, a
        if not b:
            return len(a)
        prev = list(range(len(b) + 1))
        for i, ca in enumerate(a):
            curr = [i + 1]
            for j, cb in enumerate(b):
                curr.append(min(curr[j] + 1, prev[j + 1] + 1, prev[j] + (ca != cb)))
            prev = curr
        return prev[-1]

    def _has_same_characters(self, w1, w2):
        c1 = sorted(self._grapheme_clusters(w1))
        c2 = sorted(self._grapheme_clusters(w2))
        return c1 == c2

    def get_question(self, difficulty='medium'):
        word = random.choice(self.words)
        scrambled = self._scramble_word(word)
        english = self.vocab.get(word, '')
        if isinstance(english, list):
            english = english[0] if english else ''
        distractors = []
        word_clusters = self._grapheme_clusters(word)
        pool = [w for w in self.words if w != word]
        random.shuffle(pool)
        for w in pool:
            if len(distractors) >= 3:
                break
            wc = self._grapheme_clusters(w)
            if difficulty == 'hard':
                if len(wc) == len(word_clusters) and self._has_same_characters(word, w):
                    if w not in distractors:
                        distractors.append(w)
                elif len(wc) == len(word_clusters) and self._levenshtein(w, word) <= 2:
                    if w not in distractors:
                        distractors.append(w)
            elif difficulty == 'easy':
                if len(w) == len(word) and w not in distractors:
                    distractors.append(w)
            else:
                if len(wc) == len(word_clusters) and w not in distractors:
                    distractors.append(w)
        while len(distractors) < 3:
            extra = [w for w in self.words if w != word and w not in distractors]
            random.shuffle(extra)
            for w in extra:
                if len(distractors) >= 3:
                    break
                if w not in distractors:
                    distractors.append(w)
        options = [word] + distractors[:3]
        random.shuffle(options)
        return {
            'success': True,
            'scrambled': scrambled,
            'correct_answer': word,
            'english': english,
            'options': options,
            'difficulty': difficulty
        }

    def check_answer(self, answer, correct_answer):
        return unicodedata.normalize('NFC', answer.strip().lower()) == unicodedata.normalize('NFC', correct_answer.strip().lower())

_game_instance = None
def get_word_scramble_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = WordScrambleGame(vocab_source)
    return _game_instance
