import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

LETTER_DISTRIBUTION = (
    ['á', 'é', 'í', 'ó', 'ú', 'ɛ́', 'ɔ́'] * 6 +
    ['ā', 'ē', 'ī', 'ō', 'ū', 'ɛ̄', 'ɔ̄'] * 5 +
    ['ã', 'ĩ', 'ũ', 'ɛ̃', 'ɔ̃'] * 4 +
    ['b', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'y', 'z'] * 3 +
    ['ã́', 'ĩ́', 'ṹ', 'ɛ̃́', 'ɔ̃́'] * 2 +
    ['ã̄', 'ĩ̄', 'ũ̄', 'ɛ̃̄', 'ɔ̃̄'] * 2 +
    ['gb', 'kp', 'ts', 'ny', 'ŋm'] * 2 +
    ['à', 'è', 'ì', 'ò', 'ù', 'ɛ̀', 'ɔ̀'] * 1 +
    ['Ɔ', 'Ɛ'] * 1
)

class DangmeBoggle:
    def __init__(self, translations):
        self.translations = translations
        self.word_list = self._build_word_list()
        logger.info(f"Boggle: {len(self.word_list)} valid words loaded")

    def _build_word_list(self):
        words = set()
        for dangme in self.translations.keys():
            if not dangme:
                continue
            parts = dangme.strip().split()
            if len(parts) == 1:
                word = unicodedata.normalize('NFC', parts[0].lower())
                if len(word) >= 3:
                    words.add(word)
        return sorted(words)

    @staticmethod
    def _clusters(word):
        """A word as board tiles: each letter with its tone marks."""
        tiles = []
        for ch in unicodedata.normalize('NFD', word):
            if tiles and unicodedata.combining(ch):
                tiles[-1] += ch
            else:
                tiles.append(ch)
        return [unicodedata.normalize('NFC', t) for t in tiles]

    def _plant(self, board, size, tiles):
        """Lay one word along a path of touching cells; True when it fits."""
        cells = [(r, c) for r in range(size) for c in range(size)]
        random.shuffle(cells)

        def walk(index, r, c, used):
            current = board[r][c]
            if current is not None and current != tiles[index]:
                return None
            if index == len(tiles) - 1:
                return [(r, c)]
            steps = [(r + dr, c + dc) for dr in (-1, 0, 1) for dc in (-1, 0, 1) if dr or dc]
            random.shuffle(steps)
            for nr, nc in steps:
                if 0 <= nr < size and 0 <= nc < size and (nr, nc) not in used:
                    rest = walk(index + 1, nr, nc, used | {(nr, nc)})
                    if rest:
                        return [(r, c)] + rest
            return None

        for r, c in cells:
            path = walk(0, r, c, {(r, c)})
            if path:
                for (pr, pc), tile in zip(path, tiles):
                    board[pr][pc] = tile
                return True
        return False

    def generate_board(self, size=4):
        """A board with three or four real words hidden in it, different each time."""
        if size not in (4, 5):
            size = 4
        candidates = [w for w in self.word_list if 3 <= len(self._clusters(w)) <= size + 2]
        for _ in range(12):
            board = [[None] * size for _ in range(size)]
            planted = []
            for word in random.sample(candidates, min(len(candidates), 12)):
                if len(planted) >= (4 if size == 5 else 3):
                    break
                trial = [row[:] for row in board]
                if self._plant(trial, size, self._clusters(word)):
                    board = trial
                    planted.append(word)
            # Fill the gaps with letters from the planted words, so near-misses
            # look like Dangme rather than random symbols.
            pool = [t for w in planted for t in self._clusters(w)] or list(LETTER_DISTRIBUTION)
            for r in range(size):
                for c in range(size):
                    if board[r][c] is None:
                        board[r][c] = random.choice(pool + list(LETTER_DISTRIBUTION)[:30])
            found = self._solve(board, size)
            if len(found) >= 3:
                break
        return {
            'grid': board,
            'size': size,
            'possible_words': sorted(found)[:50],
            'possible_count': len(found),
        }

    def _solve(self, board, size):
        found = set()
        word_set = set(self.word_list)
        prefixes = set()
        for w in word_set:
            for i in range(1, len(w) + 1):
                prefixes.add(w[:i])

        def dfs(r, c, path_str, visited):
            if path_str in word_set and len(path_str) >= 3:
                found.add(path_str)
            if len(path_str) >= 8 or path_str not in prefixes:
                return
            for dr in [-1, 0, 1]:
                for dc in [-1, 0, 1]:
                    if dr == 0 and dc == 0:
                        continue
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < size and 0 <= nc < size and (nr, nc) not in visited:
                        visited.add((nr, nc))
                        dfs(nr, nc, path_str + unicodedata.normalize('NFC', board[nr][nc].lower()), visited)
                        visited.remove((nr, nc))

        for r in range(size):
            for c in range(size):
                dfs(r, c, unicodedata.normalize('NFC', board[r][c].lower()), {(r, c)})
        return found

    def check_word(self, word, board_grid=None):
        w = unicodedata.normalize('NFC', word.strip().lower())
        return w in self.word_list

    def get_word_score(self, word):
        length = len(word)
        if length < 3:
            return 0
        if length <= 4:
            return length
        if length <= 6:
            return length + 2
        return length + 5

_boggle_instances = {}

def get_boggle_game(translations):
    key = str(id(translations))
    if key not in _boggle_instances:
        _boggle_instances[key] = DangmeBoggle(translations)
    return _boggle_instances[key]
