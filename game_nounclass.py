import random
import logging

logger = logging.getLogger(__name__)

NOUN_CLASSES = {
    'human': {
        'prefixes': ['o', 'a'],
        'examples': {'o-tsu': 'person', 'a-tsu': 'people', 'o-bli': 'man', 'a-bli': 'men', 'o-yo': 'friend', 'a-yo': 'friends'},
        'plural_pattern': 'o- → a-',
        'label': 'Human Nouns (o-/a-)'
    },
    'animate': {
        'prefixes': ['e', 'a'],
        'examples': {'e-kpa': 'dog', 'a-kpa': 'dogs', 'e-nyɔ': 'cow', 'a-nyɔ': 'cows'},
        'plural_pattern': 'e- → a-',
        'label': 'Animate Nouns (e-/a-)'
    },
    'abstract': {
        'prefixes': ['si', 'n'],
        'examples': {'si-mi': 'darkness', 'n-yɛ': 'goodness'},
        'plural_pattern': 'si-/n- (usually no plural)',
        'label': 'Abstract Nouns (si-/n-)'
    },
    'loan': {
        'prefixes': ['la', 'le'],
        'examples': {'la-fa': 'hundred', 'le-mɔ': 'September'},
        'plural_pattern': 'loan words have irregular plurals',
        'label': 'Loan Words (la-/le-)'
    }
}

class NounClassGame:
    def __init__(self, vocab_source):
        logger.info(f"Noun Class game loaded {len(NOUN_CLASSES)} noun classes")

    def get_question(self, difficulty='medium'):
        cls = random.choice(list(NOUN_CLASSES.keys()))
        info = NOUN_CLASSES[cls]
        examples = info['examples']
        word = random.choice(list(examples.keys()))
        meaning = examples[word]

        other_classes = [k for k in NOUN_CLASSES.keys() if k != cls]
        random.shuffle(other_classes)
        distractors = [NOUN_CLASSES[c]['label'] for c in other_classes[:3]]

        options = [info['label']] + distractors[:3]
        random.shuffle(options)

        return {
            'success': True,
            'word': word,
            'english': meaning,
            'correct_answer': info['label'],
            'options': options,
            'plural_pattern': info['plural_pattern'],
            'examples': list(examples.items())[:3],
            'difficulty': difficulty
        }


_game_instance = None
def get_noun_class_game():
    global _game_instance
    if _game_instance is None:
        _game_instance = NounClassGame({})
    return _game_instance
