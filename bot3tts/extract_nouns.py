import json
import re

def clean_english(eng):
    """Clean English string for better matching and display"""
    # Remove parenthetical info like "(animal)", "(kind of tree)"
    eng = re.sub(r'\(.*?\)', '', eng)
    # Remove "a", "an", "the" at the start
    eng = re.sub(r'^(a|an|the)\s+', '', eng, flags=re.IGNORECASE)
    # Take first part before comma or semicolon (primary meaning)
    eng = eng.split(',')[0].split(';')[0]
    return eng.strip().lower()

def extract_nouns():
    print("🚀 Starting professional noun extraction from MODEL TRAINER.json...")
    
    with open('MODEL TRAINER.json', 'r', encoding='utf-8') as f:
        data = json.load(f)

    dangme_to_english = data.get('dangme_to_english', {})

    # Use a set of exact keywords for high precision
    mammals = {'aardvark', 'baboon', 'bat', 'buffalo', 'camel', 'cat', 'chimpanzee', 'cow', 'dog', 'donkey', 'elephant', 'fox', 'gazelle', 'giraffe', 'goat', 'hippopotamus', 'horse', 'hyena', 'leopard', 'lion', 'monkey', 'mouse', 'pig', 'rabbit', 'rat', 'sheep', 'squirrel', 'tiger', 'whale', 'zebra'}
    birds = {'bird', 'chicken', 'hen', 'rooster', 'eagle', 'hawk', 'pigeon', 'dove', 'duck', 'goose', 'owl', 'parrot', 'crow', 'vulture', 'ostrich', 'penguin', 'peacock', 'sparrow'}
    reptiles_insects = {'snake', 'lizard', 'crocodile', 'turtle', 'tortoise', 'frog', 'toad', 'fish', 'shark', 'crab', 'spider', 'scorpion', 'bee', 'ant', 'worm', 'fly', 'mosquito', 'butterfly'}
    
    body_parts = {'head', 'eye', 'ear', 'nose', 'mouth', 'tooth', 'teeth', 'tongue', 'neck', 'shoulder', 'arm', 'hand', 'finger', 'chest', 'stomach', 'belly', 'leg', 'foot', 'feet', 'knee', 'back', 'bone', 'blood', 'skin', 'hair', 'face'}
    food_plants = {'food', 'yam', 'cassava', 'maize', 'corn', 'pepper', 'onion', 'tomato', 'oil', 'salt', 'bread', 'meat', 'fruit', 'banana', 'orange', 'mango', 'pineapple', 'tree', 'leaf', 'root', 'seed', 'flower', 'grass', 'bush', 'forest'}
    objects = {'table', 'chair', 'book', 'paper', 'cloth', 'shirt', 'dress', 'trumpet', 'bell', 'gun', 'knife', 'pot', 'cup', 'jug', 'box', 'mat', 'stick', 'lamp', 'fire', 'door', 'window', 'basket', 'bag', 'shoe', 'money'}
    nature = {'river', 'lake', 'stream', 'sea', 'ocean', 'mountain', 'hill', 'stone', 'rock', 'sand', 'dust', 'ground', 'sky', 'sun', 'moon', 'star', 'rain', 'wind', 'house', 'road', 'path'}

    extracted = {
        "animals": {
            "mammals": {},
            "birds": {},
            "others": {}
        },
        "body_parts": {},
        "food_and_drink": {},
        "furniture_and_household_items": {},
        "buildings_and_structures": {},
        "tools_and_weapons": {},
        "plants": {},
        "clothing_and_accessories": {}
    }

    found_count = 0

    for dangme, english_list in dangme_to_english.items():
        if not isinstance(english_list, list) or not english_list: continue
        
        # We only care about entries that are likely nouns
        # Skip sentences, long phrases
        if ' ' in dangme and len(dangme) > 15: continue
        
        for eng_raw in english_list:
            eng = clean_english(eng_raw)
            if not eng or len(eng) < 2: continue
            
            # Avoid matching phrases that contain the word but aren't the word
            # e.g. "house of cards" matches "house" but isn't a house
            eng_words = set(eng.split())
            
            target_cat = None
            
            if eng in mammals: target_cat = extracted["animals"]["mammals"]
            elif eng in birds: target_cat = extracted["animals"]["birds"]
            elif eng in reptiles_insects: target_cat = extracted["animals"]["others"]
            elif eng in body_parts: target_cat = extracted["body_parts"]
            elif eng in food_plants:
                if eng in {'tree', 'leaf', 'root', 'seed', 'flower', 'grass', 'bush', 'forest'}:
                    target_cat = extracted["plants"]
                else:
                    target_cat = extracted["food_and_drink"]
            elif eng in objects:
                if eng in {'table', 'chair', 'cup', 'pot', 'jug', 'box', 'mat', 'lamp'}:
                    target_cat = extracted["furniture_and_household_items"]
                elif eng in {'shirt', 'dress', 'cloth', 'shoe', 'bag'}:
                    target_cat = extracted["clothing_and_accessories"]
                else:
                    target_cat = extracted["tools_and_weapons"]
            elif eng in nature:
                if eng in {'house', 'road', 'path'}:
                    target_cat = extracted["buildings_and_structures"]
                else:
                    # Nature isn't a direct top level in our current extracted structure, 
                    # but we can add it or ignore for now as it's less "concrete" for pictures
                    continue

            if target_cat is not None:
                if eng not in target_cat:
                    target_cat[eng] = []
                if dangme not in target_cat[eng]:
                    target_cat[eng].append(dangme)
                    found_count += 1

    # Save to nouns.json
    with open('nouns.json', 'w', encoding='utf-8') as f:
        json.dump(extracted, f, indent=2, ensure_ascii=False)

    print(f"✅ Successfully extracted {found_count} accurate nouns into nouns.json")

if __name__ == "__main__":
    extract_nouns()
