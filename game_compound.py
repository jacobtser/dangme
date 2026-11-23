import random
import logging
import re
import unicodedata

logger = logging.getLogger(__name__)

# Common Dangme prefixes, roots, and suffixes for compounding
PREFIXES = {
    'he': 'causative/make',
    'ke': 'with/and',
    'ha': 'give',
    'wo': 'put/place',
    'wɔ': 'put/place',
    'tsu': 'send',
    'kpa': 'cut/break',
    'nyɛ': 'can/able',
}

SUFFIXES = {
    'li': 'nominalizer',
    'mi': 'locative/in',
    'mɛ': 'them/plural',
    'mo': 'person',
    'lo': 'agent',
}

ROOTS = {
    'ye': 'eat',
    'he': 'buy,price',
    'nu': 'hear,water',
    'kɛ': 'and,with',
    'ba': 'come',
    'ho': 'go',
    'tsu': 'house',
    'mi': 'inside',
    'si': 'ground,down',
    'ma': 'town,village',
    'to': 'father',
    'nye': 'mother',
    'bi': 'child,son',
    'yo': 'friend',
    'wa': 'our',
    'la': 'fire',
    'ngma': 'write',
    'kane': 'read,learn',
    'wie': 'say,speak',
    'saa': 'good',
    'fɛ': 'bad',
    'sumo': 'love',
    'ngme': 'God',
    'yi': 'go',
}

class CompoundWordBuilder:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.compounds = self._extract_compounds()
        logger.info(f"Compound Builder extracted {len(self.compounds)} compound words")

    def _extract_compounds(self):
        compounds = []
        for w in self.vocab.keys():
            parts = w.strip().split()
            if len(parts) == 1 and len(w) >= 4:
                w_norm = unicodedata.normalize('NFC', w.strip().lower())
                for root, meaning in ROOTS.items():
                    if w_norm.startswith(root) and len(w_norm) > len(root) + 1:
                        suffix = w_norm[len(root):]
                        eng = self.vocab.get(w, '')
                        if isinstance(eng, list):
                            eng = eng[0] if eng else ''
                        compounds.append({
                            'word': w,
                            'root': root,
                            'root_meaning': meaning,
                            'affix': suffix,
                            'english': eng
                        })
                        break
                    elif w_norm.endswith(root) and len(w_norm) > len(root) + 1:
                        prefix = w_norm[:-len(root)]
                        eng = self.vocab.get(w, '')
                        if isinstance(eng, list):
                            eng = eng[0] if eng else ''
                        compounds.append({
                            'word': w,
                            'prefix': prefix,
                            'root': root,
                            'root_meaning': meaning,
                            'english': eng
                        })
                        break
        return compounds

    def get_question(self, difficulty='medium'):
        if not self.compounds:
            return {'success': False, 'error': 'No compound words available'}

        compound = random.choice(self.compounds)
        word = compound['word']
        root = compound.get('root', '')
        root_meaning = compound.get('root_meaning', '')
        affix = compound.get('affix', compound.get('prefix', ''))
        is_prefix = 'affix' in compound and word.startswith(root)

        question = f"'{word}' contains the root '{root}' ({root_meaning})"
        if is_prefix:
            question += f" + suffix '{affix}'"
        else:
            question += f" with prefix '{affix}'"

        distractors = []
        compound_pool = [c['word'] for c in self.compounds if c['word'] != word]
        random.shuffle(compound_pool)
        for w in compound_pool:
            if len(distractors) < 3:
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
            'correct_answer': word,
            'options': options,
            'question': question,
            'root': root,
            'affix': affix,
            'english': compound['english'],
            'root_meaning': root_meaning,
            'difficulty': difficulty
        }


_game_instance = None
def get_compound_builder_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = CompoundWordBuilder(vocab_source)
    return _game_instance
