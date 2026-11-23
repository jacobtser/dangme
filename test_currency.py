import sys
import json
sys.path.insert(0, '.')
from game_currency import get_currency_system

cs = get_currency_system()
print("Testing level 1, format numerals:")
result = cs.get_question(level=1, format_type='numerals')
print(json.dumps(result, indent=2, ensure_ascii=True))