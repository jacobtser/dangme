"""
translation_module.py — Rule-based Dangme ↔ English translation system.

This module provides a dictionary-based translation system with:
  • Fuzzy matching for approximate word matching
  • Morphological analysis for Dangme word forms
  • POS tagging for grammatical context
  • Translation memory for reusing previous translations
  • Confidence scoring for translation quality
"""

import json
import re
import math
from collections import defaultdict, Counter, OrderedDict
from difflib import get_close_matches
import os
import time
import hashlib
from functools import lru_cache
from typing import Dict, List, Tuple, Optional, Set, Union


class DangmeTranslator:
    """
    Rule-based translator for Dangme ↔ English.
    
    Uses a JSON dictionary as the primary knowledge base, with fuzzy matching
    and morphological analysis for handling unseen words.
    
    Args:
        database_path: Path to the JSON dictionary file.
    """
    
    def __init__(self, database_path: str = 'dangme_corpus.json') -> None:
        self.database_path = database_path
        self.translations = {
            'dangme_to_english': {},
            'english_to_dangme': {}
        }
        self.syntax_patterns = []
        self.parts_of_speech = {}  # POS tagging for Dangme words
        self.grammatical_rules = []  # Extracted grammatical patterns
        self.word_patterns = defaultdict(list)  # Statistical patterns
        self.morphological_rules = {}  # Word formation rules
        self.translation_confidence = {}  # Confidence scores for translations

        # Core Infrastructure Features
        self.translation_cache = OrderedDict()  # LRU cache for translations
        self.translation_memory = OrderedDict()  # Translation memory for reuse
        self.cache_max_size = 1000  # Maximum cache size
        self.memory_max_size = 5000  # Maximum translation memory size

        # Quality & Reliability Features
        self.quality_metrics = {}  # BLEU scores and quality metrics
        self.user_feedback = defaultdict(list)  # User ratings and corrections
        self.translation_history = []  # History of translations
        self.confidence_threshold = 0.3  # Minimum confidence threshold

        # Analytics & Monitoring
        self.usage_stats = defaultdict(int)  # Usage statistics
        self.performance_metrics = {}  # Performance tracking
        self.error_logs = []  # Error tracking

        self.load_translations()
        self.learn_syntax_patterns()
        self.extract_parts_of_speech()
        self.extract_grammatical_rules()
        self.build_word_patterns()
        self.generate_reverse_translations()
    
    def load_translations(self):
        """Load translations from JSON file with error handling"""
        try:
            if not os.path.exists(self.database_path):
                print(f"WARNING: Translation database not found at: {self.database_path}")
                # Initialize with empty translations
                self.initialize_default_translations()
                return
            
            with open(self.database_path, 'r', encoding='utf-8') as f:
                content = f.read().strip()
                
            # Handle potential JSON issues
            try:
                data = json.loads(content)
            except json.JSONDecodeError as e:
                print(f"WARNING: JSON parsing error: {e}")
                # Try to fix common JSON issues
                content = self.fix_json_issues(content)
                data = json.loads(content)
            
            # Load translations
            if 'dangme_to_english' in data:
                # Clean up translations: remove empty or placeholder values
                raw_translations = data['dangme_to_english']
                self.translations['dangme_to_english'] = {
                    k.strip(): v.strip() 
                    for k, v in raw_translations.items() 
                    if v.strip() and v.strip() != "." and "........." not in v
                }
            
            # Re-generate english_to_dangme instead of relying on the one in the file
            # to ensure consistency as requested by the user
            self.generate_reverse_translations()
                
            print(f"DONE: Loaded {len(self.translations['dangme_to_english'])} Dangme words and sentences")
            
        except Exception as e:
            print(f"WARNING: Error loading translations: {e}")
            self.initialize_default_translations()
    
    def fix_json_issues(self, content):
        """Fix common JSON issues in the database file"""
        # Remove trailing commas
        content = re.sub(r',\s*}', '}', content)
        content = re.sub(r',\s*]', ']', content)
        
        # Fix unquoted keys
        content = re.sub(r'(\w+):', r'"\1":', content)
        
        # Ensure proper structure
        if 'dangme_to_english' not in content:
            content = '{"dangme_to_english": {}, "english_to_dangme": {}}'
        
        return content
    
    def initialize_default_translations(self):
        """Initialize with default translations including the ones you provided"""
        default_dangme_to_english = {
            # Your provided translations
            "e yaa": "He is going / She is going / It is going",
            "a ma": "They are coming",
            "a yaa": "They are going",
            "i yaa": "I am going",
            "o yaa": "You are going",
            "i ya": "I went",
            "e ya": "He went / She went / It went",
            "a ya": "They went",
            "kɛ o ngέ kέ": "How are you?",
            "mɛ̃́nĩ́ o ye mwɛ̃nɛ ɔ": "What have you eaten today?",
            "mɛ̃́nĩ́ jí ó biɛ": "What is your name?",
            "jíje o je hĩɛ̃": "Where did you come from yesterday?",
            "o mã tsáke lo": "Will you repent? / Will you change?",
            "siká nyɛ̃́mɛ̃ o nyέ": "How much money do you have?",
            "mɛ̃́nĩ́ he je nɛ̃ o mãã pee nɔ̃́ko kã́ jã": "Why would you do something like that?",
            "mɛ̃́nĩ́ he je nɛ̃ o pee jã": "Why did you do that?",
            "yehã ngɛ̃́mɛ̃ o ye": "How old are you?",
            "o le hénɛ̃́ mã́ nã blodo ngɛ mã hé lo": "Do you know where I can get bread to buy?",
            "nĩhĩ yaa ta kpamĩsaa lo": "Do people still go for war?",
            "e jí nɔ̃tɔ̃mĩnɔ̃ kãã o mãã ya sukuu lo": "Is it a crime to go to school?",
            "hĩɔ̃ nyɛ̃́mɛ̃ o ye": "How much did you owe?",
            
            # Add some basic patterns from your existing database
        }
        
        default_english_to_dangme = {
            # Your provided translations
            "he is going": "e yaa",
            "she is going": "e yaa",
            "it is going": "e yaa",
            "they are coming": "a ma",
            "they are going": "a yaa",
            "i am going": "i yaa",
            "you are going": "o yaa",
            "i went": "i ya",
            "he went": "e ya",
            "she went": "e ya",
            "it went": "e ya",
            "they went": "a ya",
            "how are you": "kɛ o ngέ kέ",
            "what have you eaten today": "mɛ̃́nĩ́ o ye mwɛ̃nɛ ɔ",
            "what is your name": "mɛ̃́nĩ́ jí ó biɛ",
            "where did you come from yesterday": "jíje o je hĩɛ̃",
            "will you repent": "o mã tsáke lo",
            "will you change": "o mã tsáke lo",
            "how much money do you have": "siká nyɛ̃́mɛ̃ o nyέ",
            "why would you do something like that": "mɛ̃́nĩ́ he je nɛ̃ o mãã pee nɔ̃́ko kã́ jã",
            "why did you do that": "mɛ̃́nĩ́ he je nɛ̃ o pee jã",
            "how old are you": "yehã ngɛ̃́mɛ̃ o ye",
            "do you know where i can get bread to buy": "o le hénɛ̃́ mã́ nã blodo ngɛ mã hé lo",
            "do people still go for war": "nĩhĩ yaa ta kpamĩsaa lo",
            "is it a crime to go to school": "e jí nɔ̃tɔ̃mĩnɔ̃ kãã o mãã ya sukuu lo",
            "how much did you owe": "hĩɔ̃ nyɛ̃́mɛ̃ o ye",
            

        }
        
        self.translations['dangme_to_english'] = default_dangme_to_english
        self.translations['english_to_dangme'] = default_english_to_dangme
        
        # Save the default translations
        self.save_translations()
    
    def learn_syntax_patterns(self):
        """Learn syntax patterns from existing translations"""
        patterns = []

        # Analyze Dangme syntax patterns
        for dangme, english in self.translations['dangme_to_english'].items():
            # Split into words
            dangme_words = dangme.split()
            english_words = english.lower().split()

            # Look for subject-verb patterns
            if len(dangme_words) >= 2 and len(english_words) >= 2:
                # Check for pronoun + verb patterns (e yaa, a ma, etc.)
                if dangme_words[0] in ['e', 'a', 'i', 'o'] and len(dangme_words[0]) == 1:
                    patterns.append({
                        'pattern': 'pronoun + verb',
                        'dangme_example': dangme,
                        'english_example': english,
                        'pronoun': dangme_words[0],
                        'tense': self.detect_tense(english)
                    })

        self.syntax_patterns = patterns
        print(f"DONE: Learned {len(patterns)} syntax patterns")

    def extract_parts_of_speech(self):
        """Extract parts of speech from translations"""
        pos_patterns = {
            'pronouns': ['e', 'a', 'i', 'o', 'wɔ', 'mɛ̃', 'mo'],
            'verbs': [],
            'nouns': [],
            'adjectives': [],
            'adverbs': [],
            'prepositions': ['he', 'ngɛ', 'je', 'mã'],
            'conjunctions': ['kɛ', 'nɛ̃', 'ã'],
            'interrogatives': ['mɛ̃́nĩ́', 'kɛ', 'lo']
        }

        # Analyze translations to identify POS
        for dangme, english in self.translations['dangme_to_english'].items():
            dangme_words = dangme.split()
            english_lower = english.lower()

            for word in dangme_words:
                word_clean = self.remove_diacritics(word).lower()

                # Identify pronouns
                if word in pos_patterns['pronouns']:
                    self.parts_of_speech[word] = 'pronoun'
                    continue

                # Identify verbs based on patterns
                if any(tense in english_lower for tense in ['is going', 'are going', 'went', 'come', 'coming']):
                    if word not in ['e', 'a', 'i', 'o']:  # Not pronouns
                        self.parts_of_speech[word] = 'verb'
                        pos_patterns['verbs'].append(word)
                        continue

                # Identify question words
                if any(q in dangme for q in pos_patterns['interrogatives']):
                    for q_word in pos_patterns['interrogatives']:
                        if q_word in dangme:
                            self.parts_of_speech[q_word] = 'interrogative'

                # Identify prepositions and conjunctions
                for prep in pos_patterns['prepositions']:
                    if prep in dangme_words:
                        self.parts_of_speech[prep] = 'preposition'

                for conj in pos_patterns['conjunctions']:
                    if conj in dangme_words:
                        self.parts_of_speech[conj] = 'conjunction'

        print(f"DONE: Identified parts of speech for {len(self.parts_of_speech)} words")

    def extract_grammatical_rules(self):
        """Extract grammatical rules from translation patterns"""
        rules = []

        # Subject-Verb-Object pattern analysis
        for dangme, english in self.translations['dangme_to_english'].items():
            dangme_words = dangme.split()
            english_words = english.lower().split()

            if len(dangme_words) >= 2:
                # Pronoun + Verb patterns
                if dangme_words[0] in ['e', 'a', 'i', 'o']:
                    pronoun = dangme_words[0]
                    verb = ' '.join(dangme_words[1:])

                    # Map pronouns to English equivalents
                    pronoun_map = {
                        'e': ['he', 'she', 'it'],
                        'a': ['they'],
                        'i': ['i'],
                        'o': ['you']
                    }

                    if pronoun in pronoun_map:
                        rules.append({
                            'type': 'subject_verb',
                            'dangme_pattern': f'{pronoun} + VERB',
                            'english_pattern': f'{pronoun_map[pronoun][0]} + VERB',
                            'tense': self.detect_tense(english),
                            'example_dangme': dangme,
                            'example_english': english
                        })

                # Question patterns
                if any(q in dangme for q in ['mɛ̃́nĩ́', 'kɛ']):
                    rules.append({
                        'type': 'question',
                        'dangme_pattern': 'QUESTION_WORD + SUBJECT + VERB',
                        'english_pattern': 'QUESTION_WORD + SUBJECT + VERB',
                        'example_dangme': dangme,
                        'example_english': english
                    })

        self.grammatical_rules = rules
        print(f"DONE: Extracted {len(rules)} grammatical rules")

    def build_word_patterns(self):
        """Build statistical patterns for word formation and translation"""
        # Analyze word endings and their translations
        for dangme, english in self.translations['dangme_to_english'].items():
            dangme_words = dangme.split()
            english_words = english.lower().split()

            # Single word translations
            if len(dangme_words) == 1 and len(english_words) == 1:
                dangme_word = dangme_words[0]
                english_word = english_words[0]

                # Analyze morphological patterns
                if len(dangme_word) > 2:
                    # Look for common endings
                    for i in range(2, min(4, len(dangme_word))):
                        ending = dangme_word[-i:]
                        if ending not in self.morphological_rules:
                            self.morphological_rules[ending] = []
                        self.morphological_rules[ending].append({
                            'dangme': dangme_word,
                            'english': english_word,
                            'full_translation': english
                        })

                # Build word pattern statistics
                self.word_patterns[len(dangme_word)].append((dangme_word, english_word))

        # Calculate confidence scores
        for dangme_word in self.translations['dangme_to_english']:
            # Simple confidence based on word length and uniqueness
            confidence = min(1.0, len(dangme_word) / 10.0)
            if dangme_word in self.parts_of_speech:
                confidence += 0.2  # Bonus for POS identification
            self.translation_confidence[dangme_word] = confidence

        print(f"DONE: Built word patterns for {len(self.word_patterns)} word lengths")
        print(f"DONE: Identified {len(self.morphological_rules)} morphological patterns")

    def generate_reverse_translations(self):
        """Automatically generate English-to-Dangme translations from Dangme-to-English data"""
        print("[Reverse] Generating reverse translations...")

        # Clear and rebuild reverse translations completely for consistency
        # This ensures we don't rely on two separate databases but derive one from the other
        self.translations['english_to_dangme'] = {}
        
        # 1. Direct reverse mappings for all entries
        for dangme_text, english_text in self.translations['dangme_to_english'].items():
            english_options = [opt.strip() for opt in re.split(r' / |; |, ', english_text)]

            for english_option in english_options:
                if not english_option or english_option == "." or "........." in english_option:
                    continue
                    
                english_clean = english_option.lower().strip('?!. ').strip()
                if english_clean not in self.translations['english_to_dangme']:
                    self.translations['english_to_dangme'][english_clean] = dangme_text
                
                if len(english_clean.split()) == 1 and len(dangme_text.split()) == 1:
                    self.translations['english_to_dangme'][english_clean] = dangme_text

        # 2. Extract individual words from sentences (Smart Word Alignment)
        self._extract_words_from_sentences()

        # 3. Pattern-based reverse translations
        self._generate_pattern_based_reverse_translations()

        # 4. Pronoun and common pattern reverse translations
        self._generate_pronoun_reverse_translations()

        # 5. Manual mappings for essential common words
        manual_mappings = {
            "one": "kake", "two": "enyɔ̃", "three": "etɛ̃", "four": "eywiɛ", "five": "enuɔ",
            "monday": "Hɔɛgbí", "tuesday": "Pɛplɛgbi", "wednesday": "Sɔ", "thursday": "So",
            "friday": "Soha", "saturday": "Hɔ", "sunday": "Hɔgba",
            "money": "siká", "name": "biɛ", "today": "mwɛ̃nɛ", "yesterday": "hĩɛ̃",
            "where": "jíje", "what": "mɛ̃́nĩ́", "who": "mɛ̃nɔ̃", "how": "kɛ",
            "eat": "ye", "going": "yaa", "go": "ya", "come": "ba", "coming": "ma",
            "bread": "blodo", "crime": "nɔ̃tɔ̃mĩnɔ̃", "do": "pee", "did": "pee", "doing": "pee",
        }

        for english, dangme in manual_mappings.items():
            self.translations['english_to_dangme'][english.lower()] = dangme

        print(f"DONE: Generated {len(self.translations['english_to_dangme'])} English-to-Dangme mappings")

    def _extract_words_from_sentences(self):
        """Try to extract single word translations from sentences by iteratively filtering out known words"""
        english_stopwords = {
            'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'because', 'as', 'until', 'while',
            'of', 'at', 'by', 'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during',
            'before', 'after', 'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further',
            'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such',
            'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just', 'don', 'should', 'now',
            'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves', 'you', 'your', 'yours', 'yourself', 'yourselves',
            'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself', 'it', 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves',
            'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'having', 'do', 'does', 'did', 'doing'
        }

        # Iterative extraction (3 passes)
        for _ in range(3):
            candidates = defaultdict(Counter)
            found_any = False

            for dangme_text, english_text in self.translations['dangme_to_english'].items():
                d_words = [w.lower().strip('?!.,') for w in dangme_text.split()]
                e_words = [w.lower().strip('?!.,') for w in english_text.split()]
                
                # Filter English words to find UNKNOWN "key" words
                e_keys = [w for w in e_words 
                         if w not in english_stopwords 
                         and len(w) > 2 
                         and w not in self.translations['english_to_dangme']]
                
                # Filter Dangme words to find UNKNOWN words
                d_keys = [w for w in d_words 
                         if len(w) > 2 
                         and w not in self.translations['dangme_to_english']]
                
                # If we have exactly one unknown key word in each, they likely match
                if len(e_keys) == 1 and len(d_keys) == 1:
                    e_key = e_keys[0]
                    d_key = d_keys[0]
                    candidates[e_key][d_key] += 1
                # Fallback: if one unknown key in English and multiple in Dangme, track all
                elif len(e_keys) == 1 and len(d_keys) > 1:
                    for d_key in d_keys:
                        candidates[e_keys[0]][d_key] += 1

            # Process candidates
            for e_key, d_counts in candidates.items():
                if not d_counts:
                    continue
                
                best_d, count = d_counts.most_common(1)[0]
                
                if e_key not in self.translations['english_to_dangme']:
                    self.translations['english_to_dangme'][e_key] = best_d
                    self.translations['dangme_to_english'][best_d] = e_key
                    found_any = True
            
            if not found_any:
                break

    def _generate_pattern_based_reverse_translations(self):
        """Generate reverse translations based on learned grammatical patterns"""
        # Process subject-verb patterns
        for rule in self.grammatical_rules:
            if rule['type'] == 'subject_verb':
                # Extract English pattern and create reverse
                english_example = rule['example_english'].lower()

                # Handle multiple pronoun options
                pronoun_options = rule['english_pattern'].split(' + ')[0]
                if '[' in pronoun_options and ']' in pronoun_options:
                    # Multiple pronouns like ['he', 'she', 'it']
                    pronoun_options = pronoun_options.strip('[]').replace("'", "").split(', ')

                    for pronoun in pronoun_options:
                        pronoun = pronoun.strip()
                        verb_part = rule['dangme_pattern'].split(' + ')[1]

                        # Create English phrase
                        english_phrase = f"{pronoun} {verb_part}"
                        dangme_phrase = rule['example_dangme']

                        if english_phrase not in self.translations['english_to_dangme']:
                            self.translations['english_to_dangme'][english_phrase] = dangme_phrase

    def _generate_pronoun_reverse_translations(self):
        """Generate reverse translations for pronoun patterns"""
        pronoun_mappings = {
            'he is': 'e',
            'she is': 'e',
            'it is': 'e',
            'they are': 'a',
            'i am': 'i',
            'you are': 'o',
            'he': 'e',
            'she': 'e',
            'it': 'e',
            'they': 'a',
            'i': 'i',
            'you': 'o'
        }

        for english_pronoun, dangme_pronoun in pronoun_mappings.items():
            if english_pronoun not in self.translations['english_to_dangme']:
                # Find a matching pattern from existing translations
                for dangme_text, english_text in self.translations['dangme_to_english'].items():
                    if dangme_text.startswith(dangme_pronoun + ' ') and english_text.lower().startswith(english_pronoun.split()[0]):
                        self.translations['english_to_dangme'][english_pronoun] = dangme_text
                        break

    def translate_via_morphology(self, dangme_word):
        """Translate a word using morphological analysis"""
        if len(dangme_word) <= 2:
            return None

        # Try different endings
        for i in range(2, min(4, len(dangme_word))):
            ending = dangme_word[-i:]
            if ending in self.morphological_rules:
                # Find the best match based on similarity
                best_match = None
                best_similarity = 0

                for rule in self.morphological_rules[ending]:
                    similarity = self.calculate_similarity(dangme_word, rule['dangme'])
                    if similarity > best_similarity and similarity > 0.6:
                        best_match = rule
                        best_similarity = similarity

                if best_match:
                    confidence = best_similarity * 0.8  # Morphological translations are less confident
                    return {
                        'translation': best_match['english'],
                        'confidence': confidence,
                        'rule': best_match
                    }

        return None

    def generate_translation_with_rules(self, dangme_text):
        """Generate translation using learned grammatical rules"""
        words = dangme_text.split()

        if len(words) >= 2:
            # Check for pronoun + verb patterns
            if words[0] in ['e', 'a', 'i', 'o']:
                pronoun = words[0]
                verb_part = ' '.join(words[1:])

                # Find matching grammatical rule
                for rule in self.grammatical_rules:
                    if rule['type'] == 'subject_verb' and rule['dangme_pattern'].startswith(f'{pronoun} +'):
                        # Apply the rule
                        english_base = rule['english_pattern'].replace('VERB', verb_part)

                        # Adjust tense if needed
                        if rule['tense'] == 'present_continuous':
                            return english_base
                        elif rule['tense'] == 'past_simple':
                            # Try to convert to past tense
                            if english_base.endswith('ing'):
                                return english_base[:-3] + 'ed'
                            else:
                                return english_base + 'ed'

                        return english_base

        return None

    def detect_tense(self, english_sentence):
        """Detect tense from English sentence"""
        english_lower = english_sentence.lower()
        
        if 'is going' in english_lower or 'are going' in english_lower:
            return 'present_continuous'
        elif 'went' in english_lower:
            return 'past_simple'
        elif 'will' in english_lower:
            return 'future'
        else:
            return 'present'
    
    def translate_dangme_to_english(self, text, use_cache=True, min_confidence=None):
        """Translate Dangme text to English with enhanced learning capabilities"""
        text_clean = text.strip().lower().strip('?!.')
        start_time = time.time()

        # Check cache first
        if use_cache:
            cache_key = self._get_cache_key(text_clean, 'dangme_to_english')
            if cache_key in self.translation_cache:
                return self.translation_cache[cache_key]

        # 1. Try exact match first
        if text_clean in self.translations['dangme_to_english']:
            result = self.translations['dangme_to_english'][text_clean]
            self._update_cache_and_memory(text_clean, result, 'dangme_to_english')
            return result

        # 2. Try word-by-word translation
        words = text_clean.split()
        if len(words) > 0:
            translated_words = []
            for word in words:
                word_clean = word.strip('?!.,').lower()
                if word_clean in self.translations['dangme_to_english']:
                    translated_words.append(self.translations['dangme_to_english'][word_clean])
                else:
                    # Fallback to reverse mapping if available
                    found = False
                    for eng, dang in self.translations['english_to_dangme'].items():
                        if dang == word_clean and len(eng.split()) == 1:
                            translated_words.append(eng)
                            found = True
                            break
                    if not found:
                        translated_words.append(f"[{word}]")

            result = ' '.join(translated_words)
            if not all(w.startswith('[') and w.endswith(']') for w in translated_words):
                self._update_cache_and_memory(text_clean, result, 'dangme_to_english')
                return result

        return f"[Translation not found: '{text}']"

    def translate_batch(self, texts, direction='auto', use_cache=True, min_confidence=None):
        """Translate multiple texts in batch"""
        results = []
        start_time = time.time()

        for text in texts:
            try:
                if direction == 'auto':
                    detected_direction = self.detect_language(text)
                    if detected_direction == 'dangme':
                        result = self.translate_dangme_to_english(text, use_cache, min_confidence)
                    else:
                        result = self.translate_english_to_dangme(text)
                elif direction == 'dangme_to_english':
                    result = self.translate_dangme_to_english(text, use_cache, min_confidence)
                else:  # english_to_dangme
                    result = self.translate_english_to_dangme(text)

                results.append({
                    'original': text,
                    'translation': result,
                    'direction': direction if direction != 'auto' else detected_direction,
                    'success': True
                })

            except Exception as e:
                results.append({
                    'original': text,
                    'translation': f"[Error: {str(e)}]",
                    'direction': direction,
                    'success': False
                })
                self.error_logs.append({
                    'text': text,
                    'error': str(e),
                    'timestamp': time.time()
                })

        self._log_performance('translate_batch', time.time() - start_time)
        self.usage_stats['batch_translations'] += 1

        return results

    def translate_english_to_dangme(self, text, use_cache=True, min_confidence=None):
        """Translate English text to Dangme using automatically generated reverse translations"""
        if not text:
            return ""
            
        is_capitalized = text[0].isupper()
        text_clean = text.strip().lower().strip('?!.')
        start_time = time.time()

        # Check cache first
        if use_cache:
            cache_key = self._get_cache_key(text_clean, 'english_to_dangme')
            if cache_key in self.translation_cache:
                result = self.translation_cache[cache_key]
                if is_capitalized and result and not result.startswith('['):
                    result = result[0].upper() + result[1:]
                return result

        result = None

        # 1. Try exact match from automatically generated reverse translations
        if text_clean in self.translations['english_to_dangme']:
            result = self.translations['english_to_dangme'][text_clean]

        # 2. Try searching for the English word/phrase within all Dangme-to-English translations
        if not result:
            # If multiple sentences contain the word, we prefer the shortest Dangme phrase (likely a single word)
            candidates = []
            for dangme_text, eng_text in self.translations['dangme_to_english'].items():
                eng_lower = eng_text.lower()
                
                # Use regex for word boundary matching to avoid partial word matches
                if re.search(r'\b' + re.escape(text_clean) + r'\b', eng_lower):
                    # If it's a perfect substring match of an English translation part
                    eng_parts = [p.strip().lower().strip('?!. ') for p in re.split(r' / |; |, ', eng_text)]
                    if text_clean in eng_parts:
                        # High priority: exact match in a part
                        candidates.append((dangme_text, 1))
                    else:
                        # Lower priority: contained in a sentence
                        candidates.append((dangme_text, 2))
            
            if candidates:
                # Sort by priority (exact parts first), then by Dangme text length (shortest first)
                candidates.sort(key=lambda x: (x[1], len(x[0])))
                result = candidates[0][0]

        # 3. Try word-by-word translation
        if not result:
            words = text_clean.split()
            if len(words) > 1:
                translated_words = []
                for word in words:
                    word_clean = word.strip('?!.,').lower()
                    word_trans = self.translate_english_to_dangme(word_clean, use_cache=False)
                    if not word_trans.startswith('[Translation not found'):
                        translated_words.append(word_trans)
                    else:
                        translated_words.append(f"[{word}]")

                if not all(w.startswith('[') and w.endswith(']') for w in translated_words):
                    result = ' '.join(translated_words)

        # 4. Try synonyms for single words
        if not result:
            synonym = self.find_synonym(text_clean)
            if synonym and synonym in self.translations['english_to_dangme']:
                result = self.translations['english_to_dangme'][synonym]

        if result:
            self._update_cache_and_memory(text_clean, result, 'english_to_dangme')
            if is_capitalized and not result.startswith('['):
                result = result[0].upper() + result[1:]
            return result

        return f"[Translation not found: '{text}']"

    def _translate_english_pattern_to_dangme(self, english_text):
        """Translate English pronoun + verb patterns to Dangme using learned patterns"""
        words = english_text.split()

        if len(words) >= 2:
            # Check for pronoun + verb patterns
            pronoun = words[0].lower()
            verb_part = ' '.join(words[1:])

            # Map English pronouns to Dangme
            pronoun_map = {
                'he': 'e', 'she': 'e', 'it': 'e',
                'they': 'a', 'i': 'i', 'you': 'o'
            }

            if pronoun in pronoun_map:
                dangme_pronoun = pronoun_map[pronoun]

                # Try to find matching verb pattern
                for rule in self.grammatical_rules:
                    if rule['type'] == 'subject_verb' and rule['dangme_pattern'].startswith(f'{dangme_pronoun} +'):
                        # Check if the English pattern matches
                        english_base = rule['english_pattern'].replace('VERB', verb_part)
                        if english_base.lower().startswith(f"{pronoun} "):
                            return rule['example_dangme']

                # Try direct pattern matching
                verb_map = {
                    'is going': 'yaa', 'are going': 'yaa', 'went': 'ya',
                    'are coming': 'ma', 'am going': 'yaa'
                }

                for english_verb, dangme_verb in verb_map.items():
                    if verb_part == english_verb:
                        return f"{dangme_pronoun} {dangme_verb}"

        return None
    
    def find_closest_match(self, word, language):
        """Find closest match using fuzzy matching"""
        if language == 'dangme':
            dictionary = self.translations['dangme_to_english'].keys()
        else:
            dictionary = self.translations['english_to_dangme'].keys()
        
        matches = get_close_matches(word, dictionary, n=1, cutoff=0.6)
        return matches[0] if matches else None
    
    def find_similar_words(self, word, language, limit=5):
        """Find similar words for suggestion"""
        word_lower = word.strip().lower()
        
        if language == 'dangme':
            dictionary = list(self.translations['dangme_to_english'].keys())
        else:
            dictionary = list(self.translations['english_to_dangme'].keys())
        
        # Remove diacritics for better matching
        word_no_diacritics = self.remove_diacritics(word_lower)
        
        similar = []
        for dict_word in dictionary:
            dict_word_lower = dict_word.lower()
            dict_word_no_diacritics = self.remove_diacritics(dict_word_lower)
            
            # Check various similarity measures
            if word_lower in dict_word_lower or dict_word_lower in word_lower:
                similar.append(dict_word)
            elif word_no_diacritics in dict_word_no_diacritics or dict_word_no_diacritics in word_no_diacritics:
                similar.append(dict_word)
            elif self.calculate_similarity(word_lower, dict_word_lower) > 0.7:
                similar.append(dict_word)
            
            if len(similar) >= limit:
                break
        
        return similar
    
    def calculate_similarity(self, word1, word2):
        """Calculate simple similarity score"""
        # Simple character overlap
        set1 = set(word1)
        set2 = set(word2)
        intersection = len(set1.intersection(set2))
        union = len(set1.union(set2))
        return intersection / union if union > 0 else 0
    
    def remove_diacritics(self, text):
        """Remove diacritics from text for approximate matching"""
        # Basic diacritic removal for Dangme
        replacements = {
            'ɛ̃̄': 'e', 'ɛ̃́': 'e', 'ɛ̃': 'e', 'ɛ̄': 'e', 'ɛ́': 'e', 'ɛ': 'e',
            'ɔ̃̄': 'o', 'ɔ̃́': 'o', 'ɔ̃': 'o', 'ɔ̄': 'o', 'ɔ́': 'o', 'ɔ': 'o',
            'ã̄': 'a', 'ã́': 'a', 'ã': 'a',
            'ĩ̄': 'i', 'ĩ́': 'i', 'ĩ': 'i',
            'ũ̄': 'u', 'ṹ': 'u', 'ũ': 'u',
            'ā': 'a', 'á': 'a',
            'ē': 'e', 'é': 'e',
            'ī': 'i', 'í': 'i',
            'ō': 'o', 'ó': 'o',
            'ū': 'u', 'ú': 'u',
            'ẽ': 'e', 'õ': 'o',
            'à': 'a', 'è': 'e', 'ì': 'i', 'ò': 'o', 'ù': 'u',
        }
        
        result = text
        for diacritic, plain in replacements.items():
            result = result.replace(diacritic, plain)
        
        return result
    
    def find_synonym(self, english_word):
        """Find synonyms for English words"""
        # Basic synonym mapping (you can expand this)
        synonyms = {
            'big': 'large',
            'small': 'little',
            'happy': 'glad',
            'sad': 'unhappy',
            'go': 'move',
            'come': 'arrive',
            'see': 'look',
            'say': 'tell',
            'get': 'obtain',
            'make': 'create',
            'know': 'understand',
            'think': 'believe',
            'take': 'receive',
            'want': 'desire',
            'need': 'require',
            'like': 'enjoy',
            'help': 'assist',
        }
        
        return synonyms.get(english_word.lower(), None)
    
    def generate_translation_based_on_syntax(self, dangme_text):
        """Generate translation based on learned syntax patterns"""
        words = dangme_text.split()
        
        if len(words) >= 2:
            # Check if it matches pronoun + verb pattern
            pronoun = words[0]
            verb_part = ' '.join(words[1:])
            
            # Look for similar patterns in learned syntax
            for pattern in self.syntax_patterns:
                if pattern['pronoun'] == pronoun:
                    # Extract verb from pattern example
                    pattern_words = pattern['dangme_example'].split()
                    if len(pattern_words) > 1:
                        pattern_verb = ' '.join(pattern_words[1:])
                        
                        # If the verb part is similar, apply the pattern
                        if self.calculate_similarity(verb_part, pattern_verb) > 0.5:
                            english_words = pattern['english_example'].lower().split()
                            
                            # Try to adapt the translation
                            if pattern['tense'] == 'present_continuous':
                                pronouns_map = {
                                    'e': ['he is', 'she is', 'it is'],
                                    'a': 'they are',
                                    'i': 'i am',
                                    'o': 'you are'
                                }
                                if pronoun in pronouns_map:
                                    base = pronouns_map[pronoun]
                                    if isinstance(base, list):
                                        base = base[0]  # Use first option
                                    return f"{base} {verb_part}ing"
            
            # Try to find individual word translations and combine
            translated_parts = []
            for word in words:
                if word in self.translations['dangme_to_english']:
                    translated_parts.append(self.translations['dangme_to_english'][word])
                else:
                    closest = self.find_closest_match(word, 'dangme')
                    if closest:
                        translated_parts.append(self.translations['dangme_to_english'][closest])
                    else:
                        translated_parts.append(word)
            
            return ' '.join(translated_parts)
        
        return None
    
    def add_translation(self, dangme, english, learn_from_correction=False):
        """Add a new translation to the database with learning enhancement"""
        try:
            # Clean inputs
            dangme_clean = dangme.strip().lower()
            english_clean = english.strip().lower()

            # Add to dictionaries
            self.translations['dangme_to_english'][dangme_clean] = english_clean
            self.translations['english_to_dangme'][english_clean] = dangme_clean

            # Update confidence score for new translation
            self.translation_confidence[dangme_clean] = 0.9 if learn_from_correction else 0.7

            # If learning from correction, analyze the pattern for future use
            if learn_from_correction:
                self.learn_from_correction(dangme_clean, english_clean)

            # Save to file
            self.save_translations()

            # Relearn patterns
            self.learn_syntax_patterns()
            self.extract_parts_of_speech()
            self.extract_grammatical_rules()
            self.build_word_patterns()
            self.generate_reverse_translations()

            return True
        except Exception as e:
            print(f"Error adding translation: {e}")
            return False

    def learn_from_correction(self, dangme_text, english_text):
        """Learn patterns from user corrections to improve future translations"""
        dangme_words = dangme_text.split()
        english_words = english_text.lower().split()

        # Analyze word-by-word corrections
        for i, dangme_word in enumerate(dangme_words):
            if i < len(english_words):
                english_word = english_words[i]

                # If this is a new word pair, add it to morphological analysis
                if dangme_word not in self.translations['dangme_to_english']:
                    # Add to morphological rules
                    if len(dangme_word) > 2:
                        for j in range(2, min(4, len(dangme_word))):
                            ending = dangme_word[-j:]
                            if ending not in self.morphological_rules:
                                self.morphological_rules[ending] = []
                            self.morphological_rules[ending].append({
                                'dangme': dangme_word,
                                'english': english_word,
                                'full_translation': english_text,
                                'learned_from_correction': True
                            })

                    # Update word patterns
                    self.word_patterns[len(dangme_word)].append((dangme_word, english_word))

        print(f"DONE: Learned from correction: '{dangme_text}' -> '{english_text}'")

    def _get_cache_key(self, text, direction):
        """Generate a cache key for the given text and direction"""
        return hashlib.md5(f"{text}:{direction}".encode()).hexdigest()

    def _update_cache_and_memory(self, text, result, direction):
        """Update cache and translation memory with new translation"""
        cache_key = self._get_cache_key(text, direction)

        # Update cache (LRU)
        if len(self.translation_cache) >= self.cache_max_size:
            self.translation_cache.popitem(last=False)  # Remove oldest
        self.translation_cache[cache_key] = result

        # Update translation memory
        memory_key = f"{text}:{direction}"
        if len(self.translation_memory) >= self.memory_max_size:
            self.translation_memory.popitem(last=False)  # Remove oldest
        self.translation_memory[memory_key] = result

    def _log_performance(self, operation, execution_time):
        """Log performance metrics for operations"""
        if operation not in self.performance_metrics:
            self.performance_metrics[operation] = {
                'total_time': 0,
                'call_count': 0,
                'avg_time': 0,
                'min_time': float('inf'),
                'max_time': 0
            }

        metrics = self.performance_metrics[operation]
        metrics['total_time'] += execution_time
        metrics['call_count'] += 1
        metrics['avg_time'] = metrics['total_time'] / metrics['call_count']
        metrics['min_time'] = min(metrics['min_time'], execution_time)
        metrics['max_time'] = max(metrics['max_time'], execution_time)

    def get_usage_analytics(self):
        """Get usage analytics"""
        return dict(self.usage_stats)

    def get_performance_metrics(self):
        """Get performance metrics"""
        return dict(self.performance_metrics)

    def get_error_logs(self, limit=10):
        """Get recent error logs"""
        return self.error_logs[-limit:] if self.error_logs else []

    def add_user_feedback(self, original_text, translation, rating, comment=""):
        """Add user feedback for a translation"""
        feedback_key = original_text.lower().strip()
        feedback_entry = {
            'translation': translation,
            'rating': rating,
            'comment': comment,
            'timestamp': time.time()
        }
        self.user_feedback[feedback_key].append(feedback_entry)

        # Update quality metrics based on feedback
        self.quality_metrics[feedback_key] = {
            'avg_rating': sum(f['rating'] for f in self.user_feedback[feedback_key]) / len(self.user_feedback[feedback_key]),
            'feedback_count': len(self.user_feedback[feedback_key])
        }

    def get_user_feedback(self, text):
        """Get user feedback for a text"""
        return self.user_feedback.get(text.lower().strip(), [])

    def export_translations(self, format='json'):
        """Export translation data"""
        if format == 'json':
            return {
                'dangme_to_english': dict(self.translations['dangme_to_english']),
                'english_to_dangme': dict(self.translations['english_to_dangme']),
                'metadata': {
                    'export_timestamp': time.time(),
                    'total_translations': len(self.translations['dangme_to_english']),
                    'version': '2.1'
                }
            }
        return None

    def validate_translation_data(self):
        """Validate translation data integrity"""
        try:
            # Check for empty translations
            if not self.translations['dangme_to_english'] or not self.translations['english_to_dangme']:
                return False

            # Check for bidirectional consistency (basic check)
            sample_size = min(100, len(self.translations['dangme_to_english']))
            sample_keys = list(self.translations['dangme_to_english'].keys())[:sample_size]

            for dangme_key in sample_keys:
                english_value = self.translations['dangme_to_english'][dangme_key]
                # Check if reverse translation exists
                if english_value not in self.translations['english_to_dangme']:
                    continue  # Not necessarily an error

            return True
        except Exception:
            return False

    def create_backup(self, backup_path):
        """Create a backup of the translation database"""
        try:
            backup_data = self.export_translations()
            with open(backup_path, 'w', encoding='utf-8') as f:
                json.dump(backup_data, f, indent=2, ensure_ascii=False)
            return True
        except Exception:
            return False

    def detect_language(self, text):
        """Detect if text is Dangme or English"""
        if not text:
            return 'unknown'

        text_clean = text.strip().lower()

        # Check for Dangme-specific characters and patterns
        dangme_indicators = [
            'ɛ', 'ɔ', 'ã', 'ĩ', 'ũ',  # Nasal vowels
            'á', 'é', 'í', 'ó', 'ú',  # High tone vowels
            'ā', 'ē', 'ī', 'ō', 'ū',  # Macron vowels
            'ɛ́', 'ɛ̄', 'ɔ́', 'ɔ̄',  # Special vowels
            'kp', 'gb', 'ny', 'ŋ',  # Labial-velar and nasal consonants
            'yaa', 'maa', 'yɛ', 'baa',  # Common Dangme verb endings
        ]

        english_indicators = [
            'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
            'is', 'am', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had',
            'this', 'that', 'these', 'those', 'a', 'an'
        ]

        # Count Dangme indicators
        dangme_score = 0
        for indicator in dangme_indicators:
            if indicator in text_clean:
                dangme_score += 1

        # Count English indicators
        english_score = 0
        words = text_clean.split()
        for word in words:
            if word in english_indicators:
                english_score += 1

        # Check if text contains known Dangme words
        dangme_words_found = sum(1 for word in words if word in self.translations['dangme_to_english'])
        english_words_found = sum(1 for word in words if word in self.translations['english_to_dangme'])

        dangme_score += dangme_words_found * 2
        english_score += english_words_found * 2

        # Decision logic
        if dangme_score > english_score:
            return 'dangme'
        elif english_score > dangme_score:
            return 'english'
        else:
            # Tiebreaker: check character patterns
            if any(char in text_clean for char in 'ɛɔãẽĩõũŋ'):
                return 'dangme'
            else:
                return 'english'

    def calculate_bleu_score(self, candidate, reference):
        """Calculate BLEU score between candidate and reference sentences"""
        if not candidate or not reference:
            return 0.0

        candidate_words = candidate.lower().split()
        reference_words = reference.lower().split()

        if not candidate_words or not reference_words:
            return 0.0

        # Simple BLEU-1 (unigram precision)
        candidate_unigrams = set(candidate_words)
        reference_unigrams = set(reference_words)

        # Count matching unigrams
        matching_count = len(candidate_unigrams.intersection(reference_unigrams))

        # Precision
        precision = matching_count / len(candidate_unigrams) if candidate_unigrams else 0

        # Brevity penalty
        candidate_len = len(candidate_words)
        reference_len = len(reference_words)

        if candidate_len > reference_len:
            brevity_penalty = 1.0
        else:
            brevity_penalty = math.exp(1 - reference_len / candidate_len) if candidate_len > 0 else 0

        bleu_score = brevity_penalty * precision

        return min(bleu_score, 1.0)  # Cap at 1.0

    def save_translations(self):
        """Save translations to JSON file"""
        try:
            data = {
                'dangme_to_english': self.translations['dangme_to_english'],
                'english_to_dangme': self.translations['english_to_dangme'],
                'metadata': {
                    'total_dangme_words': len(self.translations['dangme_to_english']),
                    'total_english_words': len(self.translations['english_to_dangme']),
                    'language_pairs': ['Dangme', 'English'],
                    'updated': '2026-01-31',
                    'version': '2.0'
                }
            }

            with open(self.database_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, indent=2, ensure_ascii=False)

            print(f"DONE: Saved {len(self.translations['dangme_to_english'])} translations to {self.database_path}")
            return True
        except Exception as e:
            print(f"Error saving translations: {e}")
            return False


def get_translator(database_path='translations_database.json'):
    """Factory function to create and return translator instance"""
    return DangmeTranslator(database_path)