# game_currency.py - Historical Dangme Currency System

import random
import logging
import unicodedata
from typing import Dict, List, Tuple, Optional
from number_translator import number_translator

logger = logging.getLogger(__name__)

class HistoricalCurrencySystem:
    """
    Implements the historical Dangme currency system with units:
    
    COWRY UNITS (kpã):
    - kpã̀ã́nũ̄ɔ / kpã̀ã́nũ̄ɔ̃ = 1 cowry
    - kpã = 1 cowry
    - kpã̀é = 1 cowry
    
    FARTHING SYSTEM (kpã̀ã́):
    - kpã̀ã́kē = 1 farthing (1 cowry)
    - kpã̀ényɔ̃ = 2 farthings (2 cowries)
    - kpã̀étɛ̃̄ = 3 farthings (3 cowries)
    - kpã̀ã́yūɛ = 4 strings / 1 penny (4 cowries)
    
    STRING SYSTEMS (huakpa):
    - kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ = 5 strings (5 cowries)
    - kpã̀ã́yūɛ = 4 strings / 1 penny (4 cowries)
    - kpã̀nyɛ̃̀ngmá = 10 strings / 1.5 pence (10 cowries)
    - kpã̀nɛ̀ɛ / kpã̀nɛ̃ɛ̃ = 9 strings / 2 pennies and 1 farthing (9 cowries)
    
    SPECIAL UNITS:
    - tàákpòó = 2 melee or 24 (24 cowries)
    
    MODERN UNITS:
    - Ghana Cedi = 5000 cowries (for level 6)
    - pã́õ̀ / pɔ̃́ɔ̃ = pound sterling (historical)
    
    Provides conversion and question generation for the currency game.
    """

    def __init__(self):
        # Base unit: cowry
        self.base_unit = 'cowry'

        # Conversion factors relative to 1 cowry
        # All factors represent: 1 unit = X cowries
        self.factors = {
            # Basic cowry units
            'cowry': 1.0,
            'kpã̀ã́nũ̄ɔ': 1.0,
            'kpã̀ã́nũ̄ɔ̃': 1.0,
            'kpã': 1.0,
            'kpã̀é': 1.0,
            
            # Farthing system
            'farthing': 1.0,
            'kpã̀ã́kē': 1.0,      # 1 farthing
            'kpã̀ényɔ̃': 2.0,      # 2 farthings
            'kpã̀étɛ̃̄': 3.0,      # 3 farthings
            
            # String systems
            'string': 1.0,
            'kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ': 5.0,  # 5 strings
            'kpã̀ã́yūɛ': 4.0,              # 4 strings / 1 penny
            'kpã̀nyɛ̃̀ngmá': 10.0,           # 10 strings / 1.5 pence
            'kpã̀nɛ̀ɛ': 9.0,               # 9 strings / 2 pennies and 1 farthing
            'kpã̀nɛ̃ɛ̃': 9.0,               # 9 strings (variant)
            
            # Penny
            'penny': 4.0,
            
            # Special units
            'tàákpòó': 24.0,       # 2 melee or 24 cowries
            'tɔkpoo': 24.0,        # alias for tàákpòó
            
            # Modern units
            'cedi': 5000.0,        # Ghana Cedi = 5000 cowries
            'pã́õ̀': 5000.0,      # Pound sterling (historical rate)
            'pɔ̃́ɔ̃': 5000.0       # Pound sterling (variant)
        }

        # Special Dangme terms for specific cowry values
        # Maps cowry value to preferred Dangme term
        self.special_terms = {
            1: 'kpã̀ã́nũ̄ɔ',                    # cowry
            2: 'kpã̀ényɔ̃',                     # 2 farthings
            3: 'kpã̀étɛ̃̄',                     # 3 farthings
            4: 'kpã̀ã́yūɛ',                    # 4 strings / 1 penny
            5: 'kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ',        # 5 strings
            9: 'kpã̀nɛ̀ɛ',                      # 9 strings / 2 pennies and 1 farthing
            10: 'kpã̀nyɛ̃̀ngmá',                # 10 strings / 1.5 pence
            24: 'tàákpòó',                      # tɔkpoo unit
            5000: 'cedi'                        # Ghana Cedi / Pound Sterling
        }

        # Dangme names for units
        self.dangme_names = {
            'cowry': ['kpã̀ã́nũ̄ɔ', 'kpã̀ã́nũ̄ɔ̃', 'kpã', 'kpã̀é'],
            'farthing': ['kpã̀ã́kē'],
            'two_farthings': ['kpã̀ényɔ̃'],
            'three_farthings': ['kpã̀étɛ̃̄'],
            'penny': ['kpã̀ã́yūɛ'],
            'five_strings': ['kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ'],
            'nine_strings': ['kpã̀nɛ̀ɛ', 'kpã̀nɛ̃ɛ̃'],
            'ten_strings': ['kpã̀nyɛ̃̀ngmá'],
            'tɔkpoo': ['tàákpòó'],
            'cedi': ['cedi'],
            'pound': ['pã́õ̀', 'pɔ̃́ɔ̃']
        }

        # English translations for units
        self.english_translations = {
            'kpã̀ã́nũ̄ɔ': 'cowry',
            'kpã̀ã́nũ̄ɔ̃': 'cowry',
            'kpã': 'cowry',
            'kpã̀é': 'cowry',
            'kpã̀ã́kē': '1 farthing',
            'kpã̀ényɔ̃': '2 farthings',
            'kpã̀étɛ̃̄': '3 farthings',
            'kpã̀ã́yūɛ': '4 strings / 1 penny',
            'kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ': '5 strings of cowries',
            'kpã̀nyɛ̃̀ngmá': '10 strings / 1.5 pence',
            'kpã̀nɛ̀ɛ': '9 strings / 2 pennies and 1 farthing',
            'kpã̀nɛ̃ɛ̃': '9 strings / 2 pennies and 1 farthing',
            'tàákpòó': 'cowry currency unit, 2 melee or 24',
            'pã́õ̀': 'pound sterling',
            'pɔ̃́ɔ̃': 'pound sterling'
        }

        # For compatibility with existing code attributes
        self.farthing_unit = 'kpã̀ã́kē'
        self.penny_unit = 'kpã̀ã́yūɛ'

        # Define what conversions are appropriate for each level
        # Each level introduces new concepts while reviewing previous ones
        self.level_conversions = {
            1: [
                'cowry_to_kpã̀ã́nũ̄ɔ', 'kpã̀ã́nũ̄ɔ_to_cowry',  # Basic cowry units
                'cowry_to_kpã', 'kpã_to_cowry',
                'cowry_to_kpã̀é', 'kpã̀é_to_cowry',
                'cowry_to_farthing', 'farthing_to_cowry'
            ],
            2: [
                'cowry_to_kpã̀ã́kē', 'kpã̀ã́kē_to_cowry',  # Farthings
                'cowry_to_kpã̀ényɔ̃', 'kpã̀ényɔ̃_to_cowry',
                'cowry_to_kpã̀étɛ̃̄', 'kpã̀étɛ̃̄_to_cowry'
            ],
            3: [
                'cowry_to_kpã̀ã́yūɛ', 'kpã̀ã́yūɛ_to_cowry',  # Penny and 4 strings
                'cowry_to_penny', 'penny_to_cowry'
            ],
            4: [
                'cowry_to_kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ', 'kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ_to_cowry',  # String systems
                'cowry_to_kpã̀nyɛ̃̀ngmá', 'kpã̀nyɛ̃̀ngmá_to_cowry',
                'cowry_to_kpã̀nɛ̀ɛ', 'kpã̀nɛ̀ɛ_to_cowry',
                'cowry_to_kpã̀nɛ̃ɛ̃', 'kpã̀nɛ̃ɛ̃_to_cowry'
            ],
            5: [
                'cowry_to_tàákpòó', 'tàákpòó_to_cowry',  # Special units
                'cowry_to_tɔkpoo', 'tɔkpoo_to_cowry'
            ],
            6: [
                'cowry_to_cedi', 'cedi_to_cowry',  # Modern currency
                'cowry_to_pã́õ̀', 'pã́õ̀_to_cowry',
                'cowry_to_pɔ̃́ɔ̃', 'pɔ̃́ɔ̃_to_cowry'
            ]
        }

    def convert(self, amount: float, from_unit: str, to_unit: str) -> float:
        """
        Convert amount from one unit to another.
        """
        # Normalize keys to NFC for consistent lookup
        key_map = {unicodedata.normalize('NFC', k): k for k in self.factors}
        nfc_from = unicodedata.normalize('NFC', from_unit)
        nfc_to = unicodedata.normalize('NFC', to_unit)

        from_key = key_map.get(nfc_from, from_unit)
        to_key = key_map.get(nfc_to, to_unit)

        if from_key not in self.factors or to_key not in self.factors:
            raise ValueError(f"Unknown unit. Available: {list(self.factors.keys())}")

        # Convert to base first
        base_amount = amount * self.factors[from_key]
        # Then convert to target unit
        return base_amount / self.factors[to_key]

    def format_currency_cowry_value(self, cowry_value: float) -> str:
        """
        Format a cowry-equivalent value as Dangme currency words using special terms.
        """
        # Check if it's a whole number
        if not isinstance(cowry_value, float) or not cowry_value.is_integer():
            # For non-integer values, round to nearest integer if close
            if abs(cowry_value - round(cowry_value)) < 0.001:
                cowry_value = round(cowry_value)
            else:
                # For decimal values like 6.05, show as "6 cowries"
                return f"{int(cowry_value)} kpã̀ã́nũ̄ɔ"

        int_value = int(cowry_value)

        # Check if we have a special term for this value
        if int_value in self.special_terms:
            return self.special_terms[int_value]

        # For values not in special terms, use generic format
        try:
            # Try to get the general Dangme number for the numeric part
            general_num = number_translator.translate(int_value)
            return f"{general_num} kpã̀ã́nũ̄ɔ"
        except:
            # If number_translator fails, fall back to Arabic numerals
            return f"{int_value} kpã̀ã́nũ̄ɔ"

    def format_number(self, number: float, format_type: str) -> str:
        """
        Format a number as either numerals or general Dangme words (not currency-specific).
        """
        if format_type == 'words':
            # For whole numbers, use the general translator
            if isinstance(number, float) and number.is_integer():
                try:
                    return number_translator.translate(int(number))
                except:
                    return str(int(number))
            else:
                # For simplicity with decimals, we'll use a basic approach
                return f"{number}"
        else:  # 'numerals'
            if isinstance(number, float) and number.is_integer():
                return str(int(number))
            else:
                return str(number)

    def _generate_currency_distractors(self, correct_value: float, format_type: str, to_unit: str) -> List[str]:
        """
        Generate distractors for currency questions
        """
        distractors = set()
        
        # Generate variations based on the correct value
        variations = [
            correct_value + 1,
            correct_value - 1,
            correct_value + 2,
            correct_value - 2,
            correct_value * 2,
            correct_value / 2,
            correct_value + 0.5,
            correct_value - 0.5,
            correct_value + 10,
            correct_value - 10,
            correct_value * 1.5,
            correct_value * 3,
            correct_value / 3
        ]
        
        for val in variations:
            if val >= 0 and val != correct_value and abs(val - correct_value) > 0.01:
                if format_type == 'numerals':
                    formatted = self.format_number(val, format_type)
                else:
                    # For word format, convert to cowry equivalent then format
                    cowry_equiv = val * self.factors.get(to_unit, 1)
                    formatted = self.format_currency_cowry_value(cowry_equiv)
                
                if formatted != str(correct_value) and formatted not in distractors:
                    distractors.add(formatted)
        
        # Add some random distractors
        for _ in range(10):
            if correct_value < 10:
                rand_val = random.uniform(1, 20)
            elif correct_value < 100:
                rand_val = random.uniform(10, 200)
            elif correct_value < 1000:
                rand_val = random.uniform(50, 500)
            else:
                rand_val = random.uniform(100, 5000)
            
            # Make sure it's not the same as correct value
            if abs(rand_val - correct_value) < 0.1:
                rand_val = correct_value + random.randint(1, 10)
            
            if format_type == 'numerals':
                formatted = self.format_number(rand_val, format_type)
            else:
                cowry_equiv = rand_val * self.factors.get(to_unit, 1)
                formatted = self.format_currency_cowry_value(cowry_equiv)
            
            if formatted != str(correct_value) and formatted not in distractors:
                distractors.add(formatted)
        
        # Convert to list and return up to 3
        result = list(distractors)[:3]
        
        # Ensure we have exactly 3 distractors
        while len(result) < 3:
            fallback = f"{correct_value + len(result) + 1}"
            if fallback not in distractors and fallback != str(correct_value):
                result.append(fallback)
                distractors.add(fallback)
            else:
                fallback = f"{correct_value + len(result) + 5}"
                if fallback not in distractors and fallback != str(correct_value):
                    result.append(fallback)
                    distractors.add(fallback)
                else:
                    break
        
        return result

    def _get_unit_display(self, unit: str) -> str:
        """
        Get a display name for a unit
        """
        # Check if it's a special Dangme term
        if unit in self.english_translations:
            return self.english_translations[unit]
        
        # Check if it's a known unit
        unit_names = {
            'cowry': 'cowry',
            'kpã̀ã́nũ̄ɔ': 'cowry',
            'kpã': 'cowry',
            'kpã̀é': 'cowry',
            'farthing': 'farthing',
            'penny': 'penny',
            'tɔkpoo': 'tɔkpoo',
            'tàákpòó': 'tɔkpoo',
            'cedi': 'cedi',
            'pã́õ̀': 'pound sterling',
            'pɔ̃́ɔ̃': 'pound sterling',
            'kpã̀ã́kē': '1 farthing',
            'kpã̀ényɔ̃': '2 farthings',
            'kpã̀étɛ̃̄': '3 farthings',
            'kpã̀ã́yūɛ': '4 strings / 1 penny',
            'kpã̀ã́nũ̄ɔ kpã̀ã́nũ̄ɔ': '5 strings of cowries',
            'kpã̀nyɛ̃̀ngmá': '10 strings / 1.5 pence',
            'kpã̀nɛ̀ɛ': '9 strings / 2 pennies and 1 farthing',
            'kpã̀nɛ̃ɛ̃': '9 strings / 2 pennies and 1 farthing'
        }
        
        return unit_names.get(unit, unit)

    def get_question(self, level: int = 1, format_type: str = 'numerals') -> Dict:
        """
        Generates a currency question.
        Level 1 to 6.
        """
        if level < 1 or level > 6:
            level = 1

        # Define level ranges
        LEVEL_RANGES = {
            1: {'min': 1, 'max': 10},
            2: {'min': 10, 'max': 50},
            3: {'min': 50, 'max': 100},
            4: {'min': 100, 'max': 1000},
            5: {'min': 1000, 'max': 10000},
            6: {'min': 10000, 'max': 100000}
        }

        config = LEVEL_RANGES[level]
        base_value = random.randint(config['min'], config['max'])

        # Select a random conversion type appropriate for this level
        conversion_type = random.choice(self.level_conversions[level])

        # Parse the conversion type (format: "from_unit_to_to_unit")
        parts = conversion_type.split('_to_')
        from_unit = parts[0]
        to_unit = parts[1]

        # Perform the conversion
        try:
            correct_value = self.convert(base_value, from_unit, to_unit)
        except Exception as e:
            logger.error(f"Conversion error in get_question: {e}")
            # Fallback to identity conversion
            correct_value = float(base_value)
            to_unit = from_unit

        # Format the correct answer according to the requested format
        if format_type == 'numerals':
            correct_answer_str = self.format_number(correct_value, format_type)
        else:  # 'words'
            # For currency display in words, we want the Dangme currency term
            # Convert correct_value (in target unit) to cowry equivalent, then format
            cowry_equivalent = correct_value * self.factors[to_unit]
            correct_answer_str = self.format_currency_cowry_value(cowry_equivalent)

        # Generate distractors based on the correct value
        distractors = self._generate_currency_distractors(correct_value, format_type, to_unit)

        # Create options list (correct answer + distractors) and shuffle
        options = [correct_answer_str] + distractors
        random.shuffle(options)

        # Build the question text
        from_display = self._get_unit_display(from_unit)
        to_display = self._get_unit_display(to_unit)
        # Avoid confusing same-name display (e.g. cowry vs kpã both showing "cowry")
        if from_unit == to_unit:
            to_unit = 'cowry' if from_unit != 'cowry' else 'tɔɔkpɔɔ'
            to_display = self._get_unit_display(to_unit)
            correct_value = self.convert(base_value, from_unit, to_unit)
            cowry_equivalent = correct_value * self.factors[to_unit]
            correct_answer_str = self.format_number(correct_value, format_type) if format_type == 'numerals' else self.format_currency_cowry_value(cowry_equivalent)
            distractors = self._generate_currency_distractors(correct_value, format_type, to_unit)
            options = [correct_answer_str] + distractors
            random.shuffle(options)
        if from_display.strip().lower() == to_display.strip().lower():
            # Use the actual unit key to disambiguate.
            if from_unit != 'cowry':
                from_display = from_unit
            if to_unit != 'cowry' and to_display.strip().lower() == from_display.strip().lower():
                to_display = to_unit
            if from_display.strip().lower() == to_display.strip().lower():
                from_display = from_unit
                to_display = to_unit

        # Format the amount display
        if format_type == 'words':
            try:
                amount_display = number_translator.translate(base_value) if base_value < 100 else str(base_value)
            except Exception:
                amount_display = str(base_value)
        else:
            amount_display = str(base_value)

        question_text = f"Convert {amount_display} {from_display} to {to_display}"

        return {
            'success': True,
            'amount': float(base_value),
            'dangme': correct_answer_str,
            'numeral': self.format_number(correct_value, 'numerals'),
            'options': options,
            'correct_answer': correct_answer_str,
            'question': question_text,
            'level': level,
            'format': format_type,
            'from_unit': from_unit,
            'to_unit': to_unit,
            'from_display': from_display,
            'to_display': to_display,
            'dangme_display': self.format_currency_cowry_value(base_value * self.factors[from_unit]),
            'base_value': base_value,
            'cowry_equivalent': base_value * self.factors[from_unit]
        }

    def get_dangme_display(self, cowry_value: float) -> str:
        """
        Get the Dangme display for a cowry value.
        """
        if cowry_value in self.special_terms:
            return self.special_terms[cowry_value]
        
        # Try to find the unit name
        for unit, factor in self.factors.items():
            if factor == cowry_value and unit in self.english_translations:
                return unit
        
        # Fallback to generic format
        return self.format_currency_cowry_value(cowry_value)

    def get_english_translation(self, dangme_term: str) -> str:
        """
        Get the English translation for a Dangme currency term.
        """
        return self.english_translations.get(dangme_term, dangme_term)

    def get_all_units(self) -> List[Dict]:
        """
        Get all currency units with their details.
        """
        units = []
        for unit, factor in self.factors.items():
            units.append({
                'dangme': unit,
                'english': self.english_translations.get(unit, unit),
                'cowry_value': factor
            })
        return units

    def get_stats(self) -> Dict:
        """
        Get statistics about the currency system.
        """
        return {
            'total_units': len(self.factors),
            'special_terms': len(self.special_terms),
            'levels': len(self.level_conversions),
            'units': list(self.factors.keys())
        }


# Singleton helper
_currency_system = None

def get_currency_system() -> HistoricalCurrencySystem:
    global _currency_system
    if _currency_system is None:
        _currency_system = HistoricalCurrencySystem()
    return _currency_system

def reset_currency_system():
    """
    Force reset the singleton instance to clear cache
    """
    global _currency_system
    _currency_system = None
    logger.info("🔄 Currency system cache cleared")
    return True

def get_fresh_currency_system():
    """
    Get a fresh instance of the currency system (clears cache)
    """
    reset_currency_system()
    return get_currency_system()