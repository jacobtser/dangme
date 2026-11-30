"""
Categorized Picture & Names Game Module
Uses the NOUNS CATEGORIZED dataset: static/game_images/NOUNS CATEGORIZED
Images are named {dangme}_{english}.jpg inside per-category folders.
"""

import json
import logging
import os
import random
from collections import Counter
import unicodedata
import urllib.parse
from pathlib import Path

logger = logging.getLogger(__name__)

BASE_DIR = 'static/game_images/NOUNS CATEGORIZED'
MASTER_FILE = 'nouns_categorized.json'

CATEGORY_FOLDERS = {
    'ANIMALS (MAMMALS)': 'animals_mammals',
    'BIRDS': 'birds',
    'BODY PARTS': 'body_parts',
    'DISEASES AND MEDICAL CONDITIONS': 'diseases_and_medical_conditions',
    'FISHES AND SEA CREATURES': 'fishes_and_sea_creatures',
    'FOOD AND DRINK': 'food_and_drink',
    'INSECTS AND ARACHNIDS': 'insects_and_arachnids',
    'NATURE AND ELEMENTS': 'nature_and_elements',
    'OBJECTS AND TOOLS': 'objects_and_tools',
    'OTHER': 'other',
    'PEOPLE AND ROLES': 'people_and_roles',
    'PLACES AND BUILDINGS': 'places_and_buildings',
    'PLANTS': 'plants_and_fruits',
    'REPTILES AND AMPHIBIANS': 'reptiles_and_amphibians',
}

CATEGORY_DISPLAY_LABELS = {
    'ANIMALS (MAMMALS)': 'Animals (Mammals)',
    'BIRDS': 'Birds',
    'BODY PARTS': 'Body Parts',
    'DISEASES AND MEDICAL CONDITIONS': 'Diseases & Medical Conditions',
    'FISHES AND SEA CREATURES': 'Fish & Sea Creatures',
    'FOOD AND DRINK': 'Food & Drink',
    'INSECTS AND ARACHNIDS': 'Insects & Small Creatures',
    'NATURE AND ELEMENTS': 'Nature & Elements',
    'OBJECTS AND TOOLS': 'Objects & Tools',
    'OTHER': 'Other',
    'PEOPLE AND ROLES': 'People & Roles',
    'PLACES AND BUILDINGS': 'Places & Buildings',
    'PLANTS': 'Plants & Fruits',
    'REPTILES AND AMPHIBIANS': 'Reptiles & Amphibians',
}

# Dangme names for each shelf. These are editorial labels drawn from the
# dictionary forms in the corpus (for example lohué = animal, nihi = people,
# wehi = houses). Learners can suggest a dialect variant from the picture view.
CATEGORY_DANGME_LABELS = {
    'animals_mammals': 'Lohuehi',
    'birds': 'Lohwɛbi',
    'body_parts': 'Hɛ mi níhi',
    'diseases_and_medical_conditions': 'Hiɔhi',
    'fishes_and_sea_creatures': 'Lohi',
    'food_and_drink': 'Nĩ́ kɛ Nṹ',
    'insects_and_arachnids': 'Kpɛkpɛɛ',
    'nature_and_elements': 'Adɛbɔ',
    'objects_and_tools': 'Nítsumi níhi',
    'other': 'Ní kpahi',
    'people_and_roles': 'Nihi',
    'places_and_buildings': 'Hehi kɛ Wehi',
    'plants_and_fruits': 'Tsohi kɛ Yiblii',
    'reptiles_and_amphibians': 'Amiimɛ',
}

CATEGORY_EMOJIS = {
    'animals_mammals': '🦁',
    'birds': '🦜',
    'body_parts': '🖐️',
    'diseases_and_medical_conditions': '🏥',
    'fishes_and_sea_creatures': '🐠',
    'food_and_drink': '🍞',
    'insects_and_arachnids': '🦋',
    'nature_and_elements': '🌙',
    'objects_and_tools': '🔧',
    'other': '📦',
    'people_and_roles': '🧑‍🌾',
    'places_and_buildings': '🏠',
    'plants_and_fruits': '🌿',
    'reptiles_and_amphibians': '🦎',
}

CATEGORY_COLORS = {
    'animals_mammals': '#e67e22',
    'birds': '#16a085',
    'body_parts': '#e74c3c',
    'diseases_and_medical_conditions': '#c0392b',
    'fishes_and_sea_creatures': '#2980b9',
    'food_and_drink': '#f39c12',
    'insects_and_arachnids': '#27ae60',
    'nature_and_elements': '#8e44ad',
    'objects_and_tools': '#7f8c8d',
    'other': '#95a5a6',
    'people_and_roles': '#d35400',
    'places_and_buildings': '#2c3e50',
    'plants_and_fruits': '#2ecc71',
    'reptiles_and_amphibians': '#1e8449',
}


def strip_diacritics(text):
    nfkd = unicodedata.normalize('NFKD', text)
    return ''.join(c for c in nfkd if not unicodedata.combining(c))


def normalize(text):
    t = text.lower().strip()
    t = t.replace(' ', '_')
    t = t.replace("'", '')
    for ch in '.,;:!?"()[]/\\':
        t = t.replace(ch, '')
    return t


def variant_set(text):
    n = normalize(text)
    return {n, strip_diacritics(n), n.replace('_', ' '),
            strip_diacritics(text.lower().strip()).replace(' ', '_')}


class CategorizedPictureGame:
    """Manages the categorized noun image dataset and game logic."""

    def __init__(self, base_dir=None):
        self.base_dir = Path(base_dir or BASE_DIR)
        self.categories = []
        self.entries = {}
        self.all_entries = []
        self.entry_by_key = {}
        self._load()

    def _load(self):
        master_path = self.base_dir / MASTER_FILE
        if not master_path.exists():
            logger.error(f"Picture game: master file not found: {master_path}")
            return
        with open(master_path, encoding='utf-8') as f:
            data = json.load(f)

        for label, items in data.items():
            folder_name = CATEGORY_FOLDERS.get(label)
            if not folder_name:
                logger.warning(f"Picture game: no folder mapping for '{label}', skipping")
                continue
            folder = self.base_dir / folder_name
            files = [p.name for p in folder.glob('*.jpg')] if folder.exists() else []
            file_variants = [(fn, variant_set(fn.rsplit('.', 1)[0])) for fn in files]

            playable = []
            seen_pairs = set()
            for entry in items:
                d = (entry.get('dangme') or '').strip()
                e = (entry.get('english') or '').strip()
                if not d or not e:
                    continue
                pair = (d.lower(), e.lower())
                if pair in seen_pairs:
                    continue
                seen_pairs.add(pair)
                fn = self._match_image(file_variants, d, e)
                if fn:
                    playable.append({'dangme': d, 'english': e, 'file': fn})

            key = self._slugify(label)
            display_label = CATEGORY_DISPLAY_LABELS.get(label, label)
            dangme_label = CATEGORY_DANGME_LABELS.get(folder_name, '')
            cat = {
                'key': key,
                'label': display_label,
                'dangme': dangme_label,
                'count': len(playable),
                'folder': folder_name,
                'emoji': CATEGORY_EMOJIS.get(folder_name, '🖼️'),
                'color': CATEGORY_COLORS.get(folder_name, '#95a5a6'),
            }
            self.categories.append(cat)

            for it in playable:
                it['category_key'] = key
                it['category_label'] = display_label
                it['category_dangme'] = dangme_label
                it['category_folder'] = folder_name
                it['key'] = f"{it['dangme']}|{it['english']}|{key}"
                self.entry_by_key[it['key']] = it
            self.entries[key] = playable
            self.all_entries.extend(playable)

        logger.info(f"🎨 Picture game: {len(self.categories)} categories, "
                    f"{len(self.all_entries)} playable nouns")

    @staticmethod
    def _slugify(label):
        return label.lower().replace(' ', '_').replace('(', '').replace(')', '')

    @staticmethod
    def _match_image(file_variants, dangme, english):
        d_var = variant_set(dangme)
        e_var = variant_set(english)
        best_fn = None
        best_score = 0
        for fn, fvar in file_variants:
            d_score = 0
            e_score = 0
            exact_score = 0
            for f in fvar:
                for d in d_var:
                    if f == d:
                        d_score = max(d_score, 70)
                    elif f.startswith(d + '_') or f.startswith(d + ' '):
                        d_score = max(d_score, 65)
                    elif f.startswith(d):
                        d_score = max(d_score, 60)
                for e in e_var:
                    if f == e:
                        e_score = max(e_score, 40)
                    elif f.endswith('_' + e) or f.endswith(' ' + e):
                        e_score = max(e_score, 55)
                for d in d_var:
                    for e in e_var:
                        if f == f"{d}_{e}" or f == f"{d} {e}":
                            exact_score = max(exact_score, 100)
                        elif f == f"{e}_{d}" or f == f"{e} {d}":
                            exact_score = max(exact_score, 95)
            # A file that matches both halves of the label is a much stronger
            # signal than one that only starts with a shared Dangme word. This
            # matters for homonyms such as gbōōlue (three shark names).
            # Partial matches cap at 99 so an exact "{dangme}_{english}" file
            # always beats a longer name that merely starts and ends the same
            # way (jatá_lion.jpg vs jatá_west_african_lion.jpg). Without the
            # cap both score 100 and the winner depends on directory order.
            score = max(exact_score, min(99, d_score + e_score))
            if score > best_score:
                best_score = score
                best_fn = fn
        return best_fn if best_score >= 55 else None

    def image_url_for(self, entry):
        rel = f"{entry['category_folder']}/{entry['file']}"
        return f"/static/game_images/NOUNS CATEGORIZED/{urllib.parse.quote(rel)}"

    def get_categories(self):
        result = []
        for cat in self.categories:
            sample = self.entries.get(cat['key'], [{}])[0] if self.entries.get(cat['key']) else {}
            result.append({
                'key': cat['key'],
                'label': cat['label'],
                'dangme': cat.get('dangme', ''),
                'count': cat['count'],
                'emoji': cat['emoji'],
                'color': cat['color'],
                'image_url': self.image_url_for(sample) if sample else None,
            })
        return result

    def get_all_nouns(self):
        return [{
            'dangme': e['dangme'],
            'english': e['english'],
            'category': e['category_label'],
            'category_dangme': e.get('category_dangme', ''),
            'category_key': e['category_key'],
            'key': e['key'],
            'image_url': self.image_url_for(e),
        } for e in self.all_entries]

    def _build_pool(self, categories=None, include=None):
        if include:
            pool = [e for e in self.all_entries if e['key'] in include]
        elif categories and categories not in ('all', ['all']):
            if isinstance(categories, str):
                categories = categories.split(',')
            pool = []
            for c in categories:
                pool.extend(self.entries.get(c, []))
        else:
            pool = list(self.all_entries)
        return pool

    def get_question(self, categories=None, mode='p2w', include=None, exclude=None):
        pool = self._build_pool(categories, include)
        pool = [e for e in pool if e.get('file')]
        if not pool:
            return {'success': False, 'error': 'No playable nouns in this selection'}

        if exclude:
            seen = set(exclude)
            fresh = [e for e in pool if e['key'] not in seen]
            if fresh:
                pool = fresh

        # Prefer a target with at least two same-category neighbours so the
        # question can offer real distractors without crossing categories.
        per_category = Counter(e['category_key'] for e in pool)
        with_neighbours = [e for e in pool if per_category[e['category_key']] >= 3]
        target = random.choice(with_neighbours or pool)

        category_pool = [e for e in pool if e['category_key'] == target['category_key']]
        preferred = [e for e in category_pool if e['key'] != target['key']]
        if len(preferred) >= 2:
            pool = category_pool

        if mode == 'w2p':
            distractors = self._pick_distractor_entries(pool, target, 3, exclude)
            opts = distractors + [target]
            random.shuffle(opts)
            return {
                'success': True,
                'mode': 'w2p',
                'dangme': target['dangme'],
                'english': target['english'],
                'category': target['category_label'],
                'category_key': target['category_key'],
                'options': [{
                    'english': o['english'],
                    'image_url': self.image_url_for(o),
                    'dangme': o['dangme'],
                } for o in opts],
                'correct_index': next(i for i, o in enumerate(opts) if o['key'] == target['key']),
                'exclude_key': target['key'],
                'distractor_keys': [d['key'] for d in distractors],
            }

        distractor_entries = self._pick_distractor_entries(pool, target, 3, exclude)
        distractor_words = [e['dangme'] for e in distractor_entries]
        seen_opts = set(w.lower() for w in distractor_words)
        if target['dangme'].lower() in seen_opts:
            distractor_words = [w for w in distractor_words if w.lower() != target['dangme'].lower()]
        options = distractor_words + [target['dangme']]
        # No cross-category fill: if the category is small, the round simply
        # offers fewer choices.
        # De-duplicate spellings while preserving the correct answer.
        deduped = []
        for word in options:
            if word.lower() not in {w.lower() for w in deduped}:
                deduped.append(word)
        if target['dangme'] not in deduped:
            deduped.append(target['dangme'])
        options = deduped
        random.shuffle(options)
        return {
            'success': True,
            'mode': 'p2w',
            'dangme': target['dangme'],
            'english': target['english'],
            'category': target['category_label'],
            'category_key': target['category_key'],
            'image_url': self.image_url_for(target),
            'options': options,
            'correct_index': options.index(target['dangme']),
            'exclude_key': target['key'],
            'distractor_keys': [d['key'] for d in distractor_entries],
        }

    @staticmethod
    def _score_similar(a, b):
        """Confusability score 0-100 between two words (higher = harder to tell apart)."""
        if not a or not b:
            return 0
        a = a.lower().strip()
        b = b.lower().strip()
        score = 0
        if a[0] == b[0]:
            score += 35
        if a[:2] == b[:2]:
            score += 25
        diff = abs(len(a) - len(b))
        if diff == 0:
            score += 20
        elif diff == 1:
            score += 12
        elif diff == 2:
            score += 6
        common = sum(1 for ca, cb in zip(a, b) if ca == cb)
        score += min(18, common * 2)
        return score

    def _pick_confusable(self, candidates, target, count, avoid_keys=None):
        """Weighted-random pick of `count` distinct same-category entries, biased
        toward words that look/sound like the target (hard choice) while still
        rotating through the category instead of reusing the same set."""
        excluded = set(avoid_keys or [])
        pool = [e for e in candidates if e['key'] not in excluded]
        if len(pool) < count:
            pool = candidates
        weights = []
        for e in pool:
            s = max(self._score_similar(e['dangme'], target['dangme']),
                    self._score_similar(e['english'], target['english']))
            weights.append(1 + s)
        chosen = []
        seen_words = set()
        remaining = list(zip(pool, weights))
        while len(chosen) < count and remaining:
            total = sum(w for _, w in remaining)
            r = random.uniform(0, total)
            acc = 0
            idx = 0
            for i, (e, w) in enumerate(remaining):
                acc += w
                if r <= acc:
                    idx = i
                    break
            e, w = remaining.pop(idx)
            if e['dangme'].lower() in seen_words:
                continue
            seen_words.add(e['dangme'].lower())
            chosen.append(e)
        return chosen

    @staticmethod
    def _meaning(entry):
        return (entry.get('english') or '').strip().casefold()

    def _names_for(self, meaning):
        """All Dangme spellings the picture library uses for one thing."""
        if not hasattr(self, '_names_by_meaning'):
            names = {}
            for entries in self.entries.values():
                for e in entries:
                    names.setdefault(self._meaning(e), set()).add((e.get('dangme') or '').strip().casefold())
            self._names_by_meaning = names
        return self._names_by_meaning.get(meaning, set())

    def _pick_distractor_entries(self, pool, target, count, avoid_keys=None):
        """Wrong answers: other things from the same category, never another
        (dialect) name for the target itself, and each a different thing.

        A bird question offers bird answers first; only when a category is too
        small are the remaining choices taken from the rest of the library, so
        every round still has four options.
        """
        excluded = set(avoid_keys or [])
        meaning = self._meaning(target)

        spelling = (target.get('dangme') or '').strip().casefold()
        # Every Dangme name the library has for the target thing: none of them
        # may appear as a "wrong" answer, even when it also names something else.
        target_names = self._names_for(meaning) | {spelling}

        def usable(entries):
            by_meaning, spellings = {}, set(target_names)
            for e in entries:
                m = self._meaning(e)
                d = (e.get('dangme') or '').strip().casefold()
                # Not the same thing, and not the same Dangme word used for a
                # related thing (one name can cover several species).
                if e['key'] == target['key'] or m == meaning or not m or d in spellings:
                    continue
                if m in by_meaning:
                    continue  # one name per thing
                by_meaning[m] = e
                spellings.add(d)
            return list(by_meaning.values())

        same_cat = usable(e for e in pool if e['category_key'] == target['category_key'])
        chosen = self._pick_confusable(same_cat, target, count, excluded) if same_cat else []
        if len(chosen) < count:
            taken = {self._meaning(e) for e in chosen} | {meaning}
            taken_spellings = {(e.get('dangme') or '').strip().casefold() for e in chosen} | target_names
            library = [e for entries in self.entries.values() for e in entries if e.get('file')]
            rest = [
                e for e in usable(library)
                if self._meaning(e) not in taken
                and (e.get('dangme') or '').strip().casefold() not in taken_spellings
            ]
            random.shuffle(rest)
            chosen += rest[: count - len(chosen)]
        return chosen


_picture_game = None


def get_picture_game():
    global _picture_game
    if _picture_game is None:
        _picture_game = CategorizedPictureGame()
    return _picture_game
