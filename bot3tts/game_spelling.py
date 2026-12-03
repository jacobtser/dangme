import random
import re
import unicodedata
import logging

logger = logging.getLogger(__name__)

PHONICS_HINTS = {
    'a':'a as in father', 'e':'e as in bed', 'ɛ':'ɛ like e in bet, open', 'i':'i as in machine',
    'o':'o as in go', 'ɔ':'ɔ like o in pot, open', 'u':'u as in flute',
    'b':'b as in ball', 'd':'d as in dog', 'f':'f as in fish', 'g':'g as in go',
    'h':'h as in hat', 'j':'j as in jam', 'k':'k as in kite', 'l':'l as in lamp',
    'm':'m as in man', 'n':'n as in nose', 'p':'p as in pot', 'r':'r as in run',
    's':'s as in sun', 't':'t as in top', 'v':'v as in van', 'w':'w as in water',
    'y':'y as in yes', 'z':'z as in zebra', 'ŋ':'ng as in song', 'ts':'ts sound',
    'gb':'gb sound', 'kp':'kp sound', 'ny':'ny sound'
}

def _nfc(s): return unicodedata.normalize('NFC', str(s))
def _base_char(ch):
    ch = unicodedata.normalize('NFD', ch)
    ch = ''.join(c for c in ch if unicodedata.category(c) != 'Mn')
    return ch.lower()

def phonics_for_word(word):
    word = _nfc(word)
    # simple digraph detection
    chars=[]
    i=0
    lower=word.lower()
    while i < len(word):
        two = _base_char(lower[i:i+2]) if i+1 < len(lower) else ''
        if two in ('gb','kp','ny','ts'):
            chars.append(two)
            i += 2
            continue
        chars.append(_base_char(word[i]))
        i += 1
    hints=[]
    seen=set()
    for c in chars:
        if c in PHONICS_HINTS and c not in seen:
            hints.append(f"{c}: {PHONICS_HINTS[c]}")
            seen.add(c)
        if len(hints)>=4:
            break
    return hints

class SpellingBeeGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source or {}
        self.items=[]
        for k,v in self.vocab.items():
            if not isinstance(k,str): continue
            w=_nfc(k.strip())
            if not w or ' ' in w: continue
            if len(w) < 2 or len(w) > 18: continue
            if not re.search(r'[A-Za-zƐƆŊɛɔŋ]', w): continue
            eng = v[0] if isinstance(v,list) and v else v if isinstance(v,str) else ''
            eng = ' '.join(str(eng).split())
            if not eng: continue
            self.items.append({'word': w, 'english': eng, 'has_tone': any(ord(c)>127 for c in w)})
        # prefer words with tone/diacritics as phonics-rich, but include all
        self.items.sort(key=lambda x: (not x['has_tone'], len(x['word'])))
        logger.info("SpellingBee: %d words", len(self.items))

    def get_question(self, difficulty='medium', level=1):
        if not self.items:
            return {'success': False, 'error': 'No words available'}
        try: level=max(1,min(10,int(level)))
        except Exception: level=1
        difficulty=(difficulty or 'medium').lower()
        if difficulty=='easy': lo,hi=2,5
        elif difficulty=='hard': lo,hi=6,18
        else: lo,hi=3,8
        lo=max(2,lo+(level-1)//4); hi=max(lo+1,hi+(level-1)//3)
        pool=[x for x in self.items if lo <= len(_nfc(x['word'])) <= hi]
        if not pool: pool=self.items
        # bias to toned/basic phonics words first for early levels
        if level <= 3:
            toned=[x for x in pool if x['has_tone']]
            if toned: pool=toned + pool[:20]
        item=random.choice(pool)
        word=item['word']
        return {
            'success': True,
            'word': word,
            'english': item['english'],
            'phonics': phonics_for_word(word),
            'length': len(word),
            'difficulty': difficulty,
            'level': level,
            'hint_cost': 1,
        }

    def check_answer(self, answer, correct):
        a=_nfc(answer).strip().casefold()
        b=_nfc(correct).strip().casefold()
        return a==b

_game=None
_src_id=None

def get_spelling_bee_game(vocab_source):
    global _game,_src_id
    sid=id(vocab_source)
    if _game is None or _src_id!=sid:
        _game=SpellingBeeGame(vocab_source)
        _src_id=sid
    return _game
