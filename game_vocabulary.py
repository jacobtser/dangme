# game_vocabulary.py - Vocabulary Game

import random
import json
import logging
from collections import defaultdict
from difflib import SequenceMatcher

logger = logging.getLogger(__name__)

class VocabularyGame:
    """Vocabulary learning game using MODEL_TRAINER.json data"""
    
    def __init__(self, vocab_source):
        """
        Initialize vocabulary game
        
        Args:
            vocab_source: Dictionary with 'dangme_to_english' translations
        """
        self.vocab = vocab_source.get('dangme_to_english', {})
        self.word_frequency = self._calculate_frequencies()
        self.phrases = self._extract_phrases()
        self.word_cache = self._build_word_cache()
        logger.info(f"✅ Vocabulary game initialized with {len(self.word_cache)} words and {len(self.phrases)} phrases")
    
    def _calculate_frequencies(self):
        """Calculate word frequencies for difficulty scaling"""
        frequencies = defaultdict(int)
        for word, translations in self.vocab.items():
            freq = word.count(' ') + 1  # Longer words/phrases are less common
            if isinstance(translations, list):
                freq += len(translations)  # More translations = more common
            frequencies[word] = freq
        return frequencies
    
    def _extract_phrases(self):
        """Extract multi-word phrases from vocabulary"""
        phrases = []
        for word, translations in self.vocab.items():
            if ' ' in word and len(word.split()) >= 2:
                phrases.append({
                    'dangme': word,
                    'english': translations[0] if isinstance(translations, list) else translations,
                    'length': len(word.split())
                })
        return phrases
    
    def _build_word_cache(self):
        """Build cache of single words with metadata"""
        cache = {}
        for word, translations in self.vocab.items():
            if ' ' not in word:  # Single words only
                english = translations[0] if isinstance(translations, list) else translations
                cache[word] = {
                    'english': english,
                    'length': len(word),
                    'frequency': self.word_frequency.get(word, 1),
                    'first_letter': word[0].lower() if word else ''
                }
        return cache
    
    def get_question(self, difficulty='medium', direction='dangme_to_english'):
        """
        Generate a vocabulary question
        
        Args:
            difficulty: 'easy', 'medium', 'hard'
            direction: 'dangme_to_english' or 'english_to_dangme'
        
        Returns:
            dict: Question data
        """
        # Select word based on difficulty
        word = self._select_word(difficulty)
        if not word:
            return {'success': False, 'error': 'No words available'}
        
        if direction == 'dangme_to_english':
            return self._get_dangme_to_english_question(word, difficulty)
        else:
            return self._get_english_to_dangme_question(word, difficulty)
    
    def _select_word(self, difficulty):
        """Select a word based on difficulty level"""
        eligible_words = []
        
        for word, data in self.word_cache.items():
            freq = data['frequency']
            length = data['length']
            
            if difficulty == 'easy':
                if freq >= 10 and 3 <= length <= 5:
                    eligible_words.append(word)
            elif difficulty == 'medium':
                if 5 <= freq < 10 and 4 <= length <= 7:
                    eligible_words.append(word)
            else:  # hard
                if freq < 5 and length >= 6:
                    eligible_words.append(word)
        
        # If no words match, fallback to all words
        if not eligible_words:
            eligible_words = list(self.word_cache.keys())
        
        return random.choice(eligible_words) if eligible_words else None
    
    def _get_dangme_to_english_question(self, word, difficulty):
        """Generate Dangme → English question"""
        data = self.word_cache[word]
        correct_answer = data['english']
        
        # Generate distractors
        distractors = self._generate_distractors_english(correct_answer, difficulty, 3)
        
        options = [correct_answer] + distractors
        random.shuffle(options)
        
        return {
            'success': True,
            'dangme_word': word,
            'question': f'What is "{word}" in English?',
            'correct_answer': correct_answer,
            'options': options,
            'difficulty': difficulty,
            'direction': 'dangme_to_english',
            'word_length': len(word)
        }
    
    def _get_english_to_dangme_question(self, word, difficulty):
        """Generate English → Dangme question"""
        data = self.word_cache[word]
        correct_answer = word
        english_hint = data['english']
        
        # Generate distractors (other Dangme words)
        distractors = self._generate_distractors_dangme(word, difficulty, 3)
        
        options = [correct_answer] + distractors
        random.shuffle(options)
        
        return {
            'success': True,
            'english_word': english_hint,
            'question': f'What is "{english_hint}" in Dangme?',
            'correct_answer': correct_answer,
            'options': options,
            'difficulty': difficulty,
            'direction': 'english_to_dangme',
            'word_length': len(word)
        }
    
    def _generate_distractors_english(self, correct, difficulty, count):
        """Generate English distractors"""
        all_english = [data['english'] for data in self.word_cache.values()]
        candidates = [e for e in all_english if e != correct]
        random.shuffle(candidates)
        
        # Try to find similar words
        similar = []
        for candidate in candidates:
            # Same length or similar
            if len(candidate) == len(correct):
                similar.append(candidate)
            elif len(candidate) == len(correct) + 1 or len(candidate) == len(correct) - 1:
                similar.append(candidate)
            # Same starting letter
            elif candidate[0].lower() == correct[0].lower():
                similar.append(candidate)
        
        # If we have enough similar, use them
        if len(similar) >= count:
            return similar[:count]
        
        # Otherwise, fill with random
        result = similar[:count]
        remaining = [c for c in candidates if c not in result]
        while len(result) < count and remaining:
            result.append(remaining.pop())
        
        return result
    
    def _generate_distractors_dangme(self, correct, difficulty, count):
        """Generate Dangme distractors"""
        all_words = list(self.word_cache.keys())
        candidates = [w for w in all_words if w != correct]
        random.shuffle(candidates)
        
        # Try to find similar words
        similar = []
        for candidate in candidates:
            if len(candidate) == len(correct):
                similar.append(candidate)
            elif len(candidate) == len(correct) + 1 or len(candidate) == len(correct) - 1:
                similar.append(candidate)
            elif candidate[0].lower() == correct[0].lower():
                similar.append(candidate)
        
        if len(similar) >= count:
            return similar[:count]
        
        result = similar[:count]
        remaining = [c for c in candidates if c not in result]
        while len(result) < count and remaining:
            result.append(remaining.pop())
        
        return result
    
    def get_phrases(self, count=5):
        """Get random phrases for phrase-based questions"""
        if not self.phrases:
            return []
        return random.sample(self.phrases, min(count, len(self.phrases)))
    
    def get_stats(self):
        """Get vocabulary statistics"""
        return {
            'total_words': len(self.word_cache),
            'total_phrases': len(self.phrases),
            'difficulty_distribution': {
                'easy': len([w for w, d in self.word_cache.items() if d['frequency'] >= 10]),
                'medium': len([w for w, d in self.word_cache.items() if 5 <= d['frequency'] < 10]),
                'hard': len([w for w, d in self.word_cache.items() if d['frequency'] < 5])
            }
        }


# Singleton instance
_vocab_game = None

def get_vocabulary_game(vocab_source=None):
    global _vocab_game
    if _vocab_game is None and vocab_source is not None:
        _vocab_game = VocabularyGame(vocab_source)
    return _vocab_game