import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

DANGME_VOWELS = ['á','ā','ã','ã̄','ã́','é','ē','ɛ́','ɛ̄','ɛ̃','ɛ̃̄','ɛ̃́','í','ī','ĩ','ĩ̄','ĩ́','ó','ō','ɔ́','ɔ̄','ɔ̃','ɔ̃̄','ɔ̃́','ú','ū','ũ','ũ̄','ṹ']
DANGME_CONSONANTS = ['b','d','f','g','gb','h','j','k','kp','l','m','n','ny','p','r','s','t','ts','v','w','y','z','Ɔ','Ɛ']

class HangmanGame:
    STAGES = [
        '''
           --------
           |      |
           |
           |
           |
           |
        ''',
        '''
           --------
           |      |
           |      O
           |
           |
           |
        ''',
        '''
           --------
           |      |
           |      O
           |      |
           |
           |
        ''',
        '''
           --------
           |      |
           |      O
           |     /|
           |
           |
        ''',
        '''
           --------
           |      |
           |      O
           |     /|\\
           |
           |
        ''',
        '''
           --------
           |      |
           |      O
           |     /|\\
           |     /
           |
        ''',
        '''
           --------
           |      |
           |      O
           |     /|\\
           |     / \\
           |
        ''',
    ]

    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.words = []
        for w in self.vocab.keys():
            parts = w.strip().split()
            if len(parts) == 1 and 3 <= len(w) <= 10:
                self.words.append(unicodedata.normalize('NFC', w.strip()))
        logger.info(f"Hangman loaded {len(self.words)} words")

    def get_question(self, difficulty='medium'):
        word = random.choice(self.words)
        display = ['_' for _ in word]
        # Give hints based on difficulty
        hints = []
        if difficulty == 'easy':
            hints = [word[0], word[-1]]
            for h in hints:
                idx = word.find(h)
                if idx >= 0:
                    display[idx] = h
        elif difficulty == 'medium':
            hint_char = word[0]
            idx = word.find(hint_char)
            if idx >= 0:
                display[idx] = hint_char

        english = self.vocab.get(word, '')
        if isinstance(english, list):
            english = english[0] if english else ''

        return {
            'success': True,
            'word': word,
            'display': ''.join(display),
            'hint': english,
            'word_length': len(word),
            'max_wrong': 6,
            'difficulty': difficulty
        }

    def check_guess(self, word, guess, current_display):
        guess = unicodedata.normalize('NFC', guess.strip().lower())
        word_lower = unicodedata.normalize('NFC', word.lower())
        indices = [i for i, ch in enumerate(word_lower) if ch == guess]
        if indices:
            display_list = list(current_display)
            for i in indices:
                display_list[i] = word[i]
            return ''.join(display_list), True
        return current_display, False

    def get_stage(self, wrong_count):
        return self.STAGES[min(wrong_count, len(self.STAGES) - 1)]


_game_instance = None
def get_hangman_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = HangmanGame(vocab_source)
    return _game_instance
