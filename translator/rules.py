import json
import re
from collections import defaultdict, Counter, OrderedDict
from difflib import get_close_matches
import os
import hashlib
from typing import Dict, List, Tuple, Optional, Set, Union

class DangmeRuleTranslator:
    def __init__(self, database_path='MODEL TRAINER.json'):
        self.database_path = database_path
        self.translations = {
            'dangme_to_english': {},
            'english_to_dangme': {}
        }
        self.syntax_patterns = []
        self.parts_of_speech = {}
        self.grammatical_rules = []
        self.morphological_rules = {}
        
        self.load_translations()
        self.extract_patterns()
    
    def load_translations(self):
        """Load translations from JSON file with error handling"""
        try:
            if not os.path.exists(self.database_path):
                print(f"WARNING: Rule database not found at: {self.database_path}")
                return
            
            with open(self.database_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            
            # Extract dangme_to_english
            raw_data = {}
            if isinstance(data, list):
                for item in data:
                    if 'dangme' in item and 'english' in item:
                        raw_data[item['dangme'].strip().lower()] = item['english'].strip()
            elif isinstance(data, dict):
                if 'dangme_to_english' in data:
                    raw_data = data['dangme_to_english']
                else:
                    # Generic dict
                    for k, v in data.items():
                        if isinstance(v, str):
                            raw_data[k.strip().lower()] = v
            
            # Clean and store
            self.translations['dangme_to_english'] = {
                k: v for k, v in raw_data.items() 
                if v and v != "." and "........." not in str(v)
            }
            
            # Generate reverse mappings
            self.generate_reverse_translations()
            print(f"[OK] Rule translator: Loaded {len(self.translations['dangme_to_english'])} translation pairs")
            
        except Exception as e:
            print(f"[ERR] Error loading rule translations: {e}")

    def extract_patterns(self):
        """Extract basic syntax and grammar rules"""
        # Simple pronoun mapping
        pronoun_map = {'e': 'he/she/it', 'a': 'they', 'i': 'i', 'o': 'you'}
        
        for dangme, english in self.translations['dangme_to_english'].items():
            words = dangme.split()
            if len(words) >= 2 and words[0] in pronoun_map:
                self.grammatical_rules.append({
                    'type': 'subject_verb',
                    'pronoun': words[0],
                    'verb': ' '.join(words[1:]),
                    'translation': english
                })

    def generate_reverse_translations(self):
        """Build English-to-Dangme index, preferring shorter matches for common words"""
        self.translations['english_to_dangme'] = {}
        
        # Sort by length of Dangme word (shortest first) to prioritize basic vocabulary
        sorted_items = sorted(
            self.translations['dangme_to_english'].items(), 
            key=lambda x: len(x[0])
        )
        
        for dangme, english in sorted_items:
            # Handle multiple options like "X / Y / Z" or list of options
            if isinstance(english, list):
                options = [str(opt).strip().lower() for opt in english]
            else:
                options = [opt.strip().lower() for opt in re.split(r' / |; |, ', str(english))]
                
            for opt in options:
                if opt and (opt not in self.translations['english_to_dangme'] or 
                           len(dangme) < len(self.translations['english_to_dangme'][opt])):
                    self.translations['english_to_dangme'][opt] = dangme

    def translate_dangme_to_english(self, text):
        text_clean = text.strip().lower().strip('?!.')
        
        # 1. Exact Match
        if text_clean in self.translations['dangme_to_english']:
            result = self.translations['dangme_to_english'][text_clean]
            if isinstance(result, list):
                return result[0]
            return result
        
        # 2. Word-by-word fallback
        words = text_clean.split()
        if len(words) > 1:
            translated_words = []
            for word in words:
                word_clean = word.strip('?!.,')
                if word_clean in self.translations['dangme_to_english']:
                    val = self.translations['dangme_to_english'][word_clean]
                    translated_words.append(val[0] if isinstance(val, list) else val)
                else:
                    translated_words.append(f"[{word}]")
            
            result = ' '.join(translated_words)
            if not all(w.startswith('[') for w in translated_words):
                return result
                
        return None

    def translate_english_to_dangme(self, text):
        text_clean = text.strip().lower().strip('?!.')
        
        # 1. Exact Match in reverse index
        if text_clean in self.translations['english_to_dangme']:
            return self.translations['english_to_dangme'][text_clean]
            
        # 2. Word-by-word
        words = text_clean.split()
        if len(words) > 1:
            translated_words = []
            for word in words:
                word_clean = word.strip('?!.,')
                if word_clean in self.translations['english_to_dangme']:
                    translated_words.append(self.translations['english_to_dangme'][word_clean])
                else:
                    translated_words.append(f"[{word}]")
            return ' '.join(translated_words)
            
        return None

    def add_translation(self, dangme, english):
        """Add a new translation and save to disk"""
        dangme = dangme.strip().lower()
        english = english.strip().lower()
        self.translations['dangme_to_english'][dangme] = english
        self.generate_reverse_translations()
        self.save_translations()
        return True

    def save_translations(self):
        """Save the current translations back to the database file"""
        try:
            # We preserve the structure of the main database
            # This is a bit simplified, but ensures we don't lose data
            data = {
                'dangme_to_english': self.translations['dangme_to_english'],
                'english_to_dangme': self.translations['english_to_dangme']
            }
            with open(self.database_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, indent=2, ensure_ascii=False)
            return True
        except Exception as e:
            print(f"[ERR] Error saving translations: {e}")
            return False
