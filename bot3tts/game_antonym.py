import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

ANTONYM_PAIRS = [
    ('bá', 'hō', 'come', 'go'),
    ('agbo', 'jokuɛ', 'big', 'small'),
    ('tɔ', 'hóo', 'full', 'empty'),
    ('pã', 'ngã́', 'open', 'close'),
    ('hé', 'juā', 'buy', 'sell'),
    ('muɔ', 'fó', 'laugh', 'cry'),
    ('wa', 'wɛ', 'strong', 'weak'),
    ('nyũ̄', 'la', 'water', 'fire'),
    ('ligbi', 'gbɔkuɛ', 'day', 'night'),
    ('he', 'ha', 'buy', 'give'),
    ('tu', 'si', 'run', 'stop'),
    ('wo', 'si', 'enter', 'exit'),
    ('bá', 'hō', 'come', 'go'),
]

HOMONYM_ITEMS = [
    {'word': 'mi', 'meanings': 'I / inside / water (homonym)'},
    {'word': 'ta', 'meanings': 'father / war / bow (homonym)'},
    {'word': 'kɛ', 'meanings': 'and / with / take (homonym)'},
    {'word': 'bi', 'meanings': 'child / ask (homonym)'},
    {'word': 'si', 'meanings': 'run / ground / stop (homonym)'},
    {'word': 'ma', 'meanings': 'town / give / could (homonym)'},
    {'word': 'tsɛ', 'meanings': 'father / call (homonym)'},
    {'word': 'he', 'meanings': 'place / buy / on (homonym)'},
    {'word': 'nɔ', 'meanings': 'on / upon / person (homonym)'},
    {'word': 'se', 'meanings': 'back / behind / leg (homonym)'},
]

class AntonymHomonymGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.valid_antonyms = self._validate_antonyms()
        self.valid_homonyms = self._validate_homonyms()
        self.all_single_words = self._get_single_words()
        logger.info(f"Antonym: {len(self.valid_antonyms)} valid pairs, {len(self.valid_homonyms)} homonyms, {len(self.all_single_words)} single words")

    def _norm(self, w):
        return unicodedata.normalize('NFC', w.strip().lower())

    def _word_exists(self, w):
        return any(self._norm(k) == self._norm(w) for k in self.vocab.keys())

    def _validate_antonyms(self):
        valid = []
        for pair in ANTONYM_PAIRS:
            w1, w2, eng1, eng2 = pair
            w1_clean = w1 if isinstance(w1, str) else w1[0]
            w2_clean = w2 if isinstance(w2, str) else w2[0]
            valid.append((self._norm(w1_clean), self._norm(w2_clean), eng1, eng2))
        return valid

    def _validate_homonyms(self):
        valid = []
        for item in HOMONYM_ITEMS:
            if self._word_exists(item['word']):
                valid.append(item)
        if not valid:
            valid = HOMONYM_ITEMS[:]
        return valid

    def _get_single_words(self):
        words = []
        for w in self.vocab.keys():
            parts = w.strip().split()
            if len(parts) == 1 and len(w) >= 2:
                words.append(self._norm(w))
        return words

    def get_question(self, mode='antonym', difficulty='medium'):
        if mode == 'antonym':
            return self._get_antonym_question(difficulty)
        else:
            return self._get_homonym_question(difficulty)

    def _get_antonym_question(self, difficulty):
        if not self.valid_antonyms:
            return {'success': False, 'error': 'No antonyms available'}
        pair = random.choice(self.valid_antonyms)
        w1, w2, eng1, eng2 = pair
        if random.choice([True, False]):
            prompt_word, correct_word = w1, w2
            prompt_eng, correct_eng = eng1, eng2
        else:
            prompt_word, correct_word = w2, w1
            prompt_eng, correct_eng = eng2, eng1
        distractors = []
        pool = [p[0] for p in self.valid_antonyms] + [p[1] for p in self.valid_antonyms]
        random.shuffle(pool)
        for w in pool:
            w_norm = self._norm(w)
            if w_norm not in (self._norm(correct_word), self._norm(prompt_word)) and len(distractors) < 3:
                distractors.append(w)
        if len(distractors) < 3:
            extra = [w for w in self.all_single_words if self._norm(w) not in (self._norm(correct_word), self._norm(prompt_word)) and len(w) == len(correct_word)]
            random.shuffle(extra)
            for w in extra:
                if len(distractors) >= 3:
                    break
                if w not in distractors:
                    distractors.append(w)
        options = [correct_word] + distractors[:3]
        random.shuffle(options)
        return {
            'success': True,
            'prompt': prompt_word,
            'prompt_english': prompt_eng,
            'correct_answer': correct_word,
            'correct_english': correct_eng,
            'options': options,
            'mode': 'antonym',
            'difficulty': difficulty
        }

    def _get_homonym_question(self, difficulty):
        if not self.valid_homonyms:
            return {'success': False, 'error': 'No homonyms available'}
        item = random.choice(self.valid_homonyms)
        distractors = []
        for c in self.valid_homonyms:
            if c['word'] != item['word'] and len(distractors) < 3:
                distractors.append(c['word'])
        options = [item['word']] + distractors
        random.shuffle(options)
        return {
            'success': True,
            'prompt': item['word'],
            'prompt_english': item['meanings'],
            'correct_answer': item['word'],
            'options': options,
            'mode': 'homonym',
            'meanings': item['meanings'],
            'difficulty': difficulty
        }

_game_instance = None
def get_antonym_homonym_game():
    global _game_instance
    if _game_instance is None:
        _game_instance = AntonymHomonymGame({})
    return _game_instance
