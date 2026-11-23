import sys
import json
sys.path.insert(0, '.')
from game_currency import get_currency_system

cs = get_currency_system()
print("Testing 10 random level 1 questions:")
for i in range(10):
    result = cs.get_question(level=1, format_type='numerals')
    print(f"[{i}] from={result['from_unit']} to={result['to_unit']} amount={result['amount']} correct={result['correct_answer']}")