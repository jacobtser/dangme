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

    def generate_board(self, size=4):
        if size not in (4, 5):
            size = 4
        for _ in range(10):
            board = [[random.choice(LETTER_DISTRIBUTION) for _ in range(size)] for _ in range(size)]
            found = self._solve(board, size)
            if len(found) >= 3:
                return {
                    'grid': board,
                    'size': size,
                    'possible_words': list(found)[:50],
                    'possible_count': len(found)
                }
        board = [[random.choice(LETTER_DISTRIBUTION) for _ in range(size)] for _ in range(size)]
        found = self._solve(board, size)
        return {
            'grid': board,
            'size': size,
            'possible_words': list(found)[:50],
            'possible_count': len(found)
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
