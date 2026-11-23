# game_numbering.py - Numbering Game

import random
import logging
from number_translator import NumberTranslator

logger = logging.getLogger(__name__)

class NumberingGame:
    """Number learning game with multiple modes and levels"""
    
    # Level configurations
    LEVELS = {
        1: {'range': (1, 10), 'name': '1-10'},
        2: {'range': (1, 20), 'name': '1-20'},
        3: {'range': (1, 50), 'name': '1-50'},
        4: {'range': (1, 100), 'name': '1-100'},
        5: {'range': (1, 1000), 'name': '1-1000'},
        6: {'range': (1, 10000), 'name': '1-10000'},
        7: {'range': (1, 100000), 'name': '1-100000'},
        8: {'range': (1, 1000000), 'name': '1-1000000'}
    }
    
    # Level multipliers
    MULTIPLIERS = {1: 1, 2: 1.5, 3: 2, 4: 2.5, 5: 3, 6: 4, 7: 5, 8: 6}
    
    def __init__(self):
        self.translator = NumberTranslator()
        self.modes = {
            'visual_english_to_dangme': self._visual_english_to_dangme,
            'visual_dangme_to_english': self._visual_dangme_to_english,
            'audio': self._audio_question
        }
        logger.info("✅ Numbering game initialized")
    
    def get_question(self, level=1, mode='visual_english_to_dangme', display='words'):
        """
        Generate a numbering game question
        
        Args:
            level: 1-8
            mode: 'visual_english_to_dangme', 'visual_dangme_to_english', 'audio'
            display: 'words' or 'numerals'
        
        Returns:
            dict: Question data
        """
        if level not in self.LEVELS:
            level = 1
        
        if mode not in self.modes:
            mode = 'visual_english_to_dangme'
        
        return self.modes[mode](level, display)
    
    def _visual_english_to_dangme(self, level, display):
        """Mode A: English → Dangme (Visual)"""
        min_num, max_num = self.LEVELS[level]['range']
        number = random.randint(min_num, max_num)
        
        # Get Dangme translation
        dangme = self.translator.to_dangme(number)
        
        # Generate distractors
        distractors = self._generate_distractors_dangme(number, level, 3)
        
        options = [dangme] + distractors
        random.shuffle(options)
        
        # Show number as words or numerals
        if display == 'words':
            english_display = self.translator.to_english(number)
        else:
            english_display = str(number)
        
        return {
            'success': True,
            'question': f'What is "{english_display}" in Dangme?',
            'correct_answer': dangme,
            'options': options,
            'level': level,
            'mode': 'visual_english_to_dangme',
            'display': display,
            'number': number,
            'dangme_display': dangme
        }
    
    def _visual_dangme_to_english(self, level, display):
        """Mode B: Dangme → English (Visual)"""
        min_num, max_num = self.LEVELS[level]['range']
        number = random.randint(min_num, max_num)
        
        # Get Dangme translation
        dangme = self.translator.to_dangme(number)
        
        # Generate distractors
        distractors = self._generate_distractors_english(number, level, 3)
        
        if display == 'words':
            english_correct = self.translator.to_english(number)
            options = [english_correct] + distractors
            correct_answer = english_correct
        else:
            options = [str(number)] + distractors
            correct_answer = str(number)
        
        random.shuffle(options)
        
        return {
            'success': True,
            'question': f'What number is "{dangme}" in English?',
            'correct_answer': correct_answer,
            'options': options,
            'level': level,
            'mode': 'visual_dangme_to_english',
            'display': display,
            'number': number,
            'dangme_display': dangme
        }
    
    def _audio_question(self, level, display):
        """Mode C: Audio Recognition"""
        min_num, max_num = self.LEVELS[level]['range']
        number = random.randint(min_num, max_num)
        
        # Get Dangme translation for audio
        dangme = self.translator.to_dangme(number)
        
        # Generate distractors
        if display == 'words':
            distractors = self._generate_distractors_english(number, level, 3)
            correct_answer = self.translator.to_english(number)
            options = [correct_answer] + distractors
        else:
            distractors = [str(n) for n in self._generate_distractor_numbers(number, level, 3)]
            correct_answer = str(number)
            options = [correct_answer] + distractors
        
        random.shuffle(options)
        
        return {
            'success': True,
            'question': 'Listen to the audio and select the correct number.',
            'correct_answer': correct_answer,
            'options': options,
            'level': level,
            'mode': 'audio',
            'display': display,
            'number': number,
            'dangme_audio': dangme,
            'needs_audio': True
        }
    
    def _generate_distractor_numbers(self, correct, level, count):
        """Generate distractor numbers close to the correct number"""
        min_num, max_num = self.LEVELS[level]['range']
        distractors = set()
        
        # Try to generate nearby numbers
        offsets = []
        for i in range(1, 11):
            offsets.extend([i, -i])
        
        random.shuffle(offsets)
        
        for offset in offsets:
            if len(distractors) >= count:
                break
            candidate = correct + offset
            if candidate != correct and min_num <= candidate <= max_num:
                distractors.add(candidate)
        
        # If not enough, add random numbers
        attempts = 0
        while len(distractors) < count and attempts < 100:
            attempts += 1
            candidate = random.randint(min_num, max_num)
            if candidate != correct:
                distractors.add(candidate)
        
        return list(distractors)[:count]
    
    def _generate_distractors_dangme(self, correct, level, count):
        """Generate Dangme distractors"""
        distractor_numbers = self._generate_distractor_numbers(correct, level, count)
        return [self.translator.to_dangme(n) for n in distractor_numbers]
    
    def _generate_distractors_english(self, correct, level, count):
        """Generate English distractors"""
        distractor_numbers = self._generate_distractor_numbers(correct, level, count)
        return [self.translator.to_english(n) for n in distractor_numbers]
    
    def get_level_info(self):
        """Get information about all levels"""
        return {
            level: {
                'range': self.LEVELS[level]['range'],
                'name': self.LEVELS[level]['name'],
                'multiplier': self.MULTIPLIERS.get(level, 1)
            }
            for level in self.LEVELS
        }


# Singleton instance
_number_game = None

def get_numbering_game():
    global _number_game
    if _number_game is None:
        _number_game = NumberingGame()
    return _number_game







    