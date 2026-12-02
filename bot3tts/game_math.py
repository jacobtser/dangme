# game_math.py - FIXED VERSION

import random
import logging
from number_translator import DangmeNumberTranslator

logger = logging.getLogger(__name__)

class MathGame:
    """Math game with problems in Dangme"""
    
    # Level configurations
    LEVELS = {
        1: {'operations': ['add'], 'max_num': 10, 'name': 'Addition 1-10'},
        2: {'operations': ['subtract'], 'max_num': 20, 'name': 'Subtraction 1-20'},
        3: {'operations': ['add', 'subtract'], 'max_num': 50, 'name': 'Addition & Subtraction 1-50'},
        4: {'operations': ['multiply'], 'max_num': 10, 'name': 'Multiplication Tables 1-10'},
        5: {'operations': ['divide'], 'max_num': 10, 'name': 'Division 1-10'},
        6: {'operations': ['add', 'subtract', 'multiply', 'divide'], 'max_num': 100, 'name': 'Mixed Operations 1-100'},
        7: {'operations': ['add', 'subtract', 'multiply', 'divide'], 'max_num': 1000, 'name': 'Word Problems 1-1000'},
        8: {'operations': ['add', 'subtract', 'multiply', 'divide'], 'max_num': 10000, 'name': 'Complex Operations 1-10000'}
    }
    
    # Level multipliers
    MULTIPLIERS = {1: 1, 2: 1.5, 3: 2, 4: 2.5, 5: 3, 6: 4, 7: 5, 8: 6}
    
    # Operation symbols
    OP_SYMBOLS = {
        'add': '+',
        'subtract': '-',
        'multiply': '×',
        'divide': '÷'
    }
    
    # Operation names in Dangme
    OP_DANGME = {
        'add': 'kɛ',
        'subtract': 'yi',
        'multiply': 'fo',
        'divide': 'la'
    }
    
    def __init__(self):
        # Use the correct class name
        self.translator = DangmeNumberTranslator()
        logger.info("✅ Math game initialized")
    
    def to_dangme(self, number):
        """Helper method to convert number to Dangme"""
        try:
            return self.translator.translate(number)
        except Exception as e:
            logger.error(f"Error translating number {number}: {e}")
            return str(number)
    
    def get_question(self, level=1, display='english'):
        """
        Generate a math question
        
        Args:
            level: 1-8
            display: 'english' or 'dangme'
        
        Returns:
            dict: Question data
        """
        if level not in self.LEVELS:
            level = 1
        
        level_config = self.LEVELS[level]
        operations = level_config['operations']
        max_num = level_config['max_num']
        
        # Select operation
        op = random.choice(operations)
        
        # Generate numbers based on operation
        if op == 'add':
            # Leave room for b so the sum never exceeds max_num.
            a = random.randint(1, max_num - 1)
            b = random.randint(1, max_num - a)
            answer = a + b
        elif op == 'subtract':
            a = random.randint(1, max_num)
            b = random.randint(1, a)
            answer = a - b
        elif op == 'multiply':
            a = random.randint(1, max_num)
            b = random.randint(1, max_num)
            answer = a * b
        elif op == 'divide':
            b = random.randint(1, max_num)
            quotient = random.randint(1, max_num)
            a = b * quotient
            answer = quotient
        else:
            a = random.randint(1, max_num)
            b = random.randint(1, max_num)
            answer = a + b
            op = 'add'
        
        # Generate distractors
        distractors = self._generate_distractors(answer, level, 3)
        
        # Format answer in Dangme using the translator
        dangme_answer = self.to_dangme(answer)
        
        # Build question
        if display == 'dangme':
            # Dangme speakers read the written operator symbol exactly as in
            # English ("one + three" → "kákē+étɛ̃̄"), so keep + − × ÷ rather
            # than inserting the spoken connector word.
            a_dangme = self.to_dangme(a)
            b_dangme = self.to_dangme(b)
            op_symbol = self.OP_SYMBOLS.get(op, '+')
            question_text = f'{a_dangme}{op_symbol}{b_dangme} = ?'
            options = [dangme_answer] + [self.to_dangme(d) for d in distractors]
            correct_answer = dangme_answer
        else:
            # Show problem in English
            op_symbol = self.OP_SYMBOLS.get(op, '+')
            question_text = f'{a} {op_symbol} {b} = ?'
            options = [dangme_answer] + [self.to_dangme(d) for d in distractors]
            correct_answer = dangme_answer
        
        random.shuffle(options)
        
        return {
            'success': True,
            'question': question_text,
            'correct_answer': correct_answer,
            'options': options,
            'level': level,
            'operation': op,
            'display': display,
            'a': a,
            'b': b,
            'answer': answer,
            'dangme_answer': dangme_answer,
            'a_dangme': self.to_dangme(a),
            'b_dangme': self.to_dangme(b)
        }
    
    def _generate_distractors(self, correct, level, count):
        """Generate distractor numbers"""
        max_num = self.LEVELS[level]['max_num'] * 10
        distractors = set()
        
        # Generate nearby numbers
        offsets = []
        for i in range(1, 6):
            offsets.extend([i, -i])
        
        random.shuffle(offsets)
        
        for offset in offsets:
            if len(distractors) >= count:
                break
            candidate = correct + offset
            if candidate != correct and 0 <= candidate <= max_num:
                distractors.add(candidate)
        
        # If not enough, add random numbers
        attempts = 0
        while len(distractors) < count and attempts < 100:
            attempts += 1
            candidate = random.randint(0, max_num)
            if candidate != correct:
                distractors.add(candidate)
        
        return list(distractors)[:count]
    
    def get_level_info(self):
        """Get information about all levels"""
        return {
            level: {
                'operations': self.LEVELS[level]['operations'],
                'max_num': self.LEVELS[level]['max_num'],
                'name': self.LEVELS[level]['name'],
                'multiplier': self.MULTIPLIERS.get(level, 1)
            }
            for level in self.LEVELS
        }


# Singleton instance
_math_game = None

def get_math_game():
    global _math_game
    if _math_game is None:
        _math_game = MathGame()
    return _math_game