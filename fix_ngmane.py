import json

with open('static/game_images/NOUNS CATEGORIZED/nouns_categorized.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

for category, items in data.items():
    for i, entry in enumerate(items):
        if entry.get('english') == 'ngm\u0101ne large fly':
            entry['dangme'] = entry['dangme'] + ' ngm\u0101ne'
            entry['english'] = 'large fly'

with open('static/game_images/NOUNS CATEGORIZED/nouns_categorized.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

print('Fixed ngm\u0101ne entry')
