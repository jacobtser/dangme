import sys
sys.path.insert(0, '.')
from game_currency import get_currency_system
import json

cs = get_currency_system()
print("Testing a few samples:")
for level in [1,2,3,4,5,6]:
    for fmt in ['numerals', 'words']:
        r = cs.get_question(level=level, format_type=fmt)
        print(json.dumps({
            'level': level,
            'format': fmt,
            'question': r.get('question'),
            'options': r['options'],
            'correct': r['correct_answer'],
            'from': r.get('from_unit'),
            'to': r.get('to_unit')
        }, ensure_ascii=False))