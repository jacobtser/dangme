import sys
sys.path.insert(0, '.')
from game_currency import get_currency_system
import math

cs = get_currency_system()
issues = []
for level in range(1, 7):
    for fmt in ['numerals', 'words']:
        for i in range(100):
            res = cs.get_question(level=level, format_type=fmt)
            if not res['success']:
                issues.append(f'Not success: level={level} fmt={fmt} i={i} res={res}')
            # check types
            if not isinstance(res['amount'], (int, float)):
                issues.append(f'amount not number: level={level} fmt={fmt} i={i} amount={res["amount"]}')
            if not isinstance(res['correct_answer'], str):
                issues.append(f'correct_answer not string: level={level} fmt={fmt} i={i} ans={res["correct_answer"]}')
            # check that correct_answer matches format
            if fmt == 'numerals':
                try:
                    val = float(res['correct_answer'])
                except:
                    issues.append(f'correct_answer not numeric: level={level} fmt={fmt} i={i} ans={res["correct_answer"]}')
            # check options length
            if len(res['options']) != 4:
                issues.append(f'options length not 4: level={level} fmt={fmt} i={i} len={len(res["options"])}')
            # check that correct_answer is in options
            if res['correct_answer'] not in res['options']:
                issues.append(f'correct_answer not in options: level={level} fmt={fmt} i={i} ans={res["correct_answer"]} opts={res["options"]}')
            # check that amount is numeric and finite
            if not (isinstance(res['amount'], (int, float)) and math.isfinite(res['amount'])):
                issues.append(f'amount not finite: level={level} fmt={fmt} i={i} amount={res["amount"]}')
            # check that from_unit and to_unit are strings
            if not isinstance(res.get('from_unit'), str):
                issues.append(f'from_unit not string: level={level} fmt={fmt} i={i} from={res.get("from_unit")}')
            if not isinstance(res.get('to_unit'), str):
                issues.append(f'to_unit not string: level={level} fmt={fmt} i={i} to={res.get("to_unit")}')
            # optional: check that from_unit and to_unit are in factors
            if res.get('from_unit') not in cs.factors:
                issues.append(f'from_unit not in factors: level={level} fmt={fmt} i={i} from={res.get("from_unit")}')
            if res.get('to_unit') not in cs.factors:
                issues.append(f'to_unit not in factors: level={level} fmt={fmt} i={i} to={res.get("to_unit")}')
if issues:
    print(f'Found {len(issues)} issues:')
    for issue in issues[:10]:
        print(issue)
else:
    print('No issues found in 600 samples.')