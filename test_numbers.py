import json
import sys

# Load the JSON file
try:
    with open('translations_database_fixed.json', 'r', encoding='utf-8') as f:
        data = json.load(f)
except FileNotFoundError:
    print("translations_database_fixed.json not found — try pointing to an existing file:")
    print("  python test_numbers.py MODEL TRAINER.json")
    data = None
except json.JSONDecodeError as e:
    print(f"JSON decode error: {e}")
    data = None

if data is None:
    # Allow specifying an alternative file on the command line
    if len(sys.argv) > 1:
        alt_path = sys.argv[1]
        try:
            with open(alt_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            print(f"Loaded {alt_path}")
        except Exception as e:
            print(f"Could not load {alt_path}: {e}")
            sys.exit(1)
    else:
        sys.exit(1)

# Test various numbers
test_numbers = ['100', '150', '250', '500', '999', '1000', '2500', '5000', '10000', '100000', '1000000']

print("Sample number translations:")
print("-" * 60)
dangme_to_english = data.get('dangme_to_english', {})
for num in test_numbers:
    if num in dangme_to_english:
        print(f"{num:>10}: {dangme_to_english[num]}")
    else:
        print(f"{num:>10}: NOT FOUND")

print("-" * 60)
print(f"Total number entries: {sum(1 for k in dangme_to_english.keys() if k.isdigit())}")
