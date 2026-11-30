import random
import logging
import unicodedata
from datetime import datetime, timedelta
import json
import os

logger = logging.getLogger(__name__)

SM2_DEFAULTS = {'easiness': 2.5, 'interval': 0, 'repetitions': 0, 'next_review': None}

class FlashcardSystem:
    def __init__(self, vocab_source, data_file='flashcard_data.json'):
        self.vocab = vocab_source
        self.data_file = data_file
        self.cards = {}
        self._load()
        self.all_english = self._build_english_pool()
        self.all_dangme = self._build_dangme_pool()

    def _build_english_pool(self):
        pool = {}
        for dangme, eng in self.vocab.items():
            if isinstance(eng, list):
                for e in eng:
                    if isinstance(e, str) and len(e) >= 2:
                        pool[e.lower()] = dangme
            elif isinstance(eng, str) and len(eng) >= 2:
                pool[eng.lower()] = dangme
        return pool

    def _build_dangme_pool(self):
        return [w for w in self.vocab.keys() if len(w.split()) == 1 and len(w) >= 2]

    def _load(self):
        if os.path.exists(self.data_file):
            try:
                with open(self.data_file, 'r', encoding='utf-8') as f:
                    self.cards = json.load(f)
            except Exception:
                self.cards = {}

    def _save(self):
        try:
            with open(self.data_file, 'w', encoding='utf-8') as f:
                json.dump(self.cards, f, indent=2, ensure_ascii=False)
        except Exception as e:
            logger.error(f"Flashcard save error: {e}")

    def _sm2(self, card, quality):
        quality = max(0, min(5, quality))
        if quality >= 3:
            if card['repetitions'] == 0:
                card['interval'] = 1
            elif card['repetitions'] == 1:
                card['interval'] = 6
            else:
                card['interval'] = int(card['interval'] * card['easiness'])
            card['repetitions'] += 1
        else:
            card['repetitions'] = 0
            card['interval'] = 0
        card['easiness'] = max(1.3, card['easiness'] + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
        card['next_review'] = (datetime.now() + timedelta(days=card['interval'])).isoformat()
        return card

    def get_card(self, word):
        if word not in self.cards:
            self.cards[word] = {**SM2_DEFAULTS, 'word': word, 'english': self.vocab.get(word, '')}
        return self.cards[word]

    def get_due_cards(self, limit=20):
        now = datetime.now()
        due = []
        for word, card in self.cards.items():
            if card.get('next_review'):
                try:
                    review_time = datetime.fromisoformat(card['next_review'])
                    if review_time <= now:
                        due.append(card)
                except Exception:
                    due.append(card)
            else:
                due.append(card)
        if len(due) < limit:
            extra = [w for w in self.vocab.keys() if w not in self.cards]
            random.shuffle(extra)
            for w in extra[:limit - len(due)]:
                card = {**SM2_DEFAULTS, 'word': w, 'english': self.vocab.get(w, '')}
                self.cards[w] = card
                due.append(card)
        return due[:limit]

    def _similarity(self, a, b):
        if not a or not b:
            return 0
        a, b = a.lower().strip(), b.lower().strip()
        if a == b:
            return 1.0
        common = sum(1 for ca, cb in zip(a, b) if ca == cb)
        return common / max(len(a), len(b))

    def get_question(self, user_id='default'):
        # Only review cards that are still in the game word list; older saved
        # cards can hold long sentences from the full dictionary.
        due = [c for c in self.get_due_cards(10) if c.get('word') in self.vocab]
        if not due:
            keys = list(self.vocab.keys())
            random.shuffle(keys)
            word = keys[0]
            due = [{**SM2_DEFAULTS, 'word': word, 'english': self.vocab.get(word, '')}]
        card = random.choice(due)
        english = card['english']
        if isinstance(english, list):
            english = english[0] if english else ''
        direction = random.choice(['dangme_to_english', 'english_to_dangme'])
        if direction == 'dangme_to_english':
            prompt = card['word']
            correct = english
        else:
            prompt = english
            correct = card['word']
        distractors = []
        if direction == 'dangme_to_english':
            pool = [e for e in self.all_english.keys() if e.lower() != correct.lower()]
            random.shuffle(pool)
            for e in pool:
                if len(distractors) >= 3:
                    break
                if e.lower() == correct.lower():
                    continue
                sim = self._similarity(e, correct)
                if len(correct) >= 4 and sim >= 0.3 and sim < 0.9:
                    if e not in distractors:
                        distractors.append(e)
            if len(distractors) < 3:
                for e in pool:
                    if len(distractors) >= 3:
                        break
                    if e.lower() == correct.lower() or e in distractors:
                        continue
                    if len(e) == len(correct) or abs(len(e) - len(correct)) <= 2:
                        distractors.append(e)
            if len(distractors) < 3:
                for e in pool:
                    if len(distractors) >= 3:
                        break
                    if e.lower() == correct.lower() or e in distractors:
                        continue
                    distractors.append(e)
        else:
            pool = [w for w in self.all_dangme if w.lower() != correct.lower()]
            random.shuffle(pool)
            for w in pool:
                if len(distractors) >= 3:
                    break
                if w.lower() == correct.lower():
                    continue
                sim = self._similarity(w, correct)
                if len(correct) >= 3 and sim >= 0.2 and sim < 0.9:
                    if w not in distractors:
                        distractors.append(w)
            if len(distractors) < 3:
                for w in pool:
                    if len(distractors) >= 3:
                        break
                    if w.lower() == correct.lower() or w in distractors:
                        continue
                    if len(w) == len(correct) or abs(len(w) - len(correct)) <= 1:
                        distractors.append(w)
            if len(distractors) < 3:
                for w in pool:
                    if len(distractors) >= 3:
                        break
                    if w.lower() == correct.lower() or w in distractors:
                        continue
                    distractors.append(w)
        options = [correct] + distractors[:3]
        random.shuffle(options)
        return {
            'success': True,
            'prompt': prompt,
            'correct_answer': correct,
            'options': options,
            'direction': direction,
            'word': card['word'],
            'card': {k: v for k, v in card.items() if k != 'word'}
        }

    def submit_review(self, word, quality):
        if word not in self.cards:
            word_lower = word.lower()
            found = False
            for k in self.cards:
                if k.lower() == word_lower:
                    word = k
                    found = True
                    break
            if not found:
                return {'success': False, 'error': 'Card not found'}
        self.cards[word] = self._sm2(self.cards[word], quality)
        self._save()
        return {'success': True, 'next_review': self.cards[word]['next_review']}

_game_instance = None
def get_flashcard_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = FlashcardSystem(vocab_source)
    return _game_instance
