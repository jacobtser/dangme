from .rules import DangmeRuleTranslator
from .numbers import DangmeNumberTranslator
import json
import os
import sys
import urllib.error
import urllib.request

# Use the new trained MarianMT model via inference.py
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from config import BEST_MODEL_DIR
from inference import Translator as NewTranslator

CT2_MODEL_DIR = os.path.join(os.path.dirname(BEST_MODEL_DIR), "best-ct2-int8")


class CT2Translator:
    """Lightweight CTranslate2 translator for Render free (512MB)."""

    def __init__(self, model_dir: str):
        import ctranslate2
        from transformers import MarianTokenizer

        self.model_dir = model_dir
        self.translator = ctranslate2.Translator(model_dir, compute_type="int8")
        self.tokenizer = MarianTokenizer.from_pretrained(model_dir)

    def translate(self, text, direction="en2dag"):
        if direction != "en2dag":
            raise ValueError(f"CT2 supports en2dag only, got {direction!r}")
        src_tokens = self.tokenizer.convert_ids_to_tokens(self.tokenizer.encode(text.strip()))
        results = self.translator.translate_batch(
            [src_tokens], beam_size=4, max_decoding_length=128
        )
        tokens = results[0].hypotheses[0]
        token_ids = self.tokenizer.convert_tokens_to_ids(tokens)
        translation = self.tokenizer.decode(token_ids, skip_special_tokens=True)
        return {"translation": translation, "provider": "ctranslate2", "model": self.model_dir}

    def translate_scored(self, text, alternatives=4):
        """Best-first hypotheses, each with a 0-1 ``confidence``.

        Uses the same beam search as ``translate`` (beam 4, max length 128), so
        the first hypothesis is exactly what ``translate`` returns; the extra
        hypotheses come from the same search. Confidence is the model's average
        per-token probability: a guide to certainty, not proof of correctness.
        """
        import math

        count = max(1, min(int(alternatives), 4))
        src_tokens = self.tokenizer.convert_ids_to_tokens(self.tokenizer.encode(text.strip()))
        results = self.translator.translate_batch(
            [src_tokens],
            beam_size=4,
            max_decoding_length=128,
            num_hypotheses=count,
            return_scores=True,
        )
        out = []
        for tokens, score in zip(results[0].hypotheses, results[0].scores):
            token_ids = self.tokenizer.convert_tokens_to_ids(tokens)
            decoded = self.tokenizer.decode(token_ids, skip_special_tokens=True).strip()
            out.append({"text": decoded, "confidence": round(min(1.0, math.exp(score)), 3)})
        return out


class HFInferenceTranslator:
    """Fallback neural translator using Hugging Face Inference API.

    Used when the local MarianMT checkpoint is unavailable (e.g. Render free 512MB),
    where loading torch+transformers+model in-process is not reliable.
    """

    def __init__(self, model_id: str, token: str | None = None, timeout: int = 60):
        self.model_id = model_id.strip()
        self.token = (token or "").strip() or None
        self.timeout = timeout

    def translate(self, text, direction="en2dag"):
        if direction != "en2dag":
            raise ValueError(f"HF fallback supports en2dag only, got {direction!r}")
        payload = json.dumps({"inputs": text, "options": {"wait_for_model": True}}).encode("utf-8")
        headers = {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "User-Agent": "dangme-legacy-translation/1.0",
        }
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"

        last_error = None
        for base in (
            "https://router.huggingface.co/hf-inference/models",
            "https://api-inference.huggingface.co/models",
        ):
            url = f"{base}/{self.model_id}"
            req = urllib.request.Request(url, data=payload, headers=headers, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    body = json.loads(resp.read().decode("utf-8"))
                if isinstance(body, dict) and body.get("error"):
                    last_error = RuntimeError(str(body["error"]))
                    continue
                if isinstance(body, list) and body:
                    item = body[0] if isinstance(body[0], dict) else {}
                    translated = item.get("translation_text") or item.get("generated_text")
                    if translated:
                        return {"translation": translated, "provider": "hf-inference", "model": self.model_id}
                last_error = RuntimeError(f"Unexpected HF response: {type(body).__name__}")
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", errors="replace")[:300]
                last_error = RuntimeError(f"HF HTTP {e.code}: {detail}")
            except Exception as e:
                last_error = e
        raise RuntimeError(f"HF inference failed for {self.model_id}: {last_error}")


class TranslationService:
    def __init__(self, 
                 corpus_path='MODEL TRAINER.json'):
        self.rules = DangmeRuleTranslator(corpus_path)
        self.numbers = DangmeNumberTranslator()
        self._neural = None
        self._ct2_neural = None
        self._ct2_checked = False
        self._hf_neural = None
        self._hf_neural_checked = False
        self.last_method = "none"

    def _get_ct2_neural(self):
        if self._ct2_checked:
            return self._ct2_neural
        self._ct2_checked = True
        try:
            model_dir = CT2_MODEL_DIR
            if os.path.exists(os.path.join(model_dir, "model.bin")):
                self._ct2_neural = CT2Translator(model_dir=model_dir)
                print(f"CT2 neural model loaded: {model_dir}")
        except Exception as e:
            print(f"CT2 neural model unavailable: {e}")
            self._ct2_neural = None
        return self._ct2_neural
        
    def _get_neural(self):
        if self._neural is None:
            try:
                model_dir = BEST_MODEL_DIR
                if os.path.exists(os.path.join(model_dir, "config.json")):
                    t = NewTranslator(model_dir=model_dir)
                    t.load()
                    self._neural = t
            except Exception as e:
                print(f"Neural model unavailable: {e}")
        return self._neural

    def _get_hf_neural(self):
        if self._hf_neural_checked:
            return self._hf_neural
        self._hf_neural_checked = True
        model_id = (
            os.getenv("HF_TRANSLATION_MODEL_ID")
            or os.getenv("HF_MODEL_ID")
            or ""
        ).strip()
        if not model_id:
            return None
        token = (
            os.getenv("HF_TOKEN")
            or os.getenv("HUGGINGFACEHUB_API_TOKEN")
            or os.getenv("HF_API_TOKEN")
            or ""
        ).strip() or None
        try:
            self._hf_neural = HFInferenceTranslator(model_id=model_id, token=token)
            print(f"HF translation fallback configured: {model_id}")
        except Exception as e:
            print(f"HF translation fallback unavailable: {e}")
            self._hf_neural = None
        return self._hf_neural
        
    def _num_to_english(self, n):
        if isinstance(n, str):
            if '.' in n:
                parts = n.split('.')
                return f"{self._num_to_english(parts[0])} point " + " ".join(self._num_to_english(d) for d in parts[1])
            try:
                n = int(n)
            except ValueError:
                return n
                
        if n < 0:
            return f"minus {self._num_to_english(abs(n))}"
        if n == 0:
            return "zero"
            
        ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
                "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
        tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
        
        if n < 20:
            return ones[n]
        if n < 100:
            return tens[n // 10] + ("-" + ones[n % 10] if n % 10 != 0 else "")
        if n < 1000:
            return ones[n // 100] + " hundred" + (" and " + self._num_to_english(n % 100) if n % 10 != 0 else "")

        english_magnitudes = [
            "thousand", "million", "billion", "trillion", "quadrillion",
            "quintillion", "sextillion", "septillion", "octillion", "nonillion",
            "decillion", "undecillion", "duodecillion", "tredecillion", "quattuordecillion",
            "quindecillion", "sexdecillion", "septendecillion", "octodecillion", "novemdecillion",
            "vigintillion"
        ]
        k = 0
        mag = 1000
        while mag * 1000 <= n:
            mag *= 1000
            k += 1
        if k >= len(english_magnitudes):
            return str(n)
        result = f"{self._num_to_english(n // mag)} {english_magnitudes[k]}"
        if n % mag != 0:
            result += f" {self._num_to_english(n % mag)}"
        return result

    def translate(self, text, from_lang='auto', to_lang='english'):
        if not text or not text.strip():
            self.last_method = "none"
            return ""
            
        text = text.strip()
        
        if self.numbers.is_number(text):
            self.last_method = "number"
            if to_lang == 'dangme':
                return self.numbers.translate(text)
            else:
                return self._num_to_english(text)
            
        if from_lang == 'auto':
            words = text.lower().split()
            dangme_words = set(self.rules.translations.get('dangme_to_english', {}).keys())
            dangme_matches = sum(1 for w in words if w in dangme_words)
            if dangme_matches > 0:
                from_lang = 'dangme'
                to_lang = 'english'
            else:
                from_lang = 'english'
                to_lang = 'dangme'

        # Process translation with numbers using placeholders
        import re
        num_matches = re.findall(r'\d+\.\d+|\d+', text)
        if num_matches:
            temp_text = text
            placeholders = []
            for idx, num in enumerate(num_matches):
                placeholder = f"numplaceholder{idx}"
                placeholders.append((placeholder, num))
                temp_text = temp_text.replace(num, placeholder, 1)
                
            translated_temp = self._translate_internal(temp_text, from_lang, to_lang)
            
            # Clean up brackets around placeholders
            for placeholder, _ in placeholders:
                translated_temp = re.sub(r'\[\s*' + re.escape(placeholder) + r'\s*\]', placeholder, translated_temp, flags=re.IGNORECASE)
                
            # Restore translated numbers
            for placeholder, original_num in placeholders:
                if to_lang == 'dangme':
                    translated_num = self.numbers.translate(original_num)
                else:
                    translated_num = self._num_to_english(original_num)
                
                pattern = re.compile(re.escape(placeholder), re.IGNORECASE)
                translated_temp = pattern.sub(translated_num, translated_temp)
                
            return translated_temp
        else:
            return self._translate_internal(text, from_lang, to_lang)

    def _translate_internal(self, text, from_lang, to_lang):
        # The trained MarianMT model is English -> Dangme only; there is no
        # reverse checkpoint, and the `direction` flag is just metadata (it
        # does not switch the model). So we only use the neural model when we
        # are translating *into* Dangme. Feeding Dangme text into it returns
        # nonsense, so Dangme -> English goes through the dictionary below.
        if from_lang != 'dangme':
            ct2_neural = self._get_ct2_neural()
            if ct2_neural:
                try:
                    result = ct2_neural.translate(text, direction="en2dag")
                    if result and result.get('translation') and result['translation'] != text:
                        self.last_method = "neural-ct2"
                        return result['translation']
                except Exception as e:
                    print(f"CT2 translation failed: {e}")
            neural = self._get_neural()
            if neural:
                try:
                    result = neural.translate(text, direction="en2dag")
                    if result and result.get('translation') and result['translation'] != text:
                        self.last_method = "neural"
                        return result['translation']
                except Exception:
                    pass
            hf_neural = self._get_hf_neural()
            if hf_neural:
                try:
                    result = hf_neural.translate(text, direction="en2dag")
                    if result and result.get('translation') and result['translation'] != text:
                        self.last_method = "neural-hf"
                        return result['translation']
                except Exception as e:
                    print(f"HF translation fallback failed: {e}")

        if from_lang == 'dangme':
            result = self.rules.translate_dangme_to_english(text)
            self.last_method = "rule-based"
            return result if result else text
        else:
            result = self.rules.translate_english_to_dangme(text)
            self.last_method = "rule-based"
            return result if result else text


    def find_similar_words(self, word, language='dangme'):
        if language == 'dangme':
            dictionary = self.rules.translations['dangme_to_english'].keys()
        else:
            dictionary = self.rules.translations['english_to_dangme'].keys()
            
        from difflib import get_close_matches
        return get_close_matches(word.lower(), dictionary, n=5, cutoff=0.6)

    def add_translation(self, dangme, english):
        return self.rules.add_translation(dangme, english)

# Global singleton
_service = None

def get_translator_service():
    global _service
    if _service is None:
        _service = TranslationService()
    return _service
