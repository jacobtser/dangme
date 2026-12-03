import json
import random
import re
import logging
from collections import Counter
from typing import Dict, List, Tuple

logger = logging.getLogger(__name__)

class DangmeVocabGame:
    """Manages the Dangme-to-English vocabulary game."""
    
    def __init__(self, translations: Dict):
        """
        Args:
            translations: dangme_to_english dictionary from MODEL TRAINER.json
        """
        self.translations = translations
        self.easy_pool: List[Dict] = []
        self.medium_pool: List[Dict] = []
        self.hard_pool: List[Dict] = []
        self._initialize_pools()

    @staticmethod
    def _has_tone(text: str) -> bool:
        return any(c in text for c in "áàāãéèēẽíìīĩóòōõúùūũɛɔŋÁÀĀÃÉÈĒẼÍÌĪĨÓÒŌÕÚÙŪŨƐƆŊ́̀̄̃")

    @staticmethod
    def _is_number_currency_only(dangme: str, english: str) -> bool:
        text = f"{dangme} {english}".lower()
        currency_markers = ["cowry","cedi","pound","shilling","penny","farthing","pesewa","kpã","kpã","sika","nyɔngmɔ","pence","pesewas"]
        if any(m in text for m in currency_markers):
            return True
        if re.fullmatch(r"[\d\s,.\-]+", dangme.strip()):
            return True
        eng = english.strip().lower()
        if re.fullmatch(r"[\d\s,.\-]+", eng):
            return True
        number_words = {"zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety","hundred","thousand","million","billion"}
        tokens = [t for t in re.split(r"[^a-z]+", eng) if t]
        return bool(tokens) and all(t in number_words for t in tokens)

    def _initialize_pools(self):
        """Precomputes word frequencies and categorizes items into difficulty pools."""
        try:
            word_counts = Counter()
            for dangme in self.translations.keys():
                if not isinstance(dangme, str) or not dangme:
                    continue
                for w in dangme.lower().split():
                    w_clean = "".join(c for c in w if c.isalnum() or c in "ɛɔŋãẽĩõũàáāèéēìíīòóōùúūƐƆŊÃẼĨÕŨÀÁĀÈÉĒÌÍĪÒÓŌÙÚŪ")
                    if w_clean:
                        word_counts[w_clean] += 1

            seen = set()
            for dangme, english_list in self.translations.items():
                if not isinstance(dangme, str):
                    continue
                dangme = " ".join(dangme.split())
                if not dangme:
                    continue
                words = dangme.split()
                if not words or len(words) > 8:
                    continue

                if isinstance(english_list, str):
                    english_list = [english_list]
                if not isinstance(english_list, list) or not english_list:
                    continue
                english = english_list[0] if isinstance(english_list[0], str) else str(english_list[0])
                english = " ".join(english.split())
                if not english:
                    continue
                if self._is_number_currency_only(dangme, english):
                    continue

                is_phrase = len(words) >= 2
                has_tone = self._has_tone(dangme)
                if is_phrase and not has_tone and len(words) > 3:
                    continue

                key = (dangme.casefold(), english.casefold())
                if key in seen:
                    continue
                seen.add(key)

                freqs = []
                for w in words:
                    w_clean = "".join(c for c in w.lower() if c.isalnum() or c in "ɛɔŋãẽĩõũàáāèéēìíīòóōùúū")
                    if w_clean in word_counts:
                        freqs.append(word_counts[w_clean])
                avg_freq = sum(freqs) / len(freqs) if freqs else 0

                item = {
                    'dangme': dangme,
                    'english': english,
                    'all_english': [e.strip() for e in english_list if isinstance(e, str) and e.strip()],
                    'frequency': avg_freq,
                    'length': len(dangme),
                    'is_phrase': is_phrase,
                    'has_tone': has_tone,
                }

                if is_phrase:
                    if len(words) <= 4 and avg_freq >= 15:
                        self.medium_pool.append(item)
                    else:
                        self.hard_pool.append(item)
                elif avg_freq > 40:
                    self.easy_pool.append(item)
                elif avg_freq >= 10:
                    self.medium_pool.append(item)
                else:
                    self.hard_pool.append(item)

            if not self.easy_pool:
                self.easy_pool = self.medium_pool[:100] if self.medium_pool else (self.hard_pool[:100] or [])
            if not self.medium_pool:
                self.medium_pool = self.hard_pool[:100] if self.hard_pool else self.easy_pool
            if not self.hard_pool:
                self.hard_pool = self.medium_pool

            logger.info(f"Vocab game initialized. Easy: {len(self.easy_pool)}, Medium: {len(self.medium_pool)}, Hard: {len(self.hard_pool)}")
        except Exception as e:
            logger.error(f"Error in vocab pool initialization: {e}")

    def get_question(self, difficulty: str = 'medium', exclude=None) -> Dict:
        """
        Generates a question: show Dangme word/phrase, offer 4 English options.
        """
        pool = self.easy_pool
        if difficulty == 'medium':
            pool = self.medium_pool
        elif difficulty == 'hard':
            pool = self.hard_pool

        if not pool:
            return {'success': False, 'error': 'No words available in pool'}

        # Skip words the learner saw recently while there are others left.
        fresh = [item for item in pool if item['dangme'] not in (exclude or ())]
        target = random.choice(fresh or pool)
        correct_english = target['english']
        dangme_prompt = target['dangme']

        # Generate distractors matching the correct answer
        distractors = self._generate_distractors(target, pool)

        options = [correct_english] + distractors
        random.shuffle(options)

        return {
            'success': True,
            'dangme': dangme_prompt,
            'correct_answer': correct_english,
            'options': options,
            'difficulty': difficulty
        }

    def _is_alternate_correct(self, target: Dict, english: str) -> bool:
        eng = " ".join(str(english).split()).casefold()
        corrects = target.get('all_english') or [target.get('english', '')]
        for c in corrects:
            c_norm = " ".join(str(c).split()).casefold()
            if not c_norm:
                continue
            if eng == c_norm:
                return True
            if eng in c_norm or c_norm in eng:
                if abs(len(eng) - len(c_norm)) <= 3:
                    return True
        return False

    def _generate_distractors(self, target: Dict, pool: List[Dict]) -> List[str]:
        """Selects 3 smart English distractors that are similar but not alternate-correct."""
        distractors = []
        correct_english = target['english']
        correct_dangme = target['dangme']
        candidates = []

        for item in pool:
            eng = item.get('english', '')
            if not isinstance(eng, str) or not eng.strip():
                continue
            if self._is_alternate_correct(target, eng) or eng in distractors:
                continue
            score = 0
            if eng and correct_english and eng[0].lower() == correct_english[0].lower():
                score += 3
            if item.get('dangme') and correct_dangme and item['dangme'][0].lower() == correct_dangme[0].lower():
                score += 2
            if len(correct_english.split()) == len(eng.split()):
                score += 2
            if abs(len(eng) - len(correct_english)) <= 4:
                score += 1
            if item.get('is_phrase') == target.get('is_phrase'):
                score += 1
            if score > 0:
                candidates.append((item, score))

        seen_eng = set()
        uniq = []
        for item, score in candidates:
            if item['english'] not in seen_eng and not self._is_alternate_correct(target, item['english']):
                seen_eng.add(item['english'])
                uniq.append((item, score))
        remaining = uniq
        while len(distractors) < 3 and remaining:
            total = sum(1 + s for _, s in remaining)
            r = random.uniform(0, total)
            acc = 0
            idx = 0
            for i, (_item, sc) in enumerate(remaining):
                acc += 1 + sc
                if r <= acc:
                    idx = i
                    break
            item, _ = remaining.pop(idx)
            eng = item['english']
            if not self._is_alternate_correct(target, eng) and eng not in distractors:
                distractors.append(eng)

        attempts = 0
        while len(distractors) < 3 and attempts < 150:
            attempts += 1
            rand_item = random.choice(pool)
            eng = rand_item.get('english', '')
            if not isinstance(eng, str) or not eng.strip():
                continue
            if self._is_alternate_correct(target, eng) or eng in distractors:
                continue
            distractors.append(eng)

        if len(distractors) < 3:
            for _k, v in self.translations.items():
                eng = v[0] if isinstance(v, list) else v
                if not isinstance(eng, str):
                    continue
                if self._is_alternate_correct(target, eng) or eng in distractors:
                    continue
                distractors.append(eng)
                if len(distractors) == 3:
                    break

        return distractors[:3]

# Singleton dictionary
_game_instances: Dict[str, DangmeVocabGame] = {}

def get_vocab_game(translations: Dict) -> DangmeVocabGame:
    global _game_instances
    # Use id of translations as key to detect reload
    key = str(id(translations))
    if key not in _game_instances:
        _game_instances[key] = DangmeVocabGame(translations)
    return _game_instances[key]
