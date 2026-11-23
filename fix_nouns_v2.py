#!/usr/bin/env python3
"""
Conservative fix: Only extract words from English field that clearly contain
Dangme-specific characters (tone marks, nasal marks, ɔ, ɛ).
"""

import json

DANGME_FILE = 'static/game_images/NOUNS CATEGORIZED/nouns_categorized.json'

# Only these characters definitively indicate Dangme
DANGME_MARKERS = set('áéɛíóɔúàèɛ̀ìòɔ̀ùãẽĩõũɛ̄̄̄̄́̃̀')


def has_dangme_marker(word):
    """Check if a word contains Dangme-specific diacritical marks."""
    return any(c in DANGME_MARKERS for c in word)


def is_english_word(word):
    """Words that look like English (no tone marks, common patterns)."""
    w = word.lower().strip('-')
    # Common English descriptive words that appear before nouns
    english_descriptors = {
        'black', 'white', 'red', 'blue', 'green', 'brown', 'yellow',
        'grey', 'gray', 'pink', 'purple', 'orange', 'gold', 'silver',
        'flat', 'long', 'short', 'tall', 'big', 'small', 'great',
        'common', 'large', 'little', 'greater', 'lesser', 'masked',
        'crested', 'striped', 'spotted', 'pied', 'rose', 'grey',
        'rough', 'smooth', 'sharp', 'soft', 'hard', 'wild',
        'male', 'female', 'young', 'old', 'new', 'fresh',
        'blood', 'rock', 'red', 'black', 'white', 'fire',
        'forest', 'bush', 'river', 'sea', 'lake', 'palm',
        'plantain', 'tsetse', 'planter', 'flat-crown', 'blood-sucking',
        'african', 'atlantic', 'west', 'east', 'niger', 'congo',
        'florida', 'blacknose', 'blacktip', 'blackchin', 'bluestriped',
        'black-fronted', 'black-throated', 'black-shouldered', 'black-casqued',
    }
    return w in english_descriptors


def fix_entry(entry):
    """Fix an entry where Dangme words are in the English field."""
    dangme = entry.get('dangme', '').strip()
    english = entry.get('english', '').strip()
    
    if not english or not dangme:
        return None, None
    
    words = english.split()
    if len(words) < 2:
        return None, None
    
    # Only extract words that clearly have Dangme diacritical marks
    # AND are NOT common English words
    dangme_words = []
    english_start_idx = 0
    
    for i, word in enumerate(words):
        clean_word = word.strip('-').strip("'s")
        if has_dangme_marker(clean_word) and not is_english_word(clean_word):
            dangme_words.append(word)
            english_start_idx = i + 1
        else:
            break
    
    if not dangme_words:
        return None, None
    
    new_english = ' '.join(words[english_start_idx:]).strip()
    
    if not new_english:
        return None, None
    
    # Build new dangme
    new_dangme_parts = [dangme]
    for dw in dangme_words:
        if dw not in dangme:
            new_dangme_parts.append(dw)
    new_dangme = ' '.join(new_dangme_parts)
    
    fixed = dict(entry)
    fixed['dangme'] = new_dangme
    fixed['english'] = new_english
    
    change = f"Extracted '{' '.join(dangme_words)}' from English → Dangme field"
    return fixed, change


def main():
    with open(DANGME_FILE, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    fixes = []
    total_entries = 0
    
    for category, items in data.items():
        for i, entry in enumerate(items):
            total_entries += 1
            fixed, change = fix_entry(entry)
            if fixed:
                fixes.append({
                    'category': category,
                    'index': i,
                    'original': entry,
                    'fixed': fixed,
                    'change': change
                })
    
    # Write report
    with open('fix_nouns_report_v2.txt', 'w', encoding='utf-8') as report:
        report.write(f"Scanned {total_entries} entries across {len(data)} categories\n")
        report.write(f"Found {len(fixes)} entries that need fixing\n\n")
        
        for fix in fixes:
            report.write(f"Category: {fix['category']}\n")
            report.write(f"  BEFORE: dangme={fix['original']['dangme']!r}, english={fix['original']['english']!r}\n")
            report.write(f"  AFTER:  dangme={fix['fixed']['dangme']!r}, english={fix['fixed']['english']!r}\n")
            report.write(f"  Change: {fix['change']}\n\n")
    
    print(f"Scanned {total_entries} entries, found {len(fixes)} fixes")
    print("Report written to fix_nouns_report_v2.txt")
    
    # Apply fixes
    for fix in fixes:
        data[fix['category']][fix['index']] = fix['fixed']
    
    with open(DANGME_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    
    print(f"Applied {len(fixes)} fixes successfully!")


if __name__ == '__main__':
    main()
