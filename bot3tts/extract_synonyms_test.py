
import json
from collections import defaultdict

def extract_synonyms(json_path):
    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    # Map english -> list of dangme words
    eng_to_dangme = defaultdict(set)
    
    # Assuming the dict format seen earlier: "dangme_to_english": {"word": ["t1", "t2"]}
    if 'dangme_to_english' in data:
        source = data['dangme_to_english']
    else:
        source = data
        
    for dangme, translations in source.items():
        if isinstance(translations, str):
            translations = [translations]
        for eng in translations:
            eng_to_dangme[eng.lower().strip()].add(dangme)
            
    # Build synonyms dictionary: dangme -> set of other dangme words sharing an english meaning
    synonyms = defaultdict(set)
    for eng, dangme_set in eng_to_dangme.items():
        if len(dangme_set) > 1:
            for word in dangme_set:
                others = dangme_set - {word}
                synonyms[word].update(others)
                
    return synonyms

if __name__ == "__main__":
    syns = extract_synonyms('MODEL TRAINER.json')
    print(f"Found {len(syns)} words with synonyms.")
    # Show first 10
    for i, (word, s_list) in enumerate(syns.items()):
        if i >= 10: break
        print(f"Word: {word}, Synonyms: {list(s_list)[:5]}")
