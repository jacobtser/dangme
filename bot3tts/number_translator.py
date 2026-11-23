"""
DANGME NUMBER TRANSLATOR - INTERACTIVE MODE
Type any number and get instant Dangme translation
Type 'quit' to exit
"""

class DangmeNumberTranslator:
    def __init__(self):
        # Base numbers 1-9
        self.base = {
            1: "kákē",
            2: "ényɔ̃",
            3: "étɛ̃̄",
            4: "éywiɛ", 
            5: "énũɔ̃̄",
            6: "ékpa",
            7: "kpaagō",
            8: "kpaanyɔ̃",
            9: "nɛ̃̄ɛ̃̄"
        }
        
        # Special numbers
        self.ten = "nyɔ̃ngmã́"           # 10
        self.hundred = "lafá"             # 100
        self.thousand = "akpé"            # 1000
        self.million = "ayɔ"              # 1,000,000
        
        # Decimal words
        self.decimal_marker = "ngmlóbí"   # word for decimal point
        self.decimal_connector = "kɛ"      # connector for whole + decimal
        
        # Decimal digits (0.1 through 0.9)
        self.decimal_digits = {
            1: f"{self.decimal_marker} {self.base[1]}",
            2: f"{self.decimal_marker} {self.base[2]}",
            3: f"{self.decimal_marker} {self.base[3]}",
            4: f"{self.decimal_marker} {self.base[4]}",
            5: f"{self.decimal_marker} {self.base[5]}",
            6: f"{self.decimal_marker} {self.base[6]}",
            7: f"{self.decimal_marker} {self.base[7]}",
            8: f"{self.decimal_marker} {self.base[8]}",
            9: f"{self.decimal_marker} {self.base[9]}"
        }
        
        # Tens 20-90
        self.tens = {
            20: "nyĩngmĩ́ ényɔ̃",
            30: "nyĩngmĩ́ étɛ̃̄",
            40: "nyĩngmĩ́ éywiɛ",
            50: "nyĩngmĩ́ énũɔ̃",
            60: "nyĩngmĩ́ ékpa",
            70: "nyĩngmĩ́ kpaagō",
            80: "nyĩngmĩ́ kpaanyɔ̃",
            90: "nyĩngmĩ́ nɛ̃̄ɛ̃̄"
        }
        
        # Connectors
        self.ke = "kɛ"
        self.e_nya = "e nyã"
        
        # Zero
        self.zero = "ekō bé"
        
        # Magnitudes (English short-scale names)
        self.magnitudes = [
            (10**15, "quadrillion"),
            (10**12, "trillion"),
            (10**9, "billion"),
            (10**6, "million")
        ]
    
    def translate_decimal(self, number_str):
        """Translate decimal numbers to Dangme.
        The decimal point is 'ngmlóbí' and every digit after the point is
        spoken individually (no 'kɛ' connector before the point)."""
        if '.' not in number_str:
            return self.translate(int(number_str))
        
        parts = number_str.split('.')
        integer_part = int(parts[0])
        decimal_part = parts[1]
        
        out = []
        if integer_part != 0:
            out.append(self.translate(integer_part))
            out.append(self.decimal_connector)
        out.append(self.decimal_marker)
        for ch in decimal_part:
            d = int(ch)
            if d == 0:
                out.append(self.zero)
            else:
                out.append(self.base[d])
        return ' '.join(out)
    
    def translate(self, number):
        """Translate any number to Dangme"""
        
        # Handle string inputs
        if isinstance(number, str):
            if '.' in number:
                return self.translate_decimal(number)
            else:
                try:
                    return self._translate(int(number))
                except ValueError:
                    return f"Invalid number: {number}"
        
        # Handle float
        if isinstance(number, float):
            if number.is_integer():
                return self._translate(int(number))
            decimal_str = str(number)
            if '.' in decimal_str:
                return self.translate_decimal(decimal_str)
            return self._translate(int(number))
        
        # Handle negative numbers
        if number < 0:
            return f"hĩɔ̃ {self._translate(abs(number))}"
        
        # Handle zero
        if number == 0:
            return self.zero
        
        return self._translate(number)
    
    def _translate(self, num):
        # Zero
        if num == 0:
            return self.zero

        # 1-9
        if 1 <= num <= 9:
            return self.base[num]
        
        # 10
        if num == 10:
            return self.ten
        
        # 11-19
        if 11 <= num <= 19:
            return f"{self.ten} {self.ke} {self.base[num-10]}"
        
        # 20,30,40,...90
        if num in self.tens:
            return self.tens[num]
        
        # 21-99
        if 21 <= num <= 99:
            tens = (num // 10) * 10
            return f"{self.tens[tens]} {self.ke} {self.base[num % 10]}"
        
        # 100
        if num == 100:
            return self.hundred
        
        # 101-199
        if 101 <= num <= 199:
            return f"{self.hundred} {self.ke} {self._translate(num - 100)}"
        
        # 200-999
        if 200 <= num <= 999:
            hundreds = num // 100
            remainder = num % 100
            if remainder == 0:
                return f"{self.hundred} {self.base[hundreds]}"
            return f"{self.hundred} {self.base[hundreds]} {self.ke} {self._translate(remainder)}"
        
        # 1000
        if num == 1000:
            return self.thousand
        
        # 1001-1999
        if 1001 <= num <= 1999:
            return f"{self.thousand} {self.ke} {self.e_nya} {self._translate(num - 1000)}"
        
        # 2000-9999
        if 2000 <= num <= 9999:
            thousands = num // 1000
            remainder = num % 1000
            if remainder == 0:
                return f"{self.thousand} {self.base[thousands]}"
            return f"{self.thousand} {self.base[thousands]} {self.ke} {self.e_nya} {self._translate(remainder)}"
        
        # 10000-999999
        if 10000 <= num <= 999999:
            thousands = num // 1000
            remainder = num % 1000
            if remainder == 0:
                return f"{self._translate(thousands)} {self.thousand}"
            return f"{self._translate(thousands)} {self.thousand} {self.ke} {self.e_nya} {self._translate(remainder)}"
        
        # Handle large magnitudes (millions and beyond)
        if num >= 1000000:
            k = 0
            mag = 1000000
            while mag * 1000 <= num:
                mag *= 1000
                k += 1
            magnitude_part = self._magnitude_word(k)
            multiplier = num // mag
            remainder = num % mag
            if multiplier > 1:
                magnitude_part = f"{magnitude_part} {self._translate(multiplier)}"
            if remainder == 0:
                return magnitude_part
            else:
                return f"{magnitude_part} {self.ke} {self.e_nya} {self._translate(remainder)}"
        
        return str(num)

    def _magnitude_word(self, k):
        """Dangme magnitude word for 10^(6+3k):
        ayɔ, ayɔ akpé, ayɔ lele kpé, ayɔ mĩ ayɔ, ayɔ mĩ ayɔ akpé, ... (cycle repeats)"""
        suffixes = ["", " akpé", " lele kpé"]
        return "ayɔ" + " mĩ ayɔ" * (k // 3) + suffixes[k % 3]

    def to_dangme(self, number):
        """Helper for game numbering compatibility"""
        return self.translate(number)
        
    def to_english(self, number):
        """Convert integer/float to English words for game numbering compatibility"""
        if isinstance(number, str):
            if '.' in number:
                parts = number.split('.')
                return f"{self.to_english(parts[0])} point " + " ".join(self.to_english(d) for d in parts[1])
            try:
                number = int(number)
            except ValueError:
                return number
                
        if isinstance(number, float):
            if number.is_integer():
                number = int(number)
            else:
                return self.to_english(str(number))
                
        if number < 0:
            return f"minus {self.to_english(abs(number))}"
        if number == 0:
            return "zero"
            
        ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
                "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
        tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
        
        if number < 20:
            return ones[number]
        if number < 100:
            return tens[number // 10] + ("-" + ones[number % 10] if number % 10 != 0 else "")
        if number < 1000:
            return ones[number // 100] + " hundred" + (" and " + self.to_english(number % 100) if number % 100 != 0 else "")
        
        english_magnitudes = [
            "thousand", "million", "billion", "trillion", "quadrillion",
            "quintillion", "sextillion", "septillion", "octillion", "nonillion",
            "decillion", "undecillion", "duodecillion", "tredecillion", "quattuordecillion",
            "quindecillion", "sexdecillion", "septendecillion", "octodecillion", "novemdecillion",
            "vigintillion"
        ]
        k = 0
        mag = 1000
        while mag * 1000 <= number:
            mag *= 1000
            k += 1
        if k >= len(english_magnitudes):
            return str(number)
        result = f"{self.to_english(number // mag)} {english_magnitudes[k]}"
        if number % mag != 0:
            result += f" {self.to_english(number % mag)}"
        return result



# ============================================================
# REQUIRED FUNCTIONS FOR routes.py
# ============================================================

# Create the global instance
number_translator = DangmeNumberTranslator()

def is_number(text):
    """Check if text is a number (integer or decimal)"""
    if not text:
        return False
    text = str(text).strip()
    # Check for integer
    if text.isdigit():
        return True
    # Check for decimal
    if '.' in text:
        parts = text.split('.')
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            return True
    # Check for negative numbers
    if text.startswith('-') and text[1:].isdigit():
        return True
    if text.startswith('-') and '.' in text[1:]:
        parts = text[1:].split('.')
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            return True
    return False

def translate_number(text):
    """Translate a number to Dangme"""
    try:
        if '.' in text:
            return number_translator.translate_decimal(text)
        else:
            return number_translator.translate(int(text))
    except Exception as e:
        return text


# ============================================================
# JSON INTEGRATION FUNCTION
# ============================================================

def get_translation(key, json_data, translator):
    """Get translation for any key - numbers handled by Python translator"""
    if is_number(key):
        return translate_number(key)
    
    # Otherwise, look up in JSON
    dangme_data = json_data.get('dangme_to_english', {})
    if key in dangme_data:
        val = dangme_data[key]
        if isinstance(val, list):
            return val[0]
        return val
    return key


# ============================================================
# INTERACTIVE MODE (for testing)
# ============================================================

if __name__ == "__main__":
    translator = DangmeNumberTranslator()
    
    print("=" * 60)
    print("DANGME NUMBER TRANSLATOR - TEST MODE")
    print("=" * 60)
    
    # Test the required functions
    print("\n📝 Testing required functions:")
    print(f"  is_number('123') = {is_number('123')}")
    print(f"  is_number('0.5') = {is_number('0.5')}")
    print(f"  is_number('abc') = {is_number('abc')}")
    
    print("\n📝 Testing number translations:")
    print(f"  1 → {translate_number('1')}")
    print(f"  10 → {translate_number('10')}")
    print(f"  100 → {translate_number('100')}")
    print(f"  0.5 → {translate_number('0.5')}")
    print(f"  25.8 → {translate_number('25.8')}")
    
    print("\n" + "=" * 60)
    print("Interactive mode - Type numbers to translate, 'quit' to exit")
    print("=" * 60)
    
    while True:
        try:
            user_input = input("\nEnter number: ").strip().lower()
            
            if user_input in ['quit', 'exit', 'q']:
                print("Goodbye!")
                break
            
            if user_input:
                if is_number(user_input):
                    result = translate_number(user_input)
                    print(f"{user_input} → {result}")
                else:
                    print(f"❌ '{user_input}' is not a recognized number format")
                
        except KeyboardInterrupt:
            print("\nGoodbye!")
            break
        except Exception as e:
            print(f"❌ Error: {e}")

    # Alias for backward compatibility
NumberTranslator = DangmeNumberTranslator