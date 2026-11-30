import random
import unicodedata


def _strip_tones(word):
    """Letters without tone marks, for comparing how words look."""
    return "".join(
        ch for ch in unicodedata.normalize("NFD", word.lower()) if not unicodedata.combining(ch)
    )

import logging
import unicodedata
from collections import defaultdict

logger = logging.getLogger(__name__)

class MinimalPairsGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.tonal_families = self._build_tonal_families()
        logger.info(f"Minimal Pairs: {len(self.tonal_families)} tonal families found")

    def _normalize(self, w):
        return unicodedata.normalize('NFC', w.strip().lower())

    def _strip_tones(self, w):
        out = []
        for c in unicodedata.normalize('NFC', w):
            if unicodedata.category(c) != 'Mn':
                out.append(c)
        return ''.join(out)

    def _tonal_profile(self, w):
        profile = []
        for c in unicodedata.normalize('NFC', w):
            if unicodedata.combining(c):
                profile[-1] = (profile[-1][0], c)
            else:
                profile.append((c, ''))
        return tuple(profile)

    def _sound_profile(self, w):
        """Audible profile: a plain vowel and its low-tone (grave) spelling
        sound identical, so both map to the same class."""
        profile = []
        for c in unicodedata.normalize('NFD', w):
            if c == '\u0300':  # combining grave accent
                continue
            if unicodedata.combining(c):
                profile[-1] = (profile[-1][0], c)
            else:
                profile.append((c, ''))
        return tuple(profile)

    def _build_tonal_families(self):
        single_words = []
        for w in self.vocab.keys():
            parts = w.strip().split()
            if len(parts) == 1 and len(w) >= 2:
                single_words.append(self._normalize(w))
        single_words = list(set(single_words))

        families = defaultdict(list)
        for w in single_words:
            root = self._strip_tones(w)
            families[root].append(w)

        result = []
        for root, members in families.items():
            # Collapse spellings that sound alike (plain vs low tone) so a
            # family only contains genuinely distinct sounds.
            by_sound = {}
            for m in sorted(members):
                by_sound.setdefault(self._sound_profile(m), m)
            distinct = list(by_sound.values())
            if len(distinct) >= 2:
                profiles = {}
                for m in distinct:
                    p = self._tonal_profile(m)
                    profiles[p] = m
                if len(profiles) >= 2:
                    result.append({
                        'root': root,
                        'members': list(profiles.values()),
                        'tones': list(profiles.keys()),
                        'english': self.vocab.get(distinct[0], '')
                    })
        result.sort(key=lambda x: -len(x['members']))
        return result

    def get_question(self, difficulty='medium'):
        if not self.tonal_families:
            return self._fallback_question()
        viable = [f for f in self.tonal_families if len(f['members']) >= 2]
        if not viable:
            return self._fallback_question()
        family = random.choice(viable)
        prompt_word = random.choice(family['members'])
        # The learner hears `prompt_word`; the correct answer must be exactly
        # that word. The other family members are the tonal distractors.
        correct_word = prompt_word
        options = family['members'][:4]
        if prompt_word not in options:
            options[-1] = prompt_word
        if len(options) < 4:
            # Families are often a tone pair; add the closest-looking other
            # words so there are always four to choose from.
            base = _strip_tones(prompt_word)
            others = sorted(
                (w for w in self.vocab if len(w.split()) == 1 and w not in options),
                key=lambda w: (
                    -sum(1 for a, b in zip(_strip_tones(w), base) if a == b)
                    + abs(len(_strip_tones(w)) - len(base))
                ),
            )
            sounds = {self._sound_profile(o) for o in options}
            for word in others[:40]:
                if len(options) >= 4:
                    break
                sound = self._sound_profile(word)
                # Skip spellings that sound the same as an option (be / bè).
                if sound not in sounds and word.casefold() not in {o.casefold() for o in options}:
                    options.append(word)
                    sounds.add(sound)
        random.shuffle(options)
        eng = self.vocab.get(prompt_word, '')
        if isinstance(eng, list):
            eng = eng[0] if eng else ''
        return {
            'success': True,
            'prompt_word': prompt_word,
            'correct_answer': correct_word,
            'options': options,
            'description': f"All from root '{family['root']}' — different tone/nasal pattern",
            'english': eng,
            'difficulty': difficulty,
            'family_root': family['root'],
            'all_members': family['members']
        }

    def _fallback_question(self):
        return {'success': False, 'error': 'No tonal families available'}

    def check_answer(self, answer, correct_answer):
        a = self._sound_profile(self._normalize(answer))
        c = self._sound_profile(self._normalize(correct_answer))
        return a == c

_game_instance = None
def get_minimal_pairs_game(vocab_source=None):
    global _game_instance
    if _game_instance is None and vocab_source:
        _game_instance = MinimalPairsGame(vocab_source)
    return _game_instance
