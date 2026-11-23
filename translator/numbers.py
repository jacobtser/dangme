class DangmeNumberTranslator:
    def __init__(self):
        self.base = {
            1: "kákē", 2: "ényɔ̃", 3: "étɛ̃̄", 4: "éywiɛ", 
            5: "énũɔ̃̄", 6: "ékpa", 7: "kpaagō", 8: "kpaanyɔ̃", 9: "nɛ̃̄ɛ̃̄"
        }
        self.ten = "nyɔ̃ngmã́"
        self.hundred = "lafá"
        self.thousand = "akpé"
        self.million = "ayɔ"
        self.zero = "ékō bé"
        self.ke = "kɛ"
        self.e_nya = "e nyã"
        
        self.tens = {
            20: "nyĩngmĩ́ ényɔ̃", 30: "nyĩngmĩ́ étɛ̃̄", 40: "nyĩngmĩ́ éywiɛ",
            50: "nyĩngmĩ́ énũɔ̃", 60: "nyĩngmĩ́ ékpa", 70: "nyĩngmĩ́ kpaagō",
            80: "nyĩngmĩ́ kpaanyɔ̃", 90: "nyĩngmĩ́ nɛ̃̄ɛ̃̄"
        }

    def is_number(self, text):
        text = text.strip().replace(',', '')
        if not text: return False
        # Handles integers and simple decimals
        return text.replace('.', '', 1).replace('-', '', 1).isdigit()

    def translate(self, number):
        if isinstance(number, str):
            number = number.replace(',', '')
            if '.' in number:
                return self._translate_decimal(number)
            try:
                number = int(number)
            except ValueError:
                return None
        
        if number == 0: return self.zero
        if number < 0: return f"hĩɔ̃ {self.translate(abs(number))}"
        
        return self._translate_int(number)

    def _translate_int(self, num):
        if num <= 9: return self.base[num]
        if num == 10: return self.ten
        if 11 <= num <= 19: return f"{self.ten} {self.ke} {self.base[num-10]}"
        if num in self.tens: return self.tens[num]
        if 21 <= num <= 99:
            t = (num // 10) * 10
            return f"{self.tens[t]} {self.ke} {self.base[num % 10]}"
        if num == 100: return self.hundred
        if 101 <= num <= 999:
            h = num // 100
            r = num % 100
            prefix = self.hundred if h == 1 else f"{self.hundred} {self.base[h]}"
            if r == 0: return prefix
            return f"{prefix} {self.ke} {self._translate_int(r)}"
        if num == 1000: return self.thousand
        if 1001 <= num <= 999999:
            th = num // 1000
            r = num % 1000
            prefix = self.thousand if th == 1 else f"{self._translate_int(th)} {self.thousand}"
            if r == 0: return prefix
            return f"{prefix} {self.ke} {self.e_nya} {self._translate_int(r)}"
        # Magnitudes (millions and beyond): ayɔ (10^6), ayɔ akpé (10^9),
        # ayɔ lele kpé (10^12), ayɔ mĩ ayɔ (10^15), ... cycle repeats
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
                magnitude_part = f"{magnitude_part} {self._translate_int(multiplier)}"
            if remainder == 0:
                return magnitude_part
            return f"{magnitude_part} {self.ke} {self.e_nya} {self._translate_int(remainder)}"
        return str(num)

    def _magnitude_word(self, k):
        """Dangme magnitude word for 10^(6+3k): ayɔ, ayɔ akpé, ayɔ lele kpé,
        ayɔ mĩ ayɔ, ... (cycle repeats every 3 magnitudes)"""
        suffixes = ["", " akpé", " lele kpé"]
        return "ayɔ" + " mĩ ayɔ" * (k // 3) + suffixes[k % 3]

    def _translate_decimal(self, number_str):
        parts = number_str.split('.')
        integer_part = int(parts[0])
        decimal_part = parts[1]

        # 1.7 -> "kákē kɛ ngmlóbí kpaagō": the connector is spoken before
        # the decimal marker.  0.5 -> "ngmlóbí énũɔ̃̄" (no connector needed).
        if integer_part == 0:
            res = "ngmlóbí"
        else:
            res = f"{self.translate(integer_part)} {self.ke} ngmlóbí"
        for digit in decimal_part:
            res += f" {self.base.get(int(digit), 'ékō' if digit == '0' else digit)}"
        return res
