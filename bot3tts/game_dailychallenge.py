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

    DAILY_SET_SIZE = 10

    def _daily_plan(self):
        """Today's ten questions: different words, mixed modes, same for everyone."""
        rng = random.Random(self._seed_from_date())
        count = min(self.DAILY_SET_SIZE, len(self.words))
        words = rng.sample(self.words, count) if count else []
        # Every kind of question once, then word-based kinds for the rest, so
        # small pools (opposites, minimal pairs) never repeat in a day.
        extra = ['vocab_choice', 'translation', 'fillblank']
        modes = (CHALLENGE_MODES + [extra[i % len(extra)] for i in range(count)])[:count]
        rng.shuffle(modes)
        return list(zip(modes, words))

    def get_challenge(self, mode=None, index=0):
        plan = self._daily_plan()
        if not plan:
            return {'success': False, 'error': 'No words available for today.'}
        slot = int(index) % len(plan)
        planned_mode, word = plan[slot]
        mode = mode or planned_mode
        # Each question has its own seed so its options are stable all day.
        rng = random.Random(self._seed_from_date() * 100 + slot)
        english = self.vocab[word]
        if isinstance(english, list):
            english = english[0] if english else ''

        if mode == 'fillblank':
            result = self._fillblank_challenge(word, english, rng)
        elif mode == 'antonym':
            result = self._antonym_challenge(rng)
        elif mode == 'preposition':
            result = self._preposition_challenge(rng)
        elif mode == 'minimalpair':
            result = self._minimalpair_challenge(rng)
        elif mode == 'wordscramble':
            result = self._wordscramble_challenge(word, english, rng)
        elif mode == 'vocab_choice':
            result = self._vocab_choice_challenge(word, english, rng)
        else:
            result = self._translation_challenge(word, english, rng)
        if isinstance(result, dict):
            result['index'] = slot
            result['total'] = len(plan)
        return result


    def _english(self, word):
        value = self.vocab.get(word, '')
        if isinstance(value, list):
            value = value[0] if value else ''
        return str(value or '')

    @staticmethod
    def _four(correct, pool, rng, fallback=()):
        """The correct answer plus three different distractors, shuffled.

        Distractors come from `pool` first (e.g. same-length entries) and are
        topped up from `fallback` when the pool is too small.
        """
        seen = {str(correct).casefold()}
        options = [correct]
        for source in (pool, fallback):
            candidates = list(source)
            rng.shuffle(candidates)
            for item in candidates:
                if len(options) == 4:
                    break
                key = str(item).casefold()
                if item and key not in seen:
                    seen.add(key)
                    options.append(item)
        rng.shuffle(options)
        return options

    @staticmethod
    def _closeness(a, b):
        """Shared letters in the same position, for 'sounds alike' choices."""
        return sum(1 for x, y in zip(a, b) if x == y) - abs(len(a) - len(b))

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
                'options': self._four(
                    parts[idx],
                    [w for w in self.words if len(w.split()) == 1 and w != parts[idx]],
                    rng,
                ),
                'english': english,
                'hint': f'The whole sentence means: {english}',
                'date': str(date.today())
            }
        return self._translation_challenge(word, english, rng)

    def _translation_challenge(self, word, english, rng):
        english = english or self._english(word)
        others = [w for w in self.words if w != word]
        same_size = [w for w in others if len(w.split()) == len(word.split())]
        if rng.choice([True, False]):
            return {
                'success': True,
                'mode': 'translation',
                'word': word,
                'question': f'What does "{word}" mean?',
                'correct_answer': english,
                'options': self._four(
                    english, [self._english(w) for w in same_size], rng,
                    fallback=[self._english(w) for w in others[:60]],
                ),
                'hint': '',
                'date': str(date.today())
            }
        return {
            'success': True,
            'mode': 'translation',
            'word': english,
            'question': f'Which Dangme means "{english}"?',
            'correct_answer': word,
            'options': self._four(word, same_size, rng, fallback=others),
            'hint': '',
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
        if len(single_words) < 4:
            word = rng.choice(self.words)
            return self._translation_challenge(word, self._english(word), rng)
        target = rng.choice(single_words)
        close = sorted(
            (w for w in single_words if w != target),
            key=lambda w: self._closeness(w, target),
            reverse=True,
        )[:12]
        eng = self._english(target)
        return {
            'success': True,
            'mode': 'minimalpair',
            'question': 'Which word do you hear?',
            'audio_word': target,
            'correct_answer': target,
            'options': self._four(target, close, rng),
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
                'options': self._four(
                    word,
                    [w for w in self.words if len(w.split()) == 1 and abs(len(w) - len(word)) <= 1],
                    rng,
                ),
                'hint': f'Meaning: {english}',
                'date': str(date.today())
            }
        return self._translation_challenge(word, english, rng)

    def _vocab_choice_challenge(self, word, english, rng):
        distractors = []
        others = [w for w in self.words if w != word]
        same_size = [w for w in others if len(w.split()) == len(word.split())]
        rest = [w for w in others if len(w.split()) != len(word.split())]
        rng.shuffle(same_size)
        rng.shuffle(rest)
        pool = same_size + rest  # same length first, then anything else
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
            options = self._four(english, distractors, rng)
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
            options = self._four(word, same_size, rng, fallback=others)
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
