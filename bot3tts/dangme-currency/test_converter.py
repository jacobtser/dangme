"""Tests for the Dangme Currency Converter core module."""
import sys
from converter import convert, show_all, get_units_list, get_table_data, UNITS, STRING_MULTS

# Unit counts
print(f"Units: {len(UNITS)}")
print(f"String multiples: {len(STRING_MULTS)}")
print(f"Categories: {len(set(u['category'] for u in get_units_list()))}")
print()

# All conversion tests
tests = [
    (1, 'cowry', 'cowry', 1),
    (2, 'age', 'cowry', 4),
    (1, 'meu', 'age', 6),
    (1, 'ta', 'cowry', 20),
    (2, 'taakpoo', 'jet', 1.2),
    (1, 'jet', 'farthing', 1),
    (1, 'farthing', 'penny', 0.25),
    (1, 'penny', 'farthing', 4),
    (12, 'penny', 'shilling', 1),
    (20, 'shilling', 'pound', 1),
    (240, 'penny', 'pound', 1),
    (1, 'pound', 'cedi', 2),
    (1, 'cedi', 'shilling', 10),
    (1, 'twopence', 'penny', 2),
    (1, 'thruppence', 'penny', 3),
    (1, 'sixpence', 'penny', 6),
    (1, 'florin', 'shilling', 2),
    (2.5, 'shilling', 'halfcrown', 1),
    (1, 'kpaany e', 'penny', 1),
    (1, 'kpekpaany', 'twopence', 1),
    (1, 'tre', 'thruppence', 1),
    (1, 'kpaany nyo', 'penny', 0.5),
    (12, 'tre', 'shilling', 3),
    (1, 'shilling', 'cowry', 1920),
    (1, 'pound', 'cowry', 38400),
    (1, 'sixpence', 'shilling', 0.5),
]

failed = 0
for amt, fr, to, exp in tests:
    result = convert(amt, fr, to)
    ok = abs(result - exp) < 0.001
    if not ok:
        print(f"FAIL: {amt} {fr} -> {to}: got {result:.6g}, expected {exp}")
        failed += 1

print(f"Tests: {len(tests)} passed, {failed} failed" if failed == 0
      else f"{len(tests)-failed}/{len(tests)} passed, {failed} FAILED")

# Test show_all
print()
d = show_all(1, 'shilling')
print(f"show_all(1, shilling): {len(d['rows'])} rows, "
      f"{len(d['string_rows'])} string multiples, "
      f"summary keys: {list(d['summary'].keys())}")

# Test table
t = get_table_data()
print(f"table: {len(t['units'])} units, {len(t['string_mults'])} string multiples")

# Test roundtrip: all pairs
print()
all_units = [u['name'] for u in get_units_list()]
errors = 0
for u in all_units:
    for v in all_units:
        if u == v:
            continue
        r = convert(1, u, v)
        r2 = convert(r, v, u)
        if abs(r2 - 1) > 0.0001:
            print(f"ROUNDTRIP FAIL: 1 {u} -> {v} -> {u}: got {r2}")
            errors += 1
print(f"Roundtrip tests: {len(all_units) * (len(all_units)-1)} pairs, {errors} errors")

print()
print("ALL TESTS PASSED" if (failed + errors) == 0 else f"{failed + errors} FAILURES")
