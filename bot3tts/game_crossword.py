# game_crossword.py - Dangme Crossword Puzzle Game

import random
import logging
from datetime import datetime
import hashlib
from collections import defaultdict

logger = logging.getLogger(__name__)

DIFFICULTY_CONFIG = {
    'easy': {'size': 6, 'min_words': 4, 'word_lengths': [3, 3, 4, 4, 5]},
    'medium': {'size': 8, 'min_words': 6, 'word_lengths': [4, 4, 5, 5, 6, 6, 7]},
    'hard': {'size': 10, 'min_words': 8, 'word_lengths': [5, 5, 6, 6, 7, 7, 8]},
}


class CrosswordGenerator:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.word_cache = {}
        self._prepare_words()

    def _prepare_words(self):
        for dangme, english in self.vocab.items():
            if isinstance(english, list) and english:
                english = english[0]
            elif not isinstance(english, str):
                continue
            dangme = str(dangme).strip().lower() if dangme else ""
            if 3 <= len(dangme) <= 8 and dangme.isalpha():
                self.word_cache[dangme] = english.strip().capitalize()

    def generate(self, difficulty='easy', seed_words=None):
        config = DIFFICULTY_CONFIG.get(difficulty, DIFFICULTY_CONFIG['easy'])
        size = config['size']

        words = self._select_words(config, seed_words)
        if len(words) < config['min_words']:
            words = random.sample(list(self.word_cache.keys()), min(len(self.word_cache), config['min_words'] + 4))

        puzzle = None
        for attempt in range(30):
            puzzle = self._try_build(words, size)
            if puzzle and len(puzzle['words']) >= config['min_words']:
                break

        if not puzzle or len(puzzle.get('words', [])) < 2:
            return None

        clue_num = 1
        clue_map = {}
        word_list = []
        for word_data in puzzle['placements']:
            w = word_data['word']
            r, c, direction = word_data['row'], word_data['col'], word_data['direction']
            key = (r, c)
            if key not in clue_map:
                clue_map[key] = clue_num
                clue_num += 1
            word_list.append({'word': w, 'row': r, 'col': c, 'direction': direction,
                              'clue': self.word_cache.get(w, w.capitalize()),
                              'clue_num': clue_map[key], 'length': len(w)})

        return {
            'size': size,
            'grid': puzzle['grid'],
            'solution': puzzle['solution'],
            'word_count': len(word_list),
            'difficulty': difficulty,
            'words': word_list,
        }

    def _select_words(self, config, seed_words=None):
        size = config['size']
        if seed_words:
            return [w for w in seed_words if w in self.word_cache and len(w) <= size][:12]

        lengths = [l for l in config['word_lengths'] if l <= size]
        random.shuffle(lengths)
        selected = []
        available = list(self.word_cache.keys())
        random.shuffle(available)
        for length in lengths:
            candidates = [w for w in available if len(w) == length and w not in selected]
            if candidates:
                selected.append(random.choice(candidates))
        while len(selected) < config['min_words'] + 2 and available:
            w = random.choice(available)
            if w not in selected and len(w) <= size:
                selected.append(w)
        return selected[:14]

    def _try_build(self, words, size):
        grid = [['#' for _ in range(size)] for _ in range(size)]
        solution = [['#' for _ in range(size)] for _ in range(size)]
        sorted_words = sorted(words, key=len, reverse=True)
        placements = []

        for i, word in enumerate(sorted_words):
            if len(word) > size:
                continue
            if i == 0:
                col = max(0, (size - len(word)) // 2)
                row = size // 2
                if col + len(word) > size:
                    col = size - len(word)
                for j, ch in enumerate(word):
                    grid[row][col + j] = ' '
                    solution[row][col + j] = ch
                placements.append({'word': word, 'row': row, 'col': col, 'direction': 'across'})
                continue

            placed = False
            rev = word[::-1]
            for variant in [word, rev]:
                if placed:
                    break
                for ref_idx, ref in enumerate(placements):
                    if placed:
                        break
                    rw = ref['word']
                    rr, rc, rd = ref['row'], ref['col'], ref['direction']
                    for wi, wch in enumerate(variant):
                        for ri, rch in enumerate(rw):
                            if wch == rch:
                                if rd == 'across':
                                    nr = rr - wi
                                    nc = rc + ri
                                else:
                                    nr = rr + ri
                                    nc = rc - wi
                                if self._can_place_at(grid, solution, size, variant, nr, nc,
                                                       'down' if rd == 'across' else 'across'):
                                    self._do_place(grid, solution, size, variant, nr, nc,
                                                    'down' if rd == 'across' else 'across')
                                    placements.append({'word': variant, 'row': nr, 'col': nc,
                                                        'direction': 'down' if rd == 'across' else 'across'})
                                    placed = True
                                    break
                        if placed:
                            break

            if not placed:
                max_start = max(0, size - len(word))
                for attempt_pos in range(5):
                    col = random.randint(0, max_start)
                    row = random.randint(0, max_start)
                    dir = random.choice(['across', 'down'])
                    if self._can_place_at(grid, solution, size, word, row, col, dir):
                        self._do_place(grid, solution, size, word, row, col, dir)
                        placements.append({'word': word, 'row': row, 'col': col, 'direction': dir})
                        placed = True
                        break

        return {'grid': grid, 'solution': solution, 'words': [p['word'] for p in placements], 'placements': placements}

    def _can_place_at(self, grid, solution, size, word, row, col, direction):
        if not word:
            return False
        wlen = len(word)
        if wlen > size:
            return False
        if direction == 'across':
            if col < 0 or col + wlen > size:
                return False
            for j, ch in enumerate(word):
                r, c = row, col + j
                if r < 0 or r >= size:
                    return False
                existing = solution[r][c]
                if existing != '#' and existing != ch:
                    return False
                if grid[r][c] == '#' and existing == '#':
                    if r > 0 and solution[r - 1][c] != '#':
                        return False
                    if r < size - 1 and solution[r + 1][c] != '#':
                        return False
            if col > 0 and solution[row][col - 1] != '#':
                return False
            if col + wlen < size and solution[row][col + wlen] != '#':
                return False
        else:
            if row < 0 or row + wlen > size:
                return False
            for j, ch in enumerate(word):
                r, c = row + j, col
                if c < 0 or c >= size:
                    return False
                existing = solution[r][c]
                if existing != '#' and existing != ch:
                    return False
                if grid[r][c] == '#' and existing == '#':
                    if c > 0 and solution[r][c - 1] != '#':
                        return False
                    if c < size - 1 and solution[r][c + 1] != '#':
                        return False
            if row > 0 and solution[row - 1][col] != '#':
                return False
            if row + wlen < size and solution[row + wlen][col] != '#':
                return False
        return True

    def _do_place(self, grid, solution, size, word, row, col, direction):
        for j, ch in enumerate(word):
            if direction == 'across':
                r, c = row, col + j
            else:
                r, c = row + j, col
            grid[r][c] = ' '
            solution[r][c] = ch


class PuzzleStore:
    def __init__(self):
        self.puzzles = {}
        self.puzzle_attempts = defaultdict(dict)

    def save(self, puzzle_data):
        raw = f"{puzzle_data['size']}{puzzle_data['word_count']}{datetime.now().isoformat()}{random.random()}"
        puzzle_id = hashlib.md5(raw.encode()).hexdigest()[:8]
        puzzle_data['puzzle_id'] = puzzle_id
        self.puzzles[puzzle_id] = puzzle_data
        return puzzle_id

    def get(self, puzzle_id):
        return self.puzzles.get(puzzle_id)

    def check_answers(self, puzzle_id, filled_grid):
        puzzle = self.puzzles.get(puzzle_id)
        if not puzzle:
            return {'success': False, 'error': 'Puzzle not found'}
        solution = puzzle['solution']
        size = puzzle['size']
        correct = 0
        total = 0
        for r in range(size):
            for c in range(size):
                if solution[r][c] != '#':
                    total += 1
                    if r < len(filled_grid) and c < len(filled_grid[r]):
                        user_ch = filled_grid[r][c].upper()
                        sol_ch = solution[r][c].upper()
                        if user_ch == sol_ch:
                            correct += 1
        score = correct * 10
        pct = round((correct / total * 100) if total > 0 else 0, 1)
        return {
            'success': True,
            'correct': correct,
            'total': total,
            'score': score,
            'percentage': pct,
            'message': f'{correct}/{total} letters correct ({pct}%)'
        }

    def get_hint(self, puzzle_id, row, col):
        puzzle = self.puzzles.get(puzzle_id)
        if not puzzle:
            return {'success': False, 'error': 'Puzzle not found'}
        solution = puzzle['solution']
        size = puzzle['size']
        if row < 0 or row >= size or col < 0 or col >= size:
            return {'success': False, 'error': 'Invalid position'}
        if solution[row][col] == '#':
            return {'success': False, 'error': 'No letter at this position'}
        for w in puzzle.get('words', []):
            if w['direction'] == 'across':
                if w['row'] == row and w['col'] <= col < w['col'] + w['length']:
                    return {'success': True, 'letter': solution[row][col], 'row': row, 'col': col,
                            'word': w['word'], 'clue': w['clue'], 'clue_num': w['clue_num']}
            else:
                if w['col'] == col and w['row'] <= row < w['row'] + w['length']:
                    return {'success': True, 'letter': solution[row][col], 'row': row, 'col': col,
                            'word': w['word'], 'clue': w['clue'], 'clue_num': w['clue_num']}
        return {'success': True, 'letter': solution[row][col], 'row': row, 'col': col}


_generator = None
_store = None


def get_crossword_generator(vocab_source=None):
    global _generator
    if _generator is None and vocab_source is not None:
        _generator = CrosswordGenerator(vocab_source)
    return _generator


def get_puzzle_store():
    global _store
    if _store is None:
        _store = PuzzleStore()
    return _store
