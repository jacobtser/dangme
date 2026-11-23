import random
import logging

logger = logging.getLogger(__name__)

THEMES = {
    'food': {
        'keywords': ['food', 'eat', 'drink', 'rice', 'bread', 'water', 'milk', 'meat', 'fish', 'fruit', 'vegetable', 'bean', 'soup', 'oil', 'salt', 'sugar', 'pepper', 'cook', 'boil', 'fry'],
        'label': 'Food & Drink'
    },
    'family': {
        'keywords': ['mother', 'father', 'brother', 'sister', 'child', 'parent', 'family', 'aunt', 'uncle', 'grand', 'cousin', 'wife', 'husband', 'son', 'daughter', 'baby', 'home'],
        'label': 'Family & People'
    },
    'animals': {
        'keywords': ['animal', 'dog', 'cat', 'cow', 'goat', 'sheep', 'horse', 'bird', 'fish', 'snake', 'lion', 'elephant', 'monkey', 'chicken', 'duck', 'pig', 'rat', 'insect', 'fly', 'ant'],
        'label': 'Animals'
    },
    'body': {
        'keywords': ['head', 'hand', 'foot', 'eye', 'ear', 'nose', 'mouth', 'tooth', 'tongue', 'arm', 'leg', 'back', 'belly', 'heart', 'blood', 'bone', 'skin', 'hair', 'face', 'neck', 'finger', 'knee'],
        'label': 'Body Parts'
    },
    'colours': {
        'keywords': ['red', 'blue', 'green', 'yellow', 'black', 'white', 'brown', 'grey', 'colour', 'color', 'gold', 'silver'],
        'label': 'Colours'
    },
    'nature': {
        'keywords': ['rain', 'sun', 'moon', 'star', 'sky', 'cloud', 'wind', 'fire', 'water', 'earth', 'stone', 'tree', 'river', 'sea', 'mountain', 'plant', 'leaf', 'flower', 'forest'],
        'label': 'Nature & Weather'
    },
    'numbers': {
        'keywords': ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'hundred', 'thousand', 'number', 'count'],
        'label': 'Numbers & Counting'
    },
    'clothing': {
        'keywords': ['clothe', 'wear', 'dress', 'shoe', 'shirt', 'hat', 'belt', 'coat', 'trouser', 'skirt', 'cloth', 'fabric', 'sandal'],
        'label': 'Clothing'
    },
}

class WordFamiliesGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.theme_vocab = {}
        for theme, config in THEMES.items():
            words = {}
            for w, eng in self.vocab.items():
                e = eng[0] if isinstance(eng, list) else eng
                if e and any(kw in e.lower() for kw in config['keywords']):
                    words[w] = e
            if words:
                self.theme_vocab[theme] = words
        logger.info(f"Word Families loaded {len(self.theme_vocab)} themes")

    def get_themes(self):
        return {k: {'label': v['label'], 'count': len(self.theme_vocab.get(k, {}))} for k, v in THEMES.items() if k in self.theme_vocab}

    def get_question(self, theme=None, difficulty='medium'):
        if not theme or theme not in self.theme_vocab:
            theme = random.choice(list(self.theme_vocab.keys()))
        vocab = self.theme_vocab[theme]
        word = random.choice(list(vocab.keys()))
        english = vocab[word]

        distractors = []
        theme_words = list(vocab.keys())
        random.shuffle(theme_words)
        for w in theme_words:
            if w != word and len(distractors) < 3:
                distractors.append(w)
        if len(distractors) < 3:
            pool = list(self.vocab.keys())
            random.shuffle(pool)
            for w in pool:
                if w != word and w not in distractors and len(distractors) < 3:
                    distractors.append(w)

        options = [word] + distractors[:3]
        random.shuffle(options)

        return {
            'success': True,
            'word': word,
            'english': english,
            'correct_answer': word,
            'options': options,
            'theme': theme,
            'theme_label': THEMES.get(theme, {}).get('label', theme),
            'difficulty': difficulty
        }


_game_instance = None
def get_word_families_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = WordFamiliesGame(vocab_source)
    return _game_instance
