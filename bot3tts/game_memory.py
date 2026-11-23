import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

class MemoryMatchGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.pairs = []
        for w, eng in self.vocab.items():
            parts = w.strip().split()
            if len(parts) == 1 and 2 <= len(w) <= 20:
                e = eng[0] if isinstance(eng, list) else eng
                if e and len(e) >= 2:
                    self.pairs.append({
                        'dangme': unicodedata.normalize('NFC', w.strip()),
                        'english': e.strip()
                    })
        logger.info(f"Memory Match loaded {len(self.pairs)} pairs")

    def get_board(self, pairs_count=6):
        selected = random.sample(self.pairs, min(pairs_count, len(self.pairs)))
        cards = []
        for i, pair in enumerate(selected):
            cards.append({'id': i, 'type': 'dangme', 'content': pair['dangme'], 'pair_id': i})
            cards.append({'id': i + len(selected), 'type': 'english', 'content': pair['english'], 'pair_id': i})
        random.shuffle(cards)
        return {
            'success': True,
            'cards': cards,
            'total_pairs': len(selected),
            'total_cards': len(cards)
        }


_game_instance = None
def get_memory_match_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = MemoryMatchGame(vocab_source)
    return _game_instance
