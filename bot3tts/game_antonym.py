import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

# Conservative, cleaned pairs. Only keep clear opposites.
ANTONYM_PAIRS = [
    ('agbo', 'wayo', 'big', 'small'),
    ('kɛ̃ɛ̃', 'bɔɔ', 'plenty', 'little'),
]

HOMONYM_ITEMS = [
    {'word': 'ba', 'meanings': 'come / return / arrive (depending on context)'},
    {'word': 'mi', 'meanings': 'water / inside (depending on context)'},
]

class AntonymHomonymGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source or {}
        self.valid_antonyms = self._validate_antonyms()
        self.valid_homonyms = self._validate_homonyms()
        self.all_single_words = self._get_single_words()
        logger.info("Antonym: %d valid pairs, %d homonyms", len(self.valid_antonyms), len(self.valid_homonyms))

    def _norm(self, w):
        return unicodedata.normalize('NFC', str(w).strip().lower())

    def _word_exists(self, w):
        return any(self._norm(k) == self._norm(w) for k in self.vocab.keys())

    def _validate_antonyms(self):
        valid = []
        for w1, w2, eng1, eng2 in ANTONYM_PAIRS:
            # keep pair even if not in vocab source; these are curated
            valid.append((self._norm(w1), self._norm(w2), eng1, eng2))
        # dedupe
        seen=set(); out=[]
        for p in valid:
            k=(p[0],p[1])
            if k not in seen:
                seen.add(k); out.append(p)
        return out

    def _validate_homonyms(self):
        valid = []
        for item in HOMONYM_ITEMS:
            valid.append({'word': self._norm(item['word']), 'meanings': item['meanings']})
        return valid

    def _get_single_words(self):
        words = []
        for w in self.vocab.keys():
            if not isinstance(w, str): continue
            parts = w.strip().split()
            if len(parts) == 1 and len(w) >= 2:
                words.append(self._norm(w))
        return list(dict.fromkeys(words))

    def get_question(self, mode='antonym', difficulty='medium'):
        if mode == 'homonym':
            return self._get_homonym_question(difficulty)
        return self._get_antonym_question(difficulty)

    def _get_antonym_question(self, difficulty):
        if not self.valid_antonyms:
            return {'success': False, 'error': 'No antonyms available'}
        w1, w2, eng1, eng2 = random.choice(self.valid_antonyms)
        if random.choice([True, False]):
            prompt_word, correct_word, prompt_eng, correct_eng = w1, w2, eng1, eng2
        else:
            prompt_word, correct_word, prompt_eng, correct_eng = w2, w1, eng2, eng1

        pool = []
        for a,b,_,_ in self.valid_antonyms:
            pool.extend([a,b])
        pool = [w for w in pool if self._norm(w) not in (self._norm(correct_word), self._norm(prompt_word))]
        random.shuffle(pool)
        distractors = []
        for w in pool:
            if w not in distractors and len(distractors) < 3:
                distractors.append(w)
        extra = [w for w in self.all_single_words if self._norm(w) not in (self._norm(correct_word), self._norm(prompt_word))]
        random.shuffle(extra)
        for w in extra:
            if len(distractors) >= 3: break
            if w not in distractors: distractors.append(w)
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
        # Ask which word has these meanings; correct is item.word
        others = [h['word'] for h in self.valid_homonyms if self._norm(h['word']) != self._norm(item['word'])]
        pool = others + [w for w in self.all_single_words if self._norm(w) != self._norm(item['word'])]
        random.shuffle(pool)
        distractors=[]
        for w in pool:
            if w not in distractors and len(distractors) < 3:
                distractors.append(w)
        options=[item['word']] + distractors[:3]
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
_src_id = None
def get_antonym_homonym_game(vocab_source=None):
    global _game_instance, _src_id
    sid = id(vocab_source) if vocab_source is not None else None
    if _game_instance is None or (vocab_source is not None and _src_id != sid):
        _game_instance = AntonymHomonymGame(vocab_source or {})
        _src_id = sid
    return _game_instance
