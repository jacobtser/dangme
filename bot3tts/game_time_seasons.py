# game_time_seasons.py - Time & Seasons Vocabulary Game

import random
import logging
from datetime import datetime

logger = logging.getLogger(__name__)

class TimeSeasonsGame:
    """Game for learning Dangme time and seasons vocabulary"""
    
    def __init__(self):
        self.vocabulary = self._build_vocabulary()
        self.categories = {
            'days': ['days', 'days_of_week'],
            'months': ['months'],
            'seasons': ['seasons'],
            'times': ['times_of_day', 'temporal_markers'],
            'directions': ['directions']
        }
        logger.info(f"✅ Time & Seasons game initialized with {sum(len(v) for v in self.vocabulary.values())} words")
    
    def _build_vocabulary(self):
        """Build the complete time and seasons vocabulary"""
        return {
            # Days of the week
            'days': {
                'Dã́ngme': {
                    'Monday': 'Hɔɛgbí',
                    'Tuesday': 'Pɛplɛgbi',
                    'Wednesday': 'Sɔ̄',
                    'Thursday': 'So',
                    'Friday': 'Soha',
                    'Saturday': 'Hɔ',
                    'Sunday': 'Hɔgba'
                },
                'English': {
                    'Hɔɛgbí': 'Monday',
                    'Pɛplɛgbi': 'Tuesday',
                    'Sɔ̄': 'Wednesday',
                    'So': 'Thursday',
                    'Soha': 'Friday',
                    'Hɔ': 'Saturday',
                    'Hɔgba': 'Sunday'
                }
            },
            
            # Months of the year
            'months': {
                'Dã́ngme': {
                    'January': 'Jɔ̃ne',
                    'February': 'Lãmĩ',
                    'March': 'Mããle',
                    'April': 'Nɔ̃ɔ̃le',
                    'May': 'Ongɔɔmã',
                    'June': 'Osabú',
                    'July': 'Yomle',
                    'August': 'Mãya',
                    'September': 'Lemɔ',
                    'October': 'Kɔle',
                    'November': 'Sɛklɛ',
                    'December': 'Mãja'
                },
                'English': {
                    'Jɔ̃ne': 'January',
                    'Lãmĩ': 'February',
                    'Mããle': 'March',
                    'Nɔ̃ɔ̃le': 'April',
                    'Ongɔɔmã': 'May',
                    'Osabú': 'June',
                    'Yomle': 'July',
                    'Mãya': 'August',
                    'Lemɔ': 'September',
                    'Kɔle': 'October',
                    'Sɛklɛ': 'November',
                    'Mãja': 'December'
                }
            },
            
            # Seasons - each season as independent entries with their specific meanings
            'seasons': {
                'Dã́ngme': {
                    'Harmattan': 'Ahlabata',
                    'Cool Windy Dry Season': 'Ahlabata',
                    'Rainy Season': 'Gbiɛ',
                    'Primary Rainy Season': 'Gbiɛ',
                    'Hot Dry Season': 'Mawulɛ',
                    'Intense Dry Hot Season': 'Mawulɛ',
                    'Harvest Season': 'Gbo',
                    'Transitional Season': 'Gbo',
                    'September Harvest Season': 'Gbo'
                },
                'English': {
                    'Ahlabatá': 'Harmattan',
                    'Gbiɛ̄': 'Rainy Season',
                    'Mawulɛ': 'Hot Dry Season',
                    'Gbō': 'Harvest Season'
                }
            },
            
            # Times of day
            'times_of_day': {
                'Dã́ngme': {
                    'Morning': 'Mɔtu',
                    'Afternoon': 'Pĩ́ã́nĩ́',
                    'Evening': 'Gbɔkuɛhē',
                    'Night': 'Gbɔkuɛ',
                    'Dawn': 'Mãkɛ̃',
                    'Dusk': 'Gbɔkuɛhē',
                    'Midnight': 'Nyɔ̃mĩ',
                    'Midnight': 'Nyɔ̃mĩ kpɛtí'

                },
                'English': {
                    'Mɔtu': 'Morning',
                    'Pĩ́ã́nĩ́': 'Afternoon',
                    'Gbɔkuɛhe': 'Evening',
                    'Gbɔkuɛ': 'Night',
                    'Mãkɛ̃': 'Dawn',
                    'Hɔɛ': 'Dusk',
                    'Nyɔ̃mĩ': 'Midnight'
                }
            },
            
            # Temporal markers
            'temporal_markers': {
                'Dã́ngme': {
                    'Today': 'mɔ́nɛ́',
                    'Today': 'muɛnɛ',
                    'Today': 'muɛ́nɛ̄',
                    'Today': 'mwɛnɛ ɔ',
                    'Today': 'mɔ́nɛ́',
                    'Tomorrow': 'huɔ',
                    'Yesterday': 'hiɛ̃̄',
                    'Now': 'piɔ̄',
                    'Now': 'amlɔ̃̄',
                    'Immediately': 'nɔ̃́uu',
                    'Right Now': 'piɔ̄ nṹuu',
                    'Later': 'pee se',
                    'Soon': 'píɔ pɛ́',
                    'Always': 'be fɛ̃́ɛ̃́ be',
                    'All The Time': 'be fɛ̃́ɛ̃́ be',
                    'Any Time': 'be fɛ̃́ɛ̃́ be',
                    'Never': 'gblē',
                    'Never': 'kɔkɔɔkɔ',
                    'Never And Ever': 'kɔkɔɔkɔ'
                },
                'English': {
                    'mɔ́nɛ́': 'Today',
                    'muɛnɛ': 'Today',
                    'muɛ́nɛ̄': 'Today',
                    'mwɛnɛ ɔ': 'Today',
                    'mɔ́nɛ́': 'Today',
                    'huɔ': 'Tomorrow',
                    'hiɛ̃̄': 'Yesterday',
                    'piɔ̄': 'Now',
                    'amlɔ̃̄': 'Now',
                    'nɔ̃́uu': 'Immediately',
                    'piɔ̄ nṹuu': 'Right Now',
                    'pee se': 'Later',
                    'píɔ pɛ́': 'Soon',
                    'be fɛ̃́ɛ̃́ be': 'Always',
                    'gblē': 'Never',
                    'kɔkɔɔkɔ': 'Never'
                }
            },
            
            # Cardinal points (directions) with alternative names
            'directions': {
                'Dã́ngme': {
                    'East': 'Belekú',
                    'East': 'Pũ̄je he',
                    'West': 'Bonyokú',
                    'West': 'Pũ̄sĩ̄nɔ̃̄ hé',
                    'North': 'Omleyī',
                    'North': 'Yītí jē',
                    'South': 'Leneyī',
                    'South': 'Wo yī'
                },
                'English': {
                    'BELEKU': 'East',
                    'Puje he': 'East',
                    'BONYOKU': 'West',
                    'Pusinɔ he': 'West',
                    'OMLEYI': 'North',
                    'Yiti je': 'North',
                    'LENEYI': 'South',
                    'Wo yi': 'South'
                }
            }
        }
    
    def get_all_words(self, category=None):
        """Get all words for a specific category or all categories"""
        if category and category in self.vocabulary:
            return self.vocabulary[category]['Dã́ngme'].items()
        
        all_words = {}
        for cat in self.vocabulary:
            all_words.update(self.vocabulary[cat]['Dã́ngme'])
        return all_words.items()
    
    def get_question(self, category='mixed', difficulty='medium'):
        """
        Generate a question (English → Dangme)
        
        Returns:
            dict: Question data with correct answer and options
        """
        # Select a word
        word_pairs = self._get_word_pairs(category)
        if not word_pairs:
            return {'success': False, 'error': 'No vocabulary for this category'}
        
        english, dangme = random.choice(word_pairs)
        
        # Determine the specific sub-category of the chosen word
        word_cat = None
        for cat in ['days', 'months', 'seasons', 'times_of_day', 'temporal_markers', 'directions']:
            if cat in self.vocabulary and english in self.vocabulary[cat]['Dã́ngme']:
                word_cat = cat
                break
                
        # Restrict the distractor pool to the same category to make it confusing
        if word_cat:
            category_pairs = list(self.vocabulary[word_cat]['Dã́ngme'].items())
        else:
            category_pairs = word_pairs
            
        all_dangme = [d for e, d in category_pairs]
        
        # Generate distractors from the list of Dangme words
        distractors = self._generate_distractors(dangme, all_dangme, 3)
        
        options = [dangme] + distractors
        random.shuffle(options)
        
        return {
            'success': True,
            'question': f'What is "{english}" in Dangme?',
            'correct_answer': dangme,
            'options': options,
            'option_translations': self._option_translations(options, word_cat, 'dangme_to_english'),
            'category': category,
            'difficulty': difficulty,
            'english': english
        }
    
    def get_reverse_question(self, category='mixed', difficulty='medium'):
        """
        Generate a reverse question (Dangme → English)
        """
        word_pairs = self._get_word_pairs(category)
        if not word_pairs:
            return {'success': False, 'error': 'No vocabulary for this category'}
        
        english, dangme = random.choice(word_pairs)
        
        # Determine the specific sub-category of the chosen word
        word_cat = None
        for cat in ['days', 'months', 'seasons', 'times_of_day', 'temporal_markers', 'directions']:
            if cat in self.vocabulary and english in self.vocabulary[cat]['Dã́ngme']:
                word_cat = cat
                break
                
        # Restrict the distractor pool to the same category to make it confusing
        if word_cat:
            category_pairs = list(self.vocabulary[word_cat]['Dã́ngme'].items())
        else:
            category_pairs = word_pairs
            
        all_english = [e for e, d in category_pairs]
        
        # Generate distractors from the list of English words
        distractors = self._generate_distractors(english, all_english, 3, is_english=True)
        
        options = [english] + distractors
        random.shuffle(options)
        
        return {
            'success': True,
            'question': f'What is "{dangme}" in English?',
            'correct_answer': english,
            'options': options,
            'option_translations': self._option_translations(options, word_cat, 'english_to_dangme'),
            'category': category,
            'difficulty': difficulty,
            'dangme': dangme
        }

    def _option_translations(self, options, word_cat, direction):
        """Counterpart for each option so the learner sees what every choice means.

        ``direction`` is ``'dangme_to_english'`` when the options are Dangme
        words, or ``'english_to_dangme'`` when they are English words. Only
        forms present in the game vocabulary are returned; unknown entries are
        left out instead of being guessed.
        """
        categories = [word_cat] if word_cat in self.vocabulary else list(self.vocabulary)
        lookup = {}
        for cat in categories:
            for english, dangme in self.vocabulary[cat]['Dã́ngme'].items():
                if direction == 'dangme_to_english':
                    lookup.setdefault(dangme, english)
                else:
                    lookup.setdefault(english, dangme)
        return {option: lookup[option] for option in options if option in lookup}

    def _get_word_pairs(self, category):
        """Get word pairs for the specified category"""
        if category == 'mixed':
            # Include all categories with weighted distribution
            all_pairs = []
            for cat in ['days', 'months', 'seasons', 'times_of_day', 'temporal_markers', 'directions']:
                pairs = list(self.vocabulary[cat]['Dã́ngme'].items())
                all_pairs.extend(pairs)
            return all_pairs
        
        if category in self.vocabulary:
            return list(self.vocabulary[category]['Dã́ngme'].items())
        
        # Default to all
        return self._get_word_pairs('mixed')
    
    def _generate_distractors(self, correct, all_items, count, is_english=False):
        """Generate exactly `count` unique distractors similar to the correct answer"""
        # Deduplicate
        seen = set()
        unique_items = []
        for item in all_items:
            if item != correct and item not in seen:
                unique_items.append(item)
                seen.add(item)
        
        random.shuffle(unique_items)
        
        # Try to find similar items (same length, similar spelling)
        similar = []
        for item in unique_items:
            if len(item) == len(correct):
                similar.append(item)
            elif len(item) == len(correct) + 1 or len(item) == len(correct) - 1:
                similar.append(item)
        
        # If we have enough similar items, use them
        if len(similar) >= count:
            return similar[:count]
        
        # Otherwise, fill with random items
        result = similar[:]
        remaining = [item for item in unique_items if item not in result]
        random.shuffle(remaining)
        
        while len(result) < count and remaining:
            result.append(remaining.pop())
        
        return result[:count]
    
    def get_stats(self):
        """Get vocabulary statistics"""
        total = 0
        for cat in self.vocabulary:
            total += len(self.vocabulary[cat]['Dã́ngme'])
        
        return {
            'total_words': total,
            'categories': {
                cat: len(self.vocabulary[cat]['Dã́ngme']) 
                for cat in self.vocabulary
            }
        }


# Singleton instance
_time_game = None

def get_time_seasons_game():
    global _time_game
    if _time_game is None:
        _time_game = TimeSeasonsGame()
    return _time_game