import random
import logging
import unicodedata
from datetime import date

logger = logging.getLogger(__name__)

CHALLENGE_MODES = ['fillblank', 'translation', 'antonym', 'preposition', 'minimalpair', 'wordscramble', 'vocab_choice']

class DailyChallenge:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.words = list(vocab_source.keys())

    def _seed_from_date(self):
        today = date.today()
        return today.year * 10000 + today.month * 100 + today.day

    def get_challenge(self, mode=None):
        rng = random.Random(self._seed_from_date())
        if mode is None:
            mode = rng.choice(CHALLENGE_MODES)
        word = rng.choice(self.words)
        english = self.vocab[word]
        if isinstance(english, list):
            english = english[0] if english else ''

        if mode == 'fillblank':
            return self._fillblank_challenge(word, english, rng)
        elif mode == 'translation':
            return self._translation_challenge(word, english, rng)
        elif mode == 'antonym':
            return self._antonym_challenge(rng)
        elif mode == 'preposition':
            return self._preposition_challenge(rng)
        elif mode == 'minimalpair':
            return self._minimalpair_challenge(rng)
        elif mode == 'wordscramble':
            return self._wordscramble_challenge(word, english, rng)
        elif mode == 'vocab_choice':
            return self._vocab_choice_challenge(word, english, rng)
        else:
            return self._translation_challenge(word, english, rng)

    def _fillblank_challenge(self, word, english, rng):
        parts = word.split()
        if len(parts) >= 3:
            idx = rng.randint(0, len(parts) - 1)
            display = parts[:]
            display[idx] = '______'
            return {
                'success': True,
                'mode': 'fillblank',
                'sentence': ' '.join(display),
                'correct_answer': parts[idx],
                'english': english,
                'hint': f'This is a fill-in-the-blank challenge. The complete phrase means: {english}',
                'date': str(date.today())
            }
        return self._translation_challenge(word, english, rng)

    def _translation_challenge(self, word, english, rng):
        is_dangme_to_eng = rng.choice([True, False])
        if is_dangme_to_eng:
            return {
                'success': True,
                'mode': 'translation',
                'word': word,
                'correct_answer': english,
                'hint': 'Translate this Dangme word/phrase to English',
                'date': str(date.today())
            }
        else:
            return {
                'success': True,
                'mode': 'translation',
                'word': english,
                'correct_answer': word,
                'hint': 'Translate this English word/phrase to Dangme',
                'date': str(date.today())
            }

    def _antonym_challenge(self, rng):
        antonym_pairs = [
            ('bá', 'hō'), ('agbo', 'jokuɛ'), ('tɔ', 'hóo'),
            ('hé', 'juā'), ('wa', 'wɛ'), ('ligbi', 'gbɔkuɛ'),
        ]
        pair = rng.choice(antonym_pairs)
        if rng.choice([True, False]):
            prompt, correct = pair
        else:
            correct, prompt = pair
        distractors = [w for p in antonym_pairs for w in p if w not in (prompt, correct)]
        rng.shuffle(distractors)
        options = [correct] + distractors[:3]
        rng.shuffle(options)
        return {
            'success': True,
            'mode': 'antonym',
            'question': f'Find the antonym of "{prompt}"',
            'correct_answer': correct,
            'options': options,
            'hint': f'Think of the opposite meaning of {prompt}',
            'date': str(date.today())
        }

    def _preposition_challenge(self, rng):
        prepositions = {
            'mi': 'in, inside', 'ngɛ': 'at, on', 'sisi': 'under, below',
            'jɛ': 'from', 'kɛ': 'with, and', 'he': 'on, about',
            'si': 'down', 'ma': 'up, on top', 'nɔ': 'on, upon',
            'se': 'behind, after', 'hɔ': 'near, beside', 'tsɔ': 'through, via'
        }
        prep, meaning = rng.choice(list(prepositions.items()))
        prep_words = [w for w in self.words if len(w.split()) >= 2 and prep in w.split()]
        if not prep_words:
            return self._translation_challenge(rng.choice(self.words), '', rng)
        sentence = rng.choice(prep_words)
        eng = self.vocab[sentence]
        if isinstance(eng, list):
            eng = eng[0] if eng else ''
        distractors = [p for p in prepositions.keys() if p != prep]
        rng.shuffle(distractors)
        options = [prep] + distractors[:3]
        rng.shuffle(options)
        return {
            'success': True,
            'mode': 'preposition',
            'question': f'What preposition is used in: "{sentence}"?',
            'sentence': sentence,
            'correct_answer': prep,
            'options': options,
            'hint': f'The preposition means: {meaning}',
            'date': str(date.today())
        }

    def _minimalpair_challenge(self, rng):
        single_words = [w for w in self.words if len(w.split()) == 1 and len(w) >= 2]
        if len(single_words) < 2:
            return self._translation_challenge(rng.choice(self.words), '', rng)
        w1 = rng.choice(single_words)
        w2 = rng.choice([w for w in single_words if w != w1 and len(w) == len(w1)])
        options = [w1, w2]
        rng.shuffle(options)
        correct = w1
        eng = self.vocab.get(w1, '')
        if isinstance(eng, list):
            eng = eng[0] if eng else ''
        return {
            'success': True,
            'mode': 'minimalpair',
            'question': f'Which word do you hear?',
            'audio_word': w1,
            'correct_answer': w1,
            'options': options,
            'hint': f'Meaning: {eng}' if eng else '',
            'date': str(date.today())
        }

    def _wordscramble_challenge(self, word, english, rng):
        parts = word.split()
        if len(parts) == 1 and len(word) >= 3:
            clusters = []
            for ch in unicodedata.normalize('NFC', word):
                if clusters and unicodedata.combining(ch):
                    clusters[-1] += ch
                else:
                    clusters.append(ch)
            scrambled = clusters[:]
            while ''.join(scrambled) == word:
                rng.shuffle(scrambled)
            return {
                'success': True,
                'mode': 'wordscramble',
                'question': f'Unscramble: {"".join(scrambled)}',
                'correct_answer': word,
                'hint': f'Meaning: {english}',
                'date': str(date.today())
            }
        return self._translation_challenge(word, english, rng)

    def _vocab_choice_challenge(self, word, english, rng):
        distractors = []
        pool = [w for w in self.words if w != word]
        rng.shuffle(pool)
        for w in pool:
            if len(distractors) >= 3:
                break
            e = self.vocab.get(w, '')
            if isinstance(e, list):
                e = e[0] if e else ''
            if e and e != english and len(e) >= 2:
                distractors.append(e)
        is_dangme_to_eng = rng.choice([True, False])
        if is_dangme_to_eng:
            options = [english] + distractors[:3]
            rng.shuffle(options)
            return {
                'success': True,
                'mode': 'vocab_choice',
                'question': f'What does "{word}" mean?',
                'correct_answer': english,
                'options': options,
                'hint': '',
                'date': str(date.today())
            }
        else:
            options = [word] + [w for w in pool if len(w.split()) == 1][:3]
            rng.shuffle(options)
            return {
                'success': True,
                'mode': 'vocab_choice',
                'question': f'Which Dangme word means "{english}"?',
                'correct_answer': word,
                'options': options,
                'hint': '',
                'date': str(date.today())
            }

    def get_leaderboard_key(self):
        today = date.today().isoformat()
        return f"daily_challenge_{today}"

_game_instance = None
def get_daily_challenge(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = DailyChallenge(vocab_source)
    return _game_instance
