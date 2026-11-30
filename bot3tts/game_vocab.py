import json
import random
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

    def _initialize_pools(self):
        """Precomputes word frequencies and categorizes items into difficulty pools."""
        try:
            # Count word occurrences in all Dangme entries
            word_counts = Counter()
            for dangme in self.translations.keys():
                if not dangme:
                    continue
                words = dangme.lower().split()
                for w in words:
                    w_clean = "".join(c for c in w if c.isalnum() or c in "áãéɛ́ɛ̃íĩóɔ́ɔ̃úũ")
                    if w_clean:
                        word_counts[w_clean] += 1

            for dangme, english_list in self.translations.items():
                if not dangme:
                    continue
                
                # Words and short phrases only: full sentences belong to the
                # sentence games, not a vocabulary quiz.
                words = dangme.lower().split()
                if not words or len(words) > 3:
                    continue
                
                # Calculate average word frequency
                freqs = []
                for w in words:
                    w_clean = "".join(c for c in w if c.isalnum() or c in "áãéɛ́ɛ̃íĩóɔ́ɔ̃úũ")
                    if w_clean in word_counts:
                        freqs.append(word_counts[w_clean])
                
                avg_freq = sum(freqs) / len(freqs) if freqs else 0
                
                # Handle list or string of translations
                if isinstance(english_list, str):
                    english_list = [english_list]
                if not english_list:
                    continue
                english = english_list[0]

                # We also support phrases/sentences (2-5 words)
                is_phrase = 2 <= len(words) <= 5

                item = {
                    'dangme': dangme,
                    'english': english,
                    'frequency': avg_freq,
                    'length': len(dangme),
                    'is_phrase': is_phrase
                }

                # Difficulty classification
                # Easy: Common words (frequency > 50), single words
                # Medium: Standard words (frequency 10-50), short phrases
                # Hard: Uncommon words/phrases (frequency < 10)
                if avg_freq > 40 and not is_phrase:
                    self.easy_pool.append(item)
                elif avg_freq >= 10 or (is_phrase and avg_freq > 20):
                    self.medium_pool.append(item)
                else:
                    self.hard_pool.append(item)

            # Fallback if pools are empty
            if not self.easy_pool:
                self.easy_pool = self.medium_pool[:100] if self.medium_pool else (self.hard_pool[:100] or [
                    {'dangme': k, 'english': v[0] if isinstance(v, list) else v, 'frequency': 100, 'length': len(k), 'is_phrase': False}
                    for k, v in self.translations.items()
                    if 0 < len(k.split()) <= 3
                ][:10])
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

    def _generate_distractors(self, target: Dict, pool: List[Dict]) -> List[str]:
        """Selects 3 smart English distractors based on starting letter, length, or category."""
        distractors = []
        correct_english = target['english']
        correct_dangme = target['dangme']
        
        # Try to find items with similar properties:
        # 1. Semantic/category (approximate by same starting letter or similar length)
        # 2. Same starting letter (Dangme)
        # 3. Same word length (English)
        candidates = []
        
        # Search pool for candidates
        for item in pool:
            eng = item['english']
            if eng.lower() == correct_english.lower():
                continue
            
            score = 0
            # Same starting letter in English or Dangme
            if eng and correct_english and eng[0].lower() == correct_english[0].lower():
                score += 3
            if item['dangme'] and correct_dangme and item['dangme'][0].lower() == correct_dangme[0].lower():
                score += 3
            
            # Same word count
            correct_words = len(correct_english.split())
            item_words = len(eng.split())
            if correct_words == item_words:
                score += 2
                
            # Similar character length
            if abs(len(eng) - len(correct_english)) <= 3:
                score += 1
                
            if score > 0:
                candidates.append((item, score))
                
        # Weighted-random pick: confusable items are more likely, but the set
        # changes every round so the user can never learn the distractors.
        seen_eng = set()
        uniq = []
        for item, score in candidates:
            if item['english'] not in seen_eng:
                seen_eng.add(item['english'])
                uniq.append((item, score))
        remaining = uniq
        while len(distractors) < 3 and remaining:
            total = sum(1 + s for _, s in remaining)
            r = random.uniform(0, total)
            acc = 0
            idx = 0
            for i, (item, s) in enumerate(remaining):
                acc += 1 + s
                if r <= acc:
                    idx = i
                    break
            item, _ = remaining.pop(idx)
            if item['english'] not in distractors:
                distractors.append(item['english'])
                
        # Fill remaining with random pool items if not enough smart distractors
        attempts = 0
        while len(distractors) < 3 and attempts < 100:
            attempts += 1
            rand_item = random.choice(pool)
            eng = rand_item['english']
            if eng.lower() != correct_english.lower() and eng not in distractors:
                distractors.append(eng)
                
        # Ultimate fallback from all translations
        if len(distractors) < 3:
            for k, v in self.translations.items():
                eng = v[0] if isinstance(v, list) else v
                if eng.lower() != correct_english.lower() and eng not in distractors:
                    distractors.append(eng)
                if len(distractors) == 3:
                    break
                    
        return distractors

# Singleton dictionary
_game_instances: Dict[str, DangmeVocabGame] = {}

def get_vocab_game(translations: Dict) -> DangmeVocabGame:
    global _game_instances
    # Use id of translations as key to detect reload
    key = str(id(translations))
    if key not in _game_instances:
        _game_instances[key] = DangmeVocabGame(translations)
    return _game_instances[key]
