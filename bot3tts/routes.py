# routes.py - FULLY UPDATED WITH NEW TRANSLATION SYSTEM + AI CHATBOT

import logging
import threading
from flask import render_template, redirect, url_for, flash, request, jsonify, send_file, send_from_directory, make_response, session, current_app
from flask_login import login_user, login_required, logout_user, current_user
from flask_wtf.csrf import generate_csrf
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db, login_manager, limiter
from models import User, ActivityLog
from translator import get_translator_service
from utils import valid_word_file_map
import os
import re
import unicodedata
import soundfile as sf
import numpy as np
import librosa
from io import BytesIO
from datetime import datetime, timezone
import json
from pathlib import Path
import base64
import torch
import math
import requests
from uuid import uuid4
from game_time_seasons import get_time_seasons_game
from game_math import get_math_game
from game_currency import get_currency_system
from chat_routing import detect_translation_request

# Import the new trained translation system
from inference import Translator as NewTranslator
from proper_noun_guard import get_proper_noun_guard
import config
import translation_models

# Configure logging
logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
file_handler = logging.FileHandler('tts_app.log')
file_handler.setFormatter(formatter)
logger.addHandler(file_handler)

# Audio configuration
audio_dir = os.getenv('AUDIO_DIR', os.path.join(os.path.dirname(__file__), "static/audio_files"))
if not os.path.exists(audio_dir):
    os.makedirs(audio_dir)
    logger.info(f"Created audio directory at {audio_dir}")

# TTS cache configuration
import hashlib
tts_cache_dir = os.path.join(os.path.dirname(__file__), "audio_cache")
os.makedirs(tts_cache_dir, exist_ok=True)
logger.info(f"TTS cache directory: {tts_cache_dir}")

# English neural voices (edge-tts). The default is a warm Nigerian English
# female voice; the rest give learners a choice of accents.
ENGLISH_TTS_VOICES = {
    # African voices first (female then male)
    "en-NG-EzinneNeural": "Ezinne · Nigerian English (female)",
    "en-NG-EbeneNeural": "Ebene · Nigerian English (male)",
    "en-ZA-LeahNeural": "Leah · South African English (female)",
    "en-ZA-TumiNeural": "Tumi · South African English (male)",
    "en-KE-AsiliaNeural": "Asilia · Kenyan English (female)",
    # British voices after African (female then male)
    "en-GB-SoniaNeural": "Sonia · British English (female)",
    "en-GB-RyanNeural": "Ryan · British English (male)",
    "en-GB-LibbyNeural": "Libby · British English (female)",
    # Others (female then male)
    "en-US-AriaNeural": "Aria · American English (female)",
    "en-US-GuyNeural": "Guy · American English (male)",
    "en-US-JennyNeural": "Jenny · American English (female)",
    "en-AU-NatashaNeural": "Natasha · Australian English (female)",
    "en-AU-WilliamNeural": "William · Australian English (male)",
    "en-IN-NeerjaNeural": "Neerja · Indian English (female)",
}
DEFAULT_ENGLISH_VOICE = os.getenv("ENGLISH_TTS_VOICE", "en-NG-EzinneNeural")
english_tts_cache_dir = os.path.join(os.path.dirname(__file__), "english_tts_cache")
os.makedirs(english_tts_cache_dir, exist_ok=True)

# Bump this whenever the audio grammar changes so stale clips (e.g. decimals
# generated before the 'ngmlóbí' marker existed) are rebuilt.
TTS_CACHE_VERSION = "4"

# Initialize translator service (rule-based fallback)
translator = get_translator_service()

# Names such as Ghana, Accra and Kwame Nkrumah must survive translation
# unchanged, while ordinary nouns that have Dangme equivalents must still be
# translated.  The guard loads proper_nouns.json + translatable_lexicon.json
# and masks protected terms before they reach the translation model.
noun_guard = get_proper_noun_guard()
try:
    noun_guard.add_translatable(
        translator.rules.translations.get('english_to_dangme', {}).keys()
    )
    noun_guard.add_dangme_words(
        translator.rules.translations.get('dangme_to_english', {}).keys()
    )
except Exception as guard_exc:  # pragma: no cover - defensive only
    logger.debug(f"Could not extend noun guard from dictionary: {guard_exc}")

# A small, diacritic-insensitive index of one-word dictionary entries. It lets
# the sentence game show a meaning under every word it can vouch for, without
# inventing glosses for pronouns or grammar words it does not know.
_GLOSS_INDEX = None


def _gloss_key(value):
    # "lɛ." in a sentence is the dictionary word "lɛ".
    normalized = unicodedata.normalize('NFD', (value or '').strip().strip('.,!?;:'))
    normalized = ''.join(ch for ch in normalized if not unicodedata.combining(ch))
    return re.sub(r'\s+', ' ', normalized).strip().casefold()


def _word_gloss_index():
    global _GLOSS_INDEX
    if _GLOSS_INDEX is None:
        index = {}
        try:
            source = translator.rules.translations.get('dangme_to_english', {})
            for dangme, english in source.items():
                parts = str(dangme).split()
                if len(parts) != 1:
                    continue
                key = _gloss_key(parts[0])
                if not key or key in index:
                    continue
                # Dictionary values are lists of meanings: show the first two.
                meanings = english if isinstance(english, list) else [english]
                meanings = [str(m).strip() for m in meanings if str(m).strip()]
                if meanings:
                    index[key] = ", ".join(meanings[:2])
        except Exception as exc:  # pragma: no cover - defensive only
            logger.debug(f"Could not build the word gloss index: {exc}")
        _GLOSS_INDEX = index
    return _GLOSS_INDEX


def _word_glosses(words):
    index = _word_gloss_index()
    return {
        word: index.get(_gloss_key(word), '')
        for word in dict.fromkeys(words or [])
    }


# ============================================================
# NEW NEURAL MODEL INTEGRATION (Trained MarianMT)
# ============================================================

# Global variables for new neural model
new_translator = None
new_translator_loaded = False

def init_new_translator():
    """Initialize the new trained MarianMT model for translation"""
    global new_translator, new_translator_loaded
    
    try:
        model_dir = config.BEST_MODEL_DIR
        if not os.path.exists(os.path.join(model_dir, "config.json")):
            logger.warning(f"No trained model found at {model_dir}. Using rule-based only.")
            new_translator_loaded = False
            return False
        
        logger.info(f"Loading trained translation model from: {model_dir}")
        new_translator = NewTranslator(model_dir=model_dir)
        new_translator.load()
        new_translator_loaded = True
        logger.info("Trained translation model loaded successfully")
        return True
    except Exception as e:
        logger.error(f"Failed to load trained model: {e}")
        new_translator_loaded = False
        return False


# Fast neural translation with a small LRU cache. Greedy decoding keeps
# response times close to what the CLI gives; repeated sentences are served
# from cache instantly.
_neural_cache = {}
_neural_cache_order = []
_neural_cache_max = 500
_neural_lock = threading.Lock()


def _neural_translate(text, direction="en2dag"):
    """Cached, greedy neural translation. Returns the translation or None."""
    if not new_translator_loaded or not new_translator:
        return None
    key = (direction, text)
    with _neural_lock:
        if key in _neural_cache:
            _neural_cache_order.remove(key)
            _neural_cache_order.append(key)
            return _neural_cache[key]
    try:
        neural_result = new_translator.translate(text, direction=direction, num_beams=1)
        translation = None
        if neural_result and neural_result.get('translation') and neural_result['translation'] != text:
            translation = neural_result['translation']
        with _neural_lock:
            _neural_cache[key] = translation
            _neural_cache_order.append(key)
            while len(_neural_cache_order) > _neural_cache_max:
                old = _neural_cache_order.pop(0)
                _neural_cache.pop(old, None)
        return translation
    except Exception as e:
        logger.debug(f"Neural translation failed: {str(e)}")
        return None


# Beam-searched default translation, cached with its confidence and the other
# hypotheses. Dangme has several dialects, so showing the alternatives (and how
# sure the model is about each) is part of the product, not a debug extra.
_neural_scored_cache = {}
_neural_scored_order = []
_neural_scored_max = 300


def _neural_translate_scored(text, direction="en2dag", alternatives=4):
    """Return ``{translation, confidence, alternatives}`` for the default model.

    ``alternatives`` includes a confidence per hypothesis when the model
    exposes beam scores. The caller decides whether the result can be shown
    (for example, masked proper nouns make the alternatives inexact).
    """
    if not new_translator_loaded or not new_translator:
        return None
    key = (direction, text)
    with _neural_lock:
        if key in _neural_scored_cache:
            _neural_scored_order.remove(key)
            _neural_scored_order.append(key)
            return _neural_scored_cache[key]

    try:
        beams = max(2, min(6, int(alternatives)))
        neural_result = new_translator.translate(
            text,
            direction=direction,
            num_beams=beams,
            return_alternatives=beams,
        )
        translation = (neural_result or {}).get('translation') or ''
        if not translation or translation == text:
            payload = None
        else:
            alt_texts = (neural_result or {}).get('alternatives') or []
            alt_confs = (neural_result or {}).get('alternative_confidences') or []
            seen = {translation.strip().casefold()}
            scored_alts = []
            for index, alt in enumerate(alt_texts):
                candidate = (alt or '').strip()
                identity = candidate.casefold()
                if not candidate or identity in seen:
                    continue
                seen.add(identity)
                confidence = alt_confs[index] if index < len(alt_confs) else None
                scored_alts.append({
                    'text': candidate,
                    'confidence': confidence,
                    'source': 'model',
                })
            payload = {
                'translation': translation,
                'confidence': (neural_result or {}).get('confidence'),
                'alternatives': scored_alts,
            }

        with _neural_lock:
            _neural_scored_cache[key] = payload
            _neural_scored_order.append(key)
            while len(_neural_scored_order) > _neural_scored_max:
                old = _neural_scored_order.pop(0)
                _neural_scored_cache.pop(old, None)
        return payload
    except Exception as e:
        logger.debug(f"Scored neural translation failed: {str(e)}")
        return None



def detect_language(text):
    """Detect if text is Dangme or English"""
    try:
        if re.match(r'^[\d,.\s]+$', text):
            return 'english'
        
        dangme_words = set(translator.rules.translations.get('dangme_to_english', {}).keys())
        words = text.lower().split()
        
        if not words:
            return 'english'
        
        dangme_count = sum(1 for w in words if w in dangme_words)
        
        tone_chars = 'áãã̄āã́éēɛ́ɛ̃̄ɛ̄ɛ̃ɛ̃́íĩĩ̄īĩ́óōɔ́ɔ̃ɔ̃̄ɔ̄ɔ̃́úũũ̄ūṹ'
        has_tone = any(c in text for c in tone_chars)
        
        if (dangme_count / len(words) > 0.3) or has_tone:
            return 'dangme'
        
        return 'english'
    except Exception as e:
        logger.debug(f"Language detection error: {str(e)}")
        return 'english'


def _translate_unprotected(text, from_lang, to_lang):
    """Translate text between Dangme and English.

    This is the raw translation path.  Call ``do_translate()`` instead when
    translating user/AI text: that wrapper protects names and untranslatable
    nouns before this function runs.

    The trained MarianMT model is English->Dangme only, so for Dangme->English
    we use the rule-based dictionary and, if that is insufficient, an LLM-based
    translation fallback. This guarantees the chatbot only ever receives English.

    Returns a tuple (translated_text, method_used).
    """
    if not text:
        return "", "none"

    # No translation needed when both languages are the same
    if from_lang == to_lang:
        return text, "none"

    # Pure numbers going to Dangme are handled by the rule-based number system
    if re.match(r'^[\d,.\s]+$', text.strip()) and to_lang == 'dangme':
        result = translator.translate(text, from_lang, to_lang)
        return result, "number"

    # English -> Dangme: the neural model is good at this.
    if new_translator_loaded and to_lang == 'dangme':
        neural_translation = _neural_translate(text, direction="en2dag")
        if neural_translation:
            return neural_translation, "neural"

    # Dangme -> English (or any rule-based path): use the dictionary.
    result = translator.translate(text, from_lang, to_lang)
    method = getattr(translator, 'last_method', 'rule-based')

    # If the rule-based dictionary could not produce a usable translation,
    # fall back to an LLM translator so the chatbot still gets English.
    # NOTE: use <1 bracket> as the "poor" signal. A single bracketed word is
    # normal for unknown terms (a proper noun would be flagged too); two or
    # more bracketed words mean the dictionary barely understood the sentence.
    poor = (not result or result == text or '[Translation not found' in result
            or result.count('[') > 1)
    if to_lang == 'english' and poor:
        llm_translation = _llm_translate_dangme_to_english(text)
        if llm_translation:
            return llm_translation, "llm-fallback"

    if not result or result == text:
        result = translator.translate(text, from_lang, to_lang)
        method = getattr(translator, 'last_method', 'rule-based')
    return result, method


def do_translate(text, from_lang, to_lang):
    """Translate text without changing names or untranslatable nouns.

    Names that exist in ``proper_nouns.json`` (Ghana, Accra, Kwame Nkrumah,
    MTN, ...) are masked before translation and restored afterwards.  Ordinary
    nouns with a known Dangme equivalent are *not* masked, so they are still
    translated normally.  If the model damages a placeholder, the guard falls
    back to translating the sentence in segments around the protected terms.
    """
    if not text:
        return "", "none"

    if (from_lang or '').lower() == (to_lang or '').lower():
        return text, "none"

    try:
        translated, protected_count, method = noun_guard.translate(
            text, from_lang, to_lang, _translate_unprotected
        )
    except Exception as exc:  # pragma: no cover - never break translation
        logger.warning(f"Noun protection failed, translating directly: {exc}")
        return _translate_unprotected(text, from_lang, to_lang)

    if protected_count:
        if not translated:
            translated = text
        method = f"protected+{method}" if method else "protected"
        logger.debug(
            f"Protected {protected_count} name span(s) while translating "
            f"({from_lang}->{to_lang}) via {method}"
        )

    return translated, method


def _ct2_default_scored(text, from_lang, to_lang):
    """Scored English->Dangme translation through the default CT2 model.

    Returns ``None`` when this path does not apply (no CT2 model, or text the
    default path treats specially, such as numbers), so the caller falls back
    to the unchanged ``do_translate``.

    The shown translation is identical to the unscored path: ``translate_scored``
    runs the same beam search and its first hypothesis is what ``translate``
    returns. Only when exactly one model call produced the whole result is its
    confidence reported; alternatives are withheld when a name was masked,
    because they would still contain placeholders.
    """
    if (to_lang or '').lower() != 'dangme' or (from_lang or '').lower() == 'dangme':
        return None
    try:
        ct2 = translator._get_ct2_neural()
    except Exception:  # pragma: no cover - defensive
        ct2 = None
    if ct2 is None or not hasattr(ct2, 'translate_scored'):
        return None

    calls = []

    def translate_ct2(value, _from_lang, _to_lang):
        # Digits and bare numbers keep the service's own number handling.
        if re.search(r'\d', value or ''):
            calls.append(None)
            return _translate_unprotected(value, _from_lang, _to_lang)
        try:
            hypotheses = ct2.translate_scored(value, 4)
        except Exception as exc:  # pragma: no cover - never break translation
            logger.debug(f"CT2 scored translation failed: {exc}")
            hypotheses = []
        best = (hypotheses[0]['text'] if hypotheses else '').strip()
        if not best or best == value.strip():
            calls.append(None)
            return _translate_unprotected(value, _from_lang, _to_lang)
        calls.append(hypotheses)
        return best, 'neural-ct2'

    try:
        translated, protected_count, method = noun_guard.translate(
            text, from_lang, to_lang, translate_ct2
        )
    except Exception as exc:  # pragma: no cover - never break translation
        logger.warning(f"CT2 scored default translation failed: {exc}")
        return None

    if not translated:
        translated = text
    if protected_count:
        method = f"protected+{method}" if method else "protected"

    confidence = None
    alternatives = []
    if len(calls) == 1 and calls[0]:
        hypotheses = calls[0]
        confidence = hypotheses[0]['confidence']
        if not protected_count:
            seen = {translated.strip().casefold().strip(' .!?')}
            for hyp in hypotheses[1:]:
                key = hyp['text'].strip().casefold().strip(' .!?')
                if not hyp['text'].strip() or key in seen:
                    continue
                seen.add(key)
                alternatives.append({
                    'text': hyp['text'].strip(),
                    'confidence': hyp['confidence'],
                    'source': 'model',
                })

    return {
        'translated_text': translated,
        'method': method,
        'model': 'default',
        'needs_review': False, 'model_fallback': None,
        'confidence': confidence,
        'alternatives': alternatives,
    }


def do_translate_scored(text, from_lang, to_lang):
    """Default-path translation with confidence and scored alternatives.

    The English→Dangme model is the one that used to return only text. This
    mirrors ``do_translate`` (proper-noun protection, corpus/rule fallback) and
    adds the model's own confidence plus up to four other hypotheses. When a
    name was masked the alternatives no longer align with the source, so they
    are withheld rather than shown as if they were exact.
    """
    if not text:
        return {
            'translated_text': '', 'method': 'none', 'model': 'default',
            'needs_review': False, 'model_fallback': None,
            'confidence': None, 'alternatives': [],
        }
    if (from_lang or '').lower() == (to_lang or '').lower():
        return {
            'translated_text': text, 'method': 'none', 'model': 'default',
            'needs_review': False, 'model_fallback': None,
            'confidence': None, 'alternatives': [],
        }

    if (to_lang or '').lower() != 'dangme':
        result, method = do_translate(text, from_lang, to_lang)
        return {
            'translated_text': result, 'method': method, 'model': 'default',
            'needs_review': False, 'model_fallback': None,
            'confidence': None, 'alternatives': [],
        }

    # Production (Render free) runs the default model as CT2 int8 through
    # translator/service.py rather than the full MarianMT checkpoint, so score
    # that path directly.
    if not (new_translator_loaded and new_translator):
        ct2_scored = _ct2_default_scored(text, from_lang, to_lang)
        if ct2_scored is not None:
            return ct2_scored

    # Keep the legacy do_translate seam when the neural model cannot provide
    # confidence scores. Existing tests and callers patch do_translate; only the
    # loaded neural English->Dangme path can add scored alternatives.
    if not (new_translator_loaded and new_translator):
        result, method = do_translate(text, from_lang, to_lang)
        return {
            'translated_text': result, 'method': method, 'model': 'default',
            'needs_review': False, 'model_fallback': None,
            'confidence': None, 'alternatives': [],
        }

    scored = {}

    def translate_default_scored(value, _from_lang, _to_lang):
        # Digits keep the number engine in _translate_unprotected (as on the
        # CT2 path); the model must not reword them.
        if re.search(r'\d', value or ''):
            return _translate_unprotected(value, _from_lang, _to_lang)
        payload = _neural_translate_scored(value, 'en2dag')
        if payload:
            scored.clear()
            scored.update(payload)
            return payload['translation'], 'neural:default'
        return _translate_unprotected(value, _from_lang, _to_lang)

    try:
        translated, protected_count, method = noun_guard.translate(
            text, from_lang, to_lang, translate_default_scored
        )
    except Exception as exc:  # pragma: no cover - never break translation
        logger.warning(f"Scored default translation failed: {exc}")
        result, method = do_translate(text, from_lang, to_lang)
        return {
            'translated_text': result, 'method': method, 'model': 'default',
            'needs_review': False, 'model_fallback': None,
            'confidence': None, 'alternatives': [],
        }

    if not translated:
        translated = text
    if protected_count:
        method = f"protected+{method}" if method else "protected"

    return {
        'translated_text': translated,
        'method': method,
        'model': 'default',
        'needs_review': False, 'model_fallback': None,
        'confidence': scored.get('confidence') if not protected_count else None,
        'alternatives': scored.get('alternatives', []) if not protected_count else [],
    }


def _translate_with_optional_model(text, from_lang, to_lang, requested_model):
    """Translate via an opt-in V2 CT2 model, or the unchanged default path.

    Returns ``(payload, status, error)``.  ``payload`` is ``None`` only when the
    request must fail (unknown model id or oversized V2 input).
    """
    try:
        spec = translation_models.resolve_spec(requested_model)
    except translation_models.UnknownTranslationModel as exc:
        return None, 400, str(exc)

    if spec is None:
        return do_translate_scored(text, from_lang, to_lang), 200, None

    if from_lang != spec.from_language or to_lang != spec.to_language:
        result, method = do_translate(text, from_lang, to_lang)
        return (
            {
                "translated_text": result,
                "method": method,
                "model": translation_models.DEFAULT_MODEL_ID,
                "needs_review": False,
                "model_fallback": "direction-not-supported",
            },
            200,
            None,
        )

    # Remember a callback failure for this request.  ProperNounGuard catches
    # callback exceptions and retries on the unmasked text; without this guard,
    # a masked-text TextTooLong could succeed unmasked and lose name protection.
    callback_error = []

    scored = []

    def translate_v2_unprotected(value, _from_lang, _to_lang):
        if callback_error:
            raise callback_error[0]
        try:
            hypotheses = translation_models.translate_with_model_scored(spec, value, 3)
            scored[:] = hypotheses
            translated = hypotheses[0]["text"] if hypotheses else ""
        except Exception as exc:
            callback_error.append(exc)
            raise
        if not translated:
            error = RuntimeError(f"{spec.id} returned no translation")
            callback_error.append(error)
            raise error
        return translated, f"neural:{spec.id}"

    try:
        result, protected_count, guard_method = noun_guard.translate(
            text, from_lang, to_lang, translate_v2_unprotected
        )
        if not result:
            raise RuntimeError(f"{spec.id} returned no translation")
        method = guard_method or f"neural:{spec.id}"
        if protected_count:
            method = f"protected+{method}"
        # Alternatives are only exact when no names were masked out.
        best = scored[0] if scored else {}
        return (
            {
                "translated_text": result,
                "method": method,
                "model": spec.id,
                "needs_review": True,
                "model_fallback": None,
                "confidence": best.get("confidence") if not protected_count else None,
                "alternatives": [
                    {"text": h["text"], "confidence": h["confidence"], "source": "model"}
                    for h in scored[1:]
                ] if not protected_count else [],
            },
            200,
            None,
        )
    except translation_models.TextTooLong as exc:
        return None, 413, str(exc)
    except Exception as exc:
        logger.warning("Optional model %s failed; using default path: %s", spec.id, exc)
        result, method = do_translate(text, from_lang, to_lang)
        return (
            {
                "translated_text": result,
                "method": method,
                "model": translation_models.DEFAULT_MODEL_ID,
                "needs_review": False,
                "model_fallback": "model-failed",
            },
            200,
            None,
        )


# ============================================================
# AI CHATBOT INTEGRATION (from api_gateway.py)
# ============================================================

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")

# Voice Translator speech-to-text. Groq Whisper only writes down the English;
# the client then uses the existing /api/translate pipeline for Dangme.
GROQ_STT_URL = "https://api.groq.com/openai/v1/audio/transcriptions"
GROQ_STT_MODEL = os.getenv("GROQ_STT_MODEL", "whisper-large-v3-turbo")
SPEECH_MAX_BYTES = 12 * 1024 * 1024
SPEECH_AUDIO_TYPES = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
}
SPEECH_EXTENSION_TYPES = {
    "webm": "audio/webm",
    "ogg": "audio/ogg",
    "wav": "audio/wav",
    "m4a": "audio/mp4",
    "mp4": "audio/mp4",
    "mp3": "audio/mpeg",
}


def _looks_like_supported_audio(data):
    """Accept the containers real browsers produce, not just the MIME label."""
    head = data[:16]
    return (
        head.startswith(b"\x1a\x45\xdf\xa3")          # WebM / Matroska
        or head.startswith(b"OggS")                   # Ogg
        or (head.startswith(b"RIFF") and data[8:12] == b"WAVE")  # WAV
        or (len(head) >= 12 and head[4:8] == b"ftyp")  # MP4 / M4A
        or head.startswith(b"ID3")                    # MP3 with ID3 tag
        or head[:2] in (b"\xff\xfb", b"\xff\xf3", b"\xff\xf2")  # raw MP3
    )
# OpenRouter is OpenAI-compatible; the model can be overridden from .env.
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct")
# Free routers/models that keep the assistant working when the account has no
# paid credits. The configured model is tried first, then these in order.
_configured_openrouter_fallbacks = os.getenv("OPENROUTER_FALLBACK_MODELS", "").strip()
if _configured_openrouter_fallbacks:
    OPENROUTER_FALLBACK_MODELS = tuple(
        model.strip()
        for model in _configured_openrouter_fallbacks.split(",")
        if model.strip()
    )
else:
    OPENROUTER_FALLBACK_MODELS = (
        "openrouter/free",
        "nvidia/nemotron-3-ultra-550b-a55b:free",
    )
# Vision models used by the Look & Tell camera feature, tried in order. The
# free models keep the feature working when the OpenRouter account has no
# paid credits; the paid model is the final, highest-quality fallback.
_configured_vision_models = os.getenv("LOOKTOLD_VISION_MODELS", "").strip()
if _configured_vision_models:
    LOOKTOLD_VISION_MODELS = tuple(
        model.strip()
        for model in _configured_vision_models.split(",")
        if model.strip()
    )
else:
    LOOKTOLD_VISION_MODELS = tuple(dict.fromkeys(
        model for model in (
            os.getenv("LOOKTOLD_VISION_MODEL", "").strip()
            or "nvidia/nemotron-3.5-super-vl:free",
            "dots-studio/dots-3-note-preview:free",
            "google/gemini-4-argon",
        ) if model
    ))
api_counter = 0


# ---------------------------------------------------------------------------
# Game word list
# ---------------------------------------------------------------------------
# Games draw from data/game_lexicon.json (scripts/build_game_lexicon.py): short,
# clean dictionary entries, each checked both ways by the Version 2 models. The
# full dictionary still holds long scripture sentences and some poor pairs, so
# it is only the last resort when the lexicon file is missing.
GAME_MIN_SCORE = 0.6
GAME_MIN_SENTENCE_SCORE = 0.75
GAME_MIN_WORDS = 400
_game_source_cache = None


def game_word_source(translator):
    """Return ``{dangme: [english, ...]}`` for the games."""
    global _game_source_cache
    if _game_source_cache is not None:
        return _game_source_cache
    fallback = translator.rules.translations.get('dangme_to_english', {})
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'game_lexicon.json')
    try:
        with open(path, encoding='utf-8') as handle:
            lexicon = json.load(handle) or {}
        words = lexicon.get('words', {})
        sentences = {
            dangme: {'english': [row['english']], 'score': row.get('score')}
            for dangme, row in (lexicon.get('sentences') or {}).items()
            # Unscored rows come from a --no-model build and are kept.
            if row.get('english') and (row.get('score') is None or row['score'] >= GAME_MIN_SENTENCE_SCORE)
        }
    except (OSError, ValueError) as exc:
        logger.warning(f"Game lexicon unavailable, using the full dictionary: {exc}")
        return fallback
    checked = {
        dangme: entry['english'] for dangme, entry in words.items()
        if entry.get('english') and (entry.get('score') or 0) >= GAME_MIN_SCORE
    }
    filtered = {dangme: entry['english'] for dangme, entry in words.items() if entry.get('english')}
    if len(checked) >= GAME_MIN_WORDS:
        base = checked
    elif len(filtered) >= GAME_MIN_WORDS:
        base = filtered
    else:
        return fallback
    # Short checked sentences for the sentence, fill-in and preposition games.
    # Built in full first so no request ever sees a half-filled cache.
    _game_source_cache = {**base, **{k: v['english'] for k, v in sentences.items()}}
    logger.info(f"Games use {len(_game_source_cache)} lexicon words")
    return _game_source_cache


RECENT_LIMIT = 25


def _recent(key):
    """The last questions this learner saw in one game (kept in the session)."""
    return list(session.get(f'recent_{key}', []))


def _remember(key, value):
    items = [v for v in _recent(key) if v != value]
    items.append(value)
    session[f'recent_{key}'] = items[-RECENT_LIMIT:]


# Greetings are said, not asked: the corpus stores some with a "?" that a
# Dangme speaker would not write.
_GREETING_RE = re.compile(
    r"^(good (morning|afternoon|evening|day|night)|welcome|well done)[.!]?$", re.IGNORECASE
)
_CORPUS_INDEX = {}


def _corpus_key(value):
    return unicodedata.normalize('NFC', (value or '')).casefold().strip().strip('.!?;,').strip()


_CORPUS_FILE_CACHE = {}


def _corpus_table(name):
    """A dictionary table from the rules engine, or from data/ when the rules
    engine found no "MODEL TRAINER.json" in its working directory."""
    table = translator.rules.translations.get(name) or {}
    if table:
        return table
    if not _CORPUS_FILE_CACHE:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'MODEL_TRAINER.json')
        try:
            with open(path, encoding='utf-8') as handle:
                _CORPUS_FILE_CACHE.update(json.load(handle))
        except (OSError, ValueError) as exc:
            logger.warning(f"Corpus file unavailable: {exc}")
    return _CORPUS_FILE_CACHE.get(name, {})


def corpus_forms(text, from_lang, to_lang):
    """Every corpus form for an exact phrase, best first; [] when not found."""
    table = {
        ('english', 'dangme'): ('english_to_dangme', 'dangme_to_english'),
        ('dangme', 'english'): ('dangme_to_english', 'english_to_dangme'),
    }.get((from_lang, to_lang))
    if not table:
        return []
    forward_name, reverse_name = table
    indexes = {}
    for name in (forward_name, reverse_name):
        index = _CORPUS_INDEX.get(name)
        if index is None:
            index = {}
            for raw_key, raw_value in _corpus_table(name).items():
                values = raw_value if isinstance(raw_value, list) else [raw_value]
                index.setdefault(_corpus_key(raw_key), []).extend(
                    str(v).strip() for v in values if str(v or '').strip()
                )
            _CORPUS_INDEX[name] = index
        # Local copies: a correction may clear the shared index meanwhile.
        indexes[name] = index
    key = _corpus_key(text)
    forms = list(indexes[forward_name].get(key, []))
    # The reverse table often lists extra forms (other dialects, spellings).
    for other, meanings in indexes[reverse_name].items():
        if any(_corpus_key(m) == key for m in meanings) and other:
            original = next(
                (k for k in _corpus_table(reverse_name) if _corpus_key(k) == other),
                other,
            )
            forms.append(original.strip())
    greeting = bool(_GREETING_RE.match((text if from_lang == 'english' else '').strip()))
    cleaned, seen = [], set()
    for form in forms:
        for part in form.split(',') if len(form.split()) <= 3 else [form]:
            value = part.strip()
            if greeting:
                value = value.rstrip('?').rstrip()
            if value and value.casefold().strip('.!?') not in seen:
                seen.add(value.casefold().strip('.!?'))
                cleaned.append(value)
    # Best form first: no stray Greek letters (typing slips such as "έ" for
    # "ɛ́"), the same end punctuation as the source, a capital like a sentence.
    end = (text or '').strip()[-1:] if (text or '').strip()[-1:] in '?.!' else ''

    def rank(value):
        greek = any('Ͱ' <= ch <= 'Ͽ' for ch in value)
        same_end = bool(end) and value.endswith(end)
        return (greek, not same_end, not value[:1].isupper())

    cleaned.sort(key=rank)
    return cleaned[:8]


def _llm_translate_dangme_to_english(text):
    """Last-resort Dangme->English translation using the LLM as a translator."""
    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "llama-3.3-70b-versatile",
        "messages": [
            {"role": "system", "content": "You are a precise Dangme-to-English translator. Output only the English translation, with no commentary."},
            {"role": "user", "content": "Translate this Dangme sentence to English:\n" + text}
        ],
        "temperature": 0.3,
        "max_tokens": 500
    }
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code == 200:
            eng = response.json()["choices"][0]["message"]["content"].strip().strip('"').strip()
            if eng and len(eng) > 0:
                return eng
    except Exception as e:
        logger.debug(f"LLM Dangme->English translation failed: {str(e)}")
    return None


# Load the new model in the background so server startup is not blocked.
# While it loads, do_translate() transparently falls back to the rule-based
# translator; once loaded, requests automatically use the neural model.
def _load_and_warm_model():
    logger.info("Background: loading trained translation model...")
    if init_new_translator() and new_translator_loaded:
        try:
            _neural_translate("Hello.", direction="en2dag")
            logger.info("Neural translation model warmed up (background)")
        except Exception as e:
            logger.debug(f"Model warm-up skipped: {str(e)}")

threading.Thread(target=_load_and_warm_model, name="model-warmup", daemon=True).start()

SYSTEM_INSTRUCTION = (
    "You are Dangme Buddy, a friendly language-learning assistant for Dangme "
    "(Adangme), a Ga-Dangme language spoken in Ghana. Reply in clear, simple, "
    "straightforward sentences. Be warm and encouraging, and keep answers short "
    "unless the learner asks for detail. Never invent a Dangme spelling, tone "
    "mark or translation: the app's translation system handles real translation "
    "requests. If you are unsure, say so and suggest using the translator or a "
    "native speaker."
)

def _build_messages(prompt):
    return [
        {"role": "system", "content": SYSTEM_INSTRUCTION},
        {"role": "user", "content": prompt}
    ]

def call_groq(prompt):
    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "llama-3.3-70b-versatile",
        "messages": _build_messages(prompt),
        "temperature": 0.7,
        "max_tokens": 500
    }
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code == 200:
            return {"success": True, "response": response.json()["choices"][0]["message"]["content"], "provider": "Groq"}
        else:
            return {"success": False, "error": f"Groq API error: {response.status_code}"}
    except Exception as e:
        return {"success": False, "error": f"Groq error: {str(e)}"}

def call_deepseek(prompt):
    url = "https://api.deepseek.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "deepseek-chat",
        "messages": _build_messages(prompt),
        "temperature": 0.7,
        "max_tokens": 500
    }
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        if response.status_code == 200:
            return {"success": True, "response": response.json()["choices"][0]["message"]["content"], "provider": "DeepSeek"}
        else:
            return {"success": False, "error": f"DeepSeek API error: {response.status_code}"}
    except Exception as e:
        return {"success": False, "error": f"DeepSeek error: {str(e)}"}

def call_openrouter(prompt):
    """OpenAI-compatible fallback used when Groq/DeepSeek are unavailable.

    Tries the configured model first and then the free fallback chain. A 402
    (no credits), 404 (retired model) or 429 (rate limit) moves to the next
    model instead of failing the whole chat.
    """
    if not OPENROUTER_API_KEY:
        return {"success": False, "error": "OpenRouter is not configured"}

    url = "https://openrouter.ai/api/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": os.getenv("PUBLIC_APP_URL", "http://localhost:3100"),
        "X-Title": "Dangme Klanelɔ",
    }
    models = list(dict.fromkeys([OPENROUTER_MODEL, *OPENROUTER_FALLBACK_MODELS]))
    last_error = "OpenRouter returned no choices"
    for model in models:
        payload = {
            "model": model,
            "messages": _build_messages(prompt),
            "temperature": 0.7,
            "max_tokens": 500,
        }
        try:
            response = requests.post(url, json=payload, headers=headers, timeout=45)
            if response.status_code == 200:
                choices = response.json().get("choices") or []
                if choices:
                    return {
                        "success": True,
                        "response": choices[0]["message"]["content"],
                        "provider": f"OpenRouter ({model})",
                    }
                last_error = f"{model}: no choices"
                continue
            last_error = f"{model}: HTTP {response.status_code}"
            logger.info("OpenRouter model %s unavailable (%s)", model, response.status_code)
        except Exception as e:
            last_error = f"{model}: {str(e)}"
            logger.warning("OpenRouter model %s failed: %s", model, e)
    return {"success": False, "error": f"OpenRouter error: {last_error}"}

# ============================================================
# VISION (Look & Tell camera feature)
# ============================================================

def _image_data_url(image_bytes):
    """Return a data URL for raw image bytes (JPEG/PNG/WebP)."""
    ext = "jpeg"
    head = image_bytes[:16].lower()
    if head.startswith(b"\x89PNG"):
        ext = "png"
    elif head.startswith(b"RIFF") and b"WEBP" in image_bytes[:12]:
        ext = "webp"
    elif head.startswith(b"\xff\xd8"):
        ext = "jpeg"
    return f"data:image/{ext};base64," + base64.b64encode(image_bytes).decode("ascii")


def _vision_describe_image(image_bytes):
    """Ask a vision-capable model to name the object in the image.

    Returns a short English label (one or two words) or None when the
    request fails.  The label is then translated by the normal translation
    pipeline, so the vision model only needs to produce English text.
    """
    if not OPENROUTER_API_KEY:
        logger.warning("Look & Tell: no OPENROUTER_API_KEY configured")
        return None
    data_url = _image_data_url(image_bytes)
    payload = {
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are a vision assistant for a language-learning app. "
                    "Look at the image and answer with ONE short English noun "
                    "that names the main object. Output only the word, no "
                    "explanation, no punctuation, no sentence."
                ),
            },
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": "What object is in this image? Answer with one short English word.",
                    },
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            },
        ],
        "temperature": 0.2,
        # Reasoning vision models spend part of this budget on their private
        # analysis before writing the one-word answer.
        "max_tokens": 400,
    }
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": os.getenv("PUBLIC_APP_URL", "http://localhost:3100"),
        "X-Title": "Dangme Look & Tell",
    }

    for model in LOOKTOLD_VISION_MODELS:
        payload["model"] = model
        try:
            response = requests.post(
                "https://openrouter.ai/api/v1/chat/completions",
                json=payload,
                headers=headers,
                timeout=60,
            )
        except Exception as exc:
            logger.warning(f"Look & Tell vision error ({model}): {exc}")
            continue

        if response.status_code != 200:
            logger.warning(
                f"Look & Tell vision failed ({model}): HTTP {response.status_code} "
                f"{response.text[:300]}"
            )
            continue

        try:
            choices = (response.json().get("choices") or [])
        except ValueError:
            choices = []
        if not choices:
            logger.warning(f"Look & Tell vision returned no choices ({model})")
            continue

        label = (choices[0].get("message", {}).get("content") or "").strip()
        # Take the first line/sentence; the model may still add commentary.
        label = re.split(r"[\n\r.,;:!?]", label, maxsplit=1)[0].strip().strip('"').strip("'")
        # "a cat" / "the book" -> "cat" / "book" so the translation pipeline
        # receives a bare noun.
        label = re.sub(r"^(?:a|an|the)\s+", "", label, flags=re.IGNORECASE)
        label = re.sub(r"\s+", " ", label).strip()
        refusal = label.lower().startswith((
            "i'm sorry", "i am sorry", "sorry", "unable", "cannot", "can't", "no object",
        ))
        if not label:
            logger.warning(f"Look & Tell vision returned an empty label ({model})")
            continue
        if refusal or len(label.split()) > 5:
            logger.warning(f"Look & Tell vision did not name an object ({model}): {label[:80]}")
            continue
        if model != LOOKTOLD_VISION_MODELS[0]:
            logger.info(f"Look & Tell used fallback vision model: {model}")
        return label[:60]

    return None


def _vision_read_text(image_bytes):
    """Read printed or handwritten text from an image (OCR via vision model).

    Returns the recognised text with its line breaks, or ``None`` when nothing
    legible was found. Translation is a separate, optional step in the route so
    a learner can capture a page without spending a translation call.
    """
    if not OPENROUTER_API_KEY:
        logger.warning("Look & Tell text: no OPENROUTER_API_KEY configured")
        return None
    data_url = _image_data_url(image_bytes)
    payload = {
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are an OCR assistant for a language-learning app. Read "
                    "the text in the image exactly as written and keep the line "
                    "breaks. Do not translate, explain, summarise or add words. "
                    "If there is no legible text, answer with nothing at all."
                ),
            },
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": "Transcribe the text in this image.",
                    },
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            },
        ],
        "temperature": 0.1,
        "max_tokens": 900,
    }
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": os.getenv("PUBLIC_APP_URL", "http://localhost:3100"),
        "X-Title": "Dangme Look & Tell",
    }

    for model in LOOKTOLD_VISION_MODELS:
        payload["model"] = model
        try:
            response = requests.post(
                "https://openrouter.ai/api/v1/chat/completions",
                json=payload,
                headers=headers,
                timeout=60,
            )
        except Exception as exc:
            logger.warning(f"Look & Tell text error ({model}): {exc}")
            continue

        if response.status_code != 200:
            logger.warning(
                f"Look & Tell text failed ({model}): HTTP {response.status_code} "
                f"{response.text[:300]}"
            )
            continue

        try:
            choices = (response.json().get("choices") or [])
        except ValueError:
            choices = []
        if not choices:
            continue

        text = (choices[0].get("message", {}).get("content") or "").strip()
        # Some models wrap the answer in a fenced code block.
        text = re.sub(r"^```[a-zA-Z]*\s*", "", text)
        text = re.sub(r"\s*```$", "", text).strip()
        if not text:
            logger.warning(f"Look & Tell text returned nothing ({model})")
            continue
        lowered = text.lower()
        if lowered.startswith(
            ("i'm sorry", "i am sorry", "sorry", "unable", "cannot", "can't", "there is no text")
        ):
            logger.warning(f"Look & Tell text did not find text ({model}): {text[:80]}")
            continue
        return text[:2000]

    return None


# ============================================================
# VOICE EFFECT FUNCTIONS - Natural, realistic voice processing
# ============================================================

def remove_silence(data, threshold=0.005):
    """Aggressively remove leading and trailing silence. No padding."""
    if len(data) == 0:
        return data
    non_silent = np.where(np.abs(data) > threshold)[0]
    if len(non_silent) == 0:
        return np.array([], dtype=np.float32)
    return data[non_silent[0]:non_silent[-1] + 1].copy()

def normalize_audio(data, target_level=0.95):
    """Normalize audio to prevent clipping while preserving dynamics."""
    if len(data) == 0:
        return data
    max_val = np.max(np.abs(data))
    if max_val > 0:
        data = data / max_val * target_level
    return data.astype(np.float32)

def apply_noise_gate(data, threshold=0.003, gate_ms=2):
    """Gentle noise gate - smooth fade at very low amplitude regions."""
    if len(data) == 0:
        return data
    gate_samples = int(16000 * gate_ms / 1000)
    mask = np.ones(len(data), dtype=np.float32)
    low_energy = np.abs(data) < threshold
    mask[low_energy] = 0.0
    padded = np.concatenate([np.ones(gate_samples), mask, np.ones(gate_samples)])
    kernel = np.ones(gate_samples) / gate_samples
    from scipy.ndimage import convolve1d
    smooth_mask = convolve1d(padded, kernel, mode='constant')
    smooth_mask = smooth_mask[gate_samples:-gate_samples]
    smooth_mask = np.clip(smooth_mask, 0, 1)
    smooth_mask = smooth_mask * smooth_mask * (3 - 2 * smooth_mask)
    return (data * smooth_mask).astype(np.float32)

def resample_to_target(data, orig_sr, target_sr):
    """Resample audio to target sample rate using linear interpolation.
    Avoids librosa.resample edge case with silent audio.
    """
    if orig_sr == target_sr or len(data) == 0:
        return data
    target_len = int(round(len(data) * target_sr / orig_sr))
    x_old = np.linspace(0, 1, len(data))
    x_new = np.linspace(0, 1, target_len)
    return np.interp(x_new, x_old, data).astype(np.float32)

def tighten_unit(data, sample_rate, edge_db=30.0, gap_db=28.0, max_gap_ms=40, keep_gap_ms=30):
    """Make a recorded unit join without audible silence.

    1. Trim the start and end where the sound is more than `edge_db` below
       the unit's own peak (soft breath and decay that read as a pause once
       units are strung together), keeping a 5 ms margin.
    2. Shorten quiet stretches inside the unit (stop closures such as the
       "gb" in "gbi") to at most `keep_gap_ms`, with a short crossfade at the
       cut, so the consonant still sounds but the word does not break.
    """
    frame = max(1, int(sample_rate * 0.005))  # 5 ms frames
    count = len(data) // frame
    if count < 4:
        return data
    rms = np.sqrt(np.mean(data[: count * frame].reshape(count, frame) ** 2, axis=1) + 1e-12)
    level = 20 * np.log10(rms)
    peak = float(level.max())
    loud = level > peak - edge_db
    if not loud.any():
        return data
    first = max(0, int(np.argmax(loud)) - 1)
    last = min(count, count - int(np.argmax(loud[::-1])) + 1)
    data = data[first * frame : min(len(data), last * frame)]
    level = level[first:last]

    quiet = level < peak - gap_db
    max_gap = max(1, int(max_gap_ms / 5))
    keep = max(1, int(keep_gap_ms / 5))
    pieces, start, i = [], 0, 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]:
                j += 1
            if i > 0 and j < len(quiet) and (j - i) > max_gap:
                cut_from = (i + keep // 2) * frame
                cut_to = (j - (keep - keep // 2)) * frame
                pieces.append(data[start:cut_from])
                start = cut_to
            i = j
        else:
            i += 1
    if not pieces:
        return data
    pieces.append(data[start:])
    joined = pieces[0]
    xf = min(int(sample_rate * 0.004), frame)
    for piece in pieces[1:]:
        n = min(xf, len(joined), len(piece))
        if n > 0:
            t = np.linspace(0, np.pi / 2, n, dtype=np.float32)
            mid = joined[-n:] * np.cos(t) + piece[:n] * np.sin(t)
            joined = np.concatenate((joined[:-n], mid, piece[n:]))
        else:
            joined = np.concatenate((joined, piece))
    return joined.astype(np.float32)


def smooth_concat(files, speed=1.0, crossfade_ms=12, is_pause_file=None):
    """Unified concatenation with aggressive silence removal and crossfade.
    Produces smooth, natural output without gaps or clicks.
    """
    combined = np.array([], dtype=np.float32)
    sample_rate = None

    for file in files:
        filepath = os.path.join(audio_dir, file)
        if not os.path.exists(filepath):
            if file == 'PAUSE.wav':
                # No recorded pause in the corpus: insert real silence so
                # sentence boundaries still breathe instead of running on.
                sr = sample_rate or 16000
                sample_rate = sr
                combined = np.concatenate(
                    (combined, np.zeros(int(sr * 0.25), dtype=np.float32))
                )
                continue
            logger.warning(f"TTS: File not found: {filepath}")
            continue
        try:
            data, sr = sf.read(filepath, dtype='float32')
            if len(data.shape) > 1:
                data = np.mean(data, axis=1)
            if sample_rate is None:
                sample_rate = sr
            elif sr != sample_rate:
                data = resample_to_target(data, sr, sample_rate)
            is_pause = (file == 'PAUSE.wav')
            if not is_pause:
                data = remove_silence(data, threshold=0.005)
                data = tighten_unit(data, sample_rate)
            if len(data) == 0:
                continue
            if len(combined) > 0 and not is_pause:
                # Overlap the end of one unit with the start of the next
                # (equal-power crossfade). Fading both and placing them end to
                # end left a dip at every join that sounded like a break.
                crossfade_len = int(sample_rate * crossfade_ms / 1000)
                crossfade_len = min(crossfade_len, len(combined) // 2, len(data) // 2)
                if crossfade_len > 0:
                    t = np.linspace(0, np.pi / 2, crossfade_len, dtype=np.float32)
                    overlap = combined[-crossfade_len:] * np.cos(t) + data[:crossfade_len] * np.sin(t)
                    combined = np.concatenate((combined[:-crossfade_len], overlap, data[crossfade_len:]))
                    continue
            combined = np.concatenate((combined, data))
        except Exception as e:
            logger.error(f"TTS: Error processing {filepath}: {str(e)}")
            continue

    if len(combined) == 0:
        return combined, sample_rate

    if speed != 1.0:
        old_len = len(combined)
        new_len = int(old_len / speed)
        x_old = np.linspace(0, 1, old_len)
        x_new = np.linspace(0, 1, new_len)
        combined = np.interp(x_new, x_old, combined).astype(np.float32)

    return combined, sample_rate

def apply_pitch_shift(data, sr, n_steps):
    """High-quality pitch shift using librosa phase vocoder."""
    if len(data) == 0 or n_steps == 0:
        return data
    return librosa.effects.pitch_shift(data, sr=sr, n_steps=n_steps).astype(np.float32)

def apply_eq(data, sr, low_cut=0, high_cut=0, low_boost=1.0, mid_boost=1.0, high_boost=1.0):
    """Apply gentle EQ shaping."""
    if len(data) == 0:
        return data
    fft = np.fft.rfft(data)
    freqs = np.fft.rfftfreq(len(data), 1/sr)
    if low_boost != 1.0:
        fft[freqs < 200] *= low_boost
    if mid_boost != 1.0:
        fft[(freqs >= 200) & (freqs < 3000)] *= mid_boost
    if high_boost != 1.0:
        fft[freqs >= 3000] *= high_boost
    if low_cut > 0:
        fft[freqs < low_cut] *= 0.1
    if high_cut > 0:
        fft[freqs > high_cut] *= 0.1
    return np.fft.irfft(fft, n=len(data)).astype(np.float32)

def apply_vibrato(data, sr, rate=5.0, depth=0.05):
    """Apply gentle vibrato (tremolo) effect."""
    if len(data) == 0 or depth == 0:
        return data
    t = np.arange(len(data), dtype=np.float32) / sr
    mod = 1.0 + depth * np.sin(2.0 * np.pi * rate * t)
    return (data * mod).astype(np.float32)

def apply_echo(data, sr, delay_ms=60, decay=0.25):
    """Apply a subtle echo effect."""
    if len(data) == 0 or decay == 0:
        return data
    delay_samples = int(sr * delay_ms / 1000)
    output = np.zeros(len(data) + delay_samples, dtype=np.float32)
    output[:len(data)] = data
    output[delay_samples:delay_samples + len(data)] += data * decay
    return output[:len(data)].astype(np.float32)

def apply_mature_male_effect(audio_data, sample_rate):
    """Apply effects for a mature male with a beautiful voice"""
    if len(audio_data) == 0:
        return audio_data
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (1/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[(freqs > 200) & (freqs < 800)] *= 1.3
    fft_data[(freqs > 3000) & (freqs < 5000)] *= 1.2
    fft_data[(freqs > 5000) & (freqs < 8000)] *= 0.8
    processed_audio = np.fft.irfft(fft_data, n=len(pitched_audio))
    reverb_time = 0.3
    reverb_samples = int(reverb_time * sample_rate)
    reverb = np.zeros_like(processed_audio)
    decay = np.linspace(1, 0, reverb_samples)
    limit = min(len(processed_audio), reverb_samples)
    reverb[:limit] = processed_audio[:limit] * decay[:limit]
    processed_audio = processed_audio * 0.8 + reverb * 0.2
    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.9
    return processed_audio

def apply_baby_voice_effect(audio_data, sample_rate, gender):
    """Apply baby voice characteristics"""
    if len(audio_data) == 0:
        return audio_data
    pitch_shift = 8 if gender == 'female' else 6
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[(freqs > 500) & (freqs < 3000)] *= 1.5
    fft_data[freqs < 200] *= 0.5
    fft_data[freqs > 5000] *= 0.7
    baby_audio = np.fft.irfft(fft_data)
    noise = np.random.normal(0, 0.01, len(baby_audio))
    noise_fft = np.fft.rfft(noise)
    freqs2 = np.fft.rfftfreq(len(baby_audio), 1/sample_rate)
    noise_fft[freqs2 < 2000] = 0
    filtered_noise = np.fft.irfft(noise_fft)
    baby_audio = baby_audio + filtered_noise
    max_val = np.max(np.abs(baby_audio))
    if max_val > 0:
        baby_audio = (baby_audio / max_val) * 0.9
    return baby_audio

def apply_adolescent_voice_effect(audio_data, sample_rate, gender):
    """Apply adolescent voice characteristics"""
    if len(audio_data) == 0:
        return audio_data
    pitch_shift = 4 if gender == 'female' else 2
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[(freqs > 300) & (freqs < 2500)] *= 1.2
    adolescent_audio = np.fft.irfft(fft_data)
    if gender == 'male':
        instability = np.sin(np.linspace(0, 20*np.pi, len(adolescent_audio))) * 0.05
        adolescent_audio = adolescent_audio * (1 + instability)
    max_val = np.max(np.abs(adolescent_audio))
    if max_val > 0:
        adolescent_audio = (adolescent_audio / max_val) * 0.95
    return adolescent_audio

def apply_elderly_voice_effect(audio_data, sample_rate, gender):
    """Apply elderly voice characteristics"""
    if len(audio_data) == 0:
        return audio_data
    pitch_shift = -2 if gender == 'female' else -3
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[freqs > 3000] *= 0.6
    tremolo_depth = 0.1
    tremolo_rate = 5
    t = np.arange(len(pitched_audio)) / sample_rate
    tremolo = 1 - tremolo_depth * np.sin(2 * np.pi * tremolo_rate * t)
    pitched_audio = pitched_audio * tremolo
    elderly_audio = np.fft.irfft(fft_data)
    noise = np.random.normal(0, 0.005, len(elderly_audio))
    elderly_audio = elderly_audio + noise
    max_val = np.max(np.abs(elderly_audio))
    if max_val > 0:
        elderly_audio = (elderly_audio / max_val) * 0.9
    return elderly_audio

def apply_female_voice_effect(audio_data, sample_rate, pitch_shift=4):
    """Apply female voice characteristics"""
    if len(audio_data) == 0:
        return audio_data
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[freqs > 1000] *= 1.2
    fft_data[freqs < 100] *= 0.8
    female_audio = np.fft.irfft(fft_data)
    max_val = np.max(np.abs(female_audio))
    if max_val > 0:
        female_audio = (female_audio / max_val) * 0.8
    return female_audio

def apply_adult_male_effect(audio_data, sample_rate):
    """Adult male voice with bass boost and tanh warmth"""
    if len(audio_data) == 0:
        return audio_data
    fft_data = np.fft.rfft(audio_data)
    freqs = np.fft.rfftfreq(len(audio_data), 1/sample_rate)
    fft_data[(freqs > 80) & (freqs < 200)] *= 1.5
    fft_data[(freqs > 200) & (freqs < 1000)] *= 1.2
    fft_data[(freqs > 5000) & (freqs < 8000)] *= 0.7
    audio_data = np.fft.irfft(fft_data)
    audio_data = np.tanh(audio_data * 1.1)
    max_val = np.max(np.abs(audio_data))
    if max_val > 0:
        audio_data = (audio_data / max_val) * 0.9
    return audio_data

def apply_earth_shaking_effect(audio_data, sample_rate):
    """Apply earth-shaking bass boost effect"""
    if len(audio_data) == 0:
        return audio_data
    fft_data = np.fft.rfft(audio_data)
    freqs = np.fft.rfftfreq(len(audio_data), 1/sample_rate)
    fft_data[freqs > 200] *= 0.5
    fft_data[freqs < 100] *= 2.0
    processed_audio = np.fft.irfft(fft_data)
    processed_audio = processed_audio * 5
    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.9
    return processed_audio

def apply_monkey_voice_effect(audio_data, sample_rate):
    """Improved monkey voice effect"""
    if len(audio_data) == 0:
        return audio_data
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-6/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[(freqs > 800) & (freqs < 3000)] *= 2.0
    fft_data[freqs < 200] *= 0.2
    fft_data[freqs > 6000] *= 0.4
    processed_audio = np.fft.irfft(fft_data)
    vibrato_rate = 7
    vibrato_depth = 0.1
    t = np.arange(len(processed_audio)) / sample_rate
    vibrato = 1 + vibrato_depth * np.sin(2 * np.pi * vibrato_rate * t)
    processed_audio = processed_audio * vibrato
    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.85
    return processed_audio

def apply_parrot_voice_effect(audio_data, sample_rate):
    """Create a pleasant parrot-like voice"""
    if len(audio_data) == 0:
        return audio_data
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-6/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[(freqs > 1000) & (freqs < 4000)] *= 2.0
    fft_data[freqs < 500] *= 0.2
    processed_audio = np.fft.irfft(fft_data)
    echo_delay = int(0.1 * sample_rate)
    echo = np.zeros(len(processed_audio) + echo_delay)
    echo[:len(processed_audio)] += processed_audio * 0.7
    echo[echo_delay:] += processed_audio * 0.3
    max_val = np.max(np.abs(echo))
    if max_val > 0:
        echo = (echo / max_val) * 0.9
    return echo[:len(processed_audio)]

def apply_sparrow_voice_effect(audio_data, sample_rate):
    """Create a beautiful song sparrow-like voice"""
    if len(audio_data) == 0:
        return audio_data
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-12/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)
    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[(freqs > 2000) & (freqs < 6000)] *= 2.5
    fft_data[freqs < 1000] *= 0.1
    processed_audio = np.fft.irfft(fft_data)
    tremolo_rate = 8
    tremolo_depth = 0.3
    t = np.arange(len(processed_audio)) / sample_rate
    tremolo = 1 - tremolo_depth * np.sin(2 * np.pi * tremolo_rate * t)
    processed_audio = processed_audio * tremolo
    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.7
    return processed_audio

def apply_dolphin_voice_effect(audio_data, sample_rate):
    """Create a clear, playful dolphin-like voice (pitched up, gentle resonance)."""
    if len(audio_data) == 0:
        return audio_data
    # Gentle pitch up: ~7 semitones, keeping duration close to original.
    pitch_factor = 2.0 ** (7 / 12.0)
    src_len = len(audio_data)
    pitched_len = max(1, int(src_len / pitch_factor))
    x_src = np.linspace(0.0, 1.0, src_len, endpoint=False)
    x_pitched = np.linspace(0.0, 1.0, pitched_len, endpoint=False)
    pitched = np.interp(x_pitched, x_src, audio_data)
    # Restore original duration so speech is not rushed.
    x_back = np.linspace(0.0, 1.0, src_len, endpoint=False)
    x_pitched_norm = np.linspace(0.0, 1.0, len(pitched), endpoint=False)
    audio = np.interp(x_back, x_pitched_norm, pitched)

    # Soft "dolphin" coloration: boost upper mids, keep lows for clarity.
    fft_data = np.fft.rfft(audio)
    freqs = np.fft.rfftfreq(len(audio), 1.0 / float(sample_rate))
    boost = np.ones_like(freqs)
    boost[(freqs >= 1200) & (freqs < 3500)] = 1.25
    boost[(freqs >= 3500) & (freqs < 7000)] = 1.15
    boost[freqs < 180] *= 0.85
    fft_data *= boost
    audio = np.fft.irfft(fft_data, n=len(audio))

    max_val = np.max(np.abs(audio))
    if max_val > 0:
        audio = (audio / max_val) * 0.82
    return audio

VALID_VOICES = {'original','adult-male','adult-female','baby-male','baby-female','adolescent-male','adolescent-female','elderly-male','elderly-female','monkey','parrot','sparrow','dolphin'}

def process_voice(files, speed=1.0, voice_key='adult-female'):
    """Unified voice processor - concatenates smoothly, then applies original voice effect."""
    combined, sr = smooth_concat(files, speed)
    if len(combined) == 0 or sr is None:
        return combined, sr
    if voice_key == 'original':
        combined = apply_mature_male_effect(combined, sr)
    elif voice_key == 'adult-male':
        combined = apply_adult_male_effect(combined, sr)
    elif voice_key == 'adult-female':
        combined = apply_female_voice_effect(combined, sr, 4)
    elif voice_key == 'baby-male':
        combined = apply_baby_voice_effect(combined, sr, 'male')
    elif voice_key == 'baby-female':
        combined = apply_baby_voice_effect(combined, sr, 'female')
    elif voice_key == 'adolescent-male':
        combined = apply_adolescent_voice_effect(combined, sr, 'male')
    elif voice_key == 'adolescent-female':
        combined = apply_adolescent_voice_effect(combined, sr, 'female')
    elif voice_key == 'elderly-male':
        combined = apply_elderly_voice_effect(combined, sr, 'male')
    elif voice_key == 'elderly-female':
        combined = apply_elderly_voice_effect(combined, sr, 'female')
    elif voice_key == 'monkey':
        combined = apply_monkey_voice_effect(combined, sr)
    elif voice_key == 'parrot':
        combined = apply_parrot_voice_effect(combined, sr)
    elif voice_key == 'sparrow':
        combined = apply_sparrow_voice_effect(combined, sr)
    elif voice_key == 'dolphin':
        combined = apply_dolphin_voice_effect(combined, sr)
    return combined, sr

# ============================================================
# NUMBER TO WAV SEQUENCE FUNCTIONS
# ============================================================

# Helper functions to normalize and parse Dangme number words to integers
def normalize_dangme(text):
    text = text.lower().strip()
    replacements = {
        'ɛ': 'e', 'ɔ': 'o', 'ɛ̃': 'e', 'ɔ̃': 'o',
        'ã': 'a', 'ẽ': 'e', 'ĩ': 'i', 'õ': 'o', 'ũ': 'u',
        'à': 'a', 'è': 'e', 'ì': 'i', 'ò': 'o', 'ù': 'u',
        'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u',
        'ā': 'a', 'ē': 'e', 'ī': 'i', 'ō': 'o', 'ū': 'u',
        'ñ': 'n', '̃': ''
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    text = re.sub(r'[^a-z0-9\s]', '', text)
    return ' '.join(text.split())

def parse_sub_thousand(words):
    word_values = {
        'ekō bé': 0, 'eko be': 0, 'kákē': 1, 'kake': 1,
        'enyo': 2, 'ényɔ̃': 2, 'ete': 3, 'étɛ̃̄': 3,
        'eywie': 4, 'eywiɛ': 4, 'enuo': 5, 'énũɔ̃': 5, 'énũɔ̃̄': 5,
        'ékpa': 6, 'ekpa': 6, 'kpaago': 7, 'kpaagō': 7,
        'kpaanyɔ̃': 8, 'kpaanyo': 8, 'nɛ̃̄ɛ̃̄': 9, 'nee': 9,
        'nyɔ̃ngmã́': 10, 'nyongma': 10
    }
    total = 0
    i = 0
    n = len(words)
    while i < n:
        w = words[i]
        if w == 'lafa':
            multiplier = 1
            if i + 1 < n and words[i+1] in word_values and 1 <= word_values[words[i+1]] <= 9:
                multiplier = word_values[words[i+1]]
                i += 1
            total += 100 * multiplier
        elif w == 'nyingmi':
            multiplier = 1
            if i + 1 < n and words[i+1] in word_values and 1 <= word_values[words[i+1]] <= 9:
                multiplier = word_values[words[i+1]]
                i += 1
            total += 10 * multiplier
        elif w in word_values:
            total += word_values[w]
        i += 1
    return total

def parse_dangme_number_words(words):
    word_values = {
        'ekō bé': 0, 'eko be': 0, 'kákē': 1, 'kake': 1,
        'enyo': 2, 'ényɔ̃': 2, 'ete': 3, 'étɛ̃̄': 3,
        'eywie': 4, 'eywiɛ': 4, 'enuo': 5, 'énũɔ̃': 5, 'énũɔ̃̄': 5,
        'ékpa': 6, 'ekpa': 6, 'kpaago': 7, 'kpaagō': 7,
        'kpaanyɔ̃': 8, 'kpaanyo': 8, 'nɛ̃̄ɛ̃̄': 9, 'nee': 9,
        'nyɔ̃ngmã́': 10, 'nyongma': 10
    }
    
    # Normalize once up-front so magnitude/akpé matching works on all
    # tone/diacritic variants, then use the normalized list everywhere.
    words = [normalize_dangme(w) for w in words]

    def split_multiplier(tokens):
        """After a magnitude word, the multiplier is the leading sub-thousand
        phrase; any remainder is introduced by the 'kɛ e nyã' marker. The
        multiplier itself may contain 'kɛ' (teens: nyɔ̃ngmã́ kɛ ényɔ̃)."""
        for idx in range(len(tokens) - 2):
            if tokens[idx:idx + 3] == ['ke', 'e', 'nya']:
                return tokens[:idx], tokens[idx + 3:]
        if tokens and tokens[0] in ('nya', 'nyaa'):
            return [], tokens[1:]
        return tokens, []
    
    # 1. Handle magnitude phrases: ayɔ (10^6), ayɔ akpé (10^9),
    #    ayɔ lele kpé (10^12), ayɔ mĩ ayɔ (10^15), ... cycle repeats
    #    every 3 magnitudes. Longest phrases first so 'ayɔ mĩ ayɔ' is
    #    matched before 'ayɔ'.
    q_max = (len(words) - 1) // 2
    magnitude_phrases = []
    for k in range(3 * q_max + 3):
        phrase = "ayo" + " mi ayo" * (k // 3) + ["", " akpe", " lele kpe"][k % 3]
        magnitude_phrases.append((phrase.split(), 10 ** (6 + 3 * k)))
    for phrase, mag in sorted(magnitude_phrases, key=lambda p: -len(p[0])):
        plen = len(phrase)
        for idx in range(len(words) - plen + 1):
            if words[idx:idx + plen] == phrase:
                left_part = words[:idx]
                right_part = words[idx + plen:]
                mult_phrase, remainder_phrase = split_multiplier(right_part)
                left_val = parse_dangme_number_words(left_part) if left_part else 1
                mult_val = parse_dangme_number_words(mult_phrase) if mult_phrase else 1
                if mult_val == 0:
                    return None
                magnitude_val = left_val * mult_val * mag
                return magnitude_val + parse_dangme_number_words(remainder_phrase)
            
    # 2. Handle akpe (thousands)
    for idx, w in enumerate(words):
        if w == 'akpe':
            left_part = words[:idx]
            right_part = words[idx+1:]
            mult_phrase, remainder_phrase = split_multiplier(right_part)
            left_val = parse_dangme_number_words(left_part) if left_part else 1
            mult_val = parse_dangme_number_words(mult_phrase) if mult_phrase else 1
            if mult_val == 0:
                return None
            thousands = left_val * mult_val * 1000
            return thousands + parse_dangme_number_words(remainder_phrase)
            
    # 3. Handle sub-thousands
    return parse_sub_thousand(words)

def parse_and_generate_dangme_number_wav(text):
    if not text:
        return None
    # Small cache keyed on the raw phrase: repeated number phrases
    # (same kid, same lesson) skip the whole parse + WAV lookup path.
    cache = getattr(parse_and_generate_dangme_number_wav, '_cache', None)
    if cache is None:
        cache = {}
        parse_and_generate_dangme_number_wav._cache = cache
    cached = cache.get(text)
    if cached is not None:
        return list(cached)
    if not text:
        return None
    normalized = normalize_dangme(text)
    words = normalized.split()
    
    # Build a normalized valid_words set so gatekeeping works regardless of
    # whether the input uses composed/decomposed diacritics
    raw_valid_words = {
        'eko bé', 'kákē', 'enyo', 'ényɔ̃', 'ete', 'étɛ̃̄', 'eywie', 'éywiɛ',
        'enuo', 'énũɔ̃', 'ékpa', 'kpaagō', 'kpaanyɔ̃', 'kpaanyo', 'nɛ̃̄ɛ̃̄',
        'nyɔ̃ngmã́', 'nyongma', 'nyĩ̄ngmĩ́', 'lafá', 'akpé', 'ayɔ', 'ayo',
        'lele', 'mĩ', 'kpé',
        'ke', 'e', 'nyaa', 'nyã', 'hio', 'hĩɔ̃', 'ngmlobi', 'ngmlóbí'
    }
    valid_words = set()
    for entry in raw_valid_words:
        valid_words.update(normalize_dangme(entry).split())
    if not words or not all(w in valid_words for w in words):
        return None
        
    is_negative = False
    if words[0] in ('hio', 'hĩɔ̃'):
        is_negative = True
        words = words[1:]
        
    # Filter out connector-only input
    words_clean = [w for w in words if w not in ('ke', 'e', 'nya', 'nyaa')]
    if not words_clean:
        return None

    result = None

    if words_clean == ['eko', 'be']:
        result = ["E.wav", "KO.wav", "BÉ.wav"]
    elif words_clean == ['eko']:
        result = ["E.wav", "KO.wav"]

    if result is None and 'ngmlobi' in words:
        idx = words.index('ngmlobi')
        left_part = words[:idx]
        right_part = words[idx+1:]
        left_part_clean = [w for w in left_part if w not in ('ke', 'e', 'nya', 'nyaa')]
        
        try:
            int_val = parse_dangme_number_words(left_part_clean) if left_part_clean else 0
            audio_files = []
            if int_val > 0:
                audio_files.extend(generate_wav_sequence(int_val))
                audio_files.append("KƐ.wav")
            elif left_part_clean:
                audio_files.extend(["E.wav", "KO.wav", "BÉ.wav"])
            audio_files.extend(decimal_point_wavs())
            
            word_values = {
                'ekō bé': 0, 'eko be': 0, 'eko': 0, 'kákē': 1, 'kake': 1,
                'enyo': 2, 'ényɔ̃': 2, 'ete': 3, 'étɛ̃̄': 3,
                'eywie': 4, 'éywiɛ': 4, 'enuo': 5, 'énũɔ̃̄': 5, 'énũɔ̃': 5,
                'ékpa': 6, 'ekpa': 6, 'kpaagō': 7, 'kpaago': 7,
                'kpaanyɔ̃': 8, 'kpaanyo': 8, 'nɛ̃̄ɛ̃̄': 9, 'nɛɛ': 9, 'nee': 9
            }
            for digit_word in right_part:
                if digit_word in word_values:
                    digit_val = word_values[digit_word]
                    if digit_val == 0:
                        # Inside a fractional part, zero is read with the
                        # decimal marker itself ("ngmóbí"), not "ekō".
                        audio_files.extend(decimal_point_wavs())
                    else:
                        audio_files.extend(generate_wav_sequence(digit_val))
            result = audio_files
        except Exception:
            result = None

    if result is None:
        try:
            # Pass the words WITH connectors so the 'kɛ e nyã' remainder marker
            # and teen 'kɛ' connectors can be parsed correctly.
            int_val = parse_dangme_number_words(words)
            if int_val is not None:
                result = generate_wav_sequence(int_val)
        except Exception:
            pass

    if result is not None:
        if len(cache) >= 500:
            cache.pop(next(iter(cache)))
        cache[text] = list(result)
    return result

master_code = {}

def magnitude_wav_files(k):
    """WAV sequence for magnitude 10^(6+3k): ayɔ / ayɔ akpé / ayɔ lele kpé /
    ayɔ mĩ ayɔ / ayɔ mĩ ayɔ akpé / ... (cycle repeats every 3 magnitudes)."""
    prefix = ["MI.wav", "1000000.wav"] * (k // 3)
    suffix_map = {
        0: [],
        1: ["1000.wav"],
        2: ["LE.wav", "LE.wav", "KPE.wav"]
    }
    return ["1000000.wav"] + prefix + suffix_map[k % 3]

def generate_wav_sequence(number):
    if number in master_code:
        return master_code[number]
    elif number < 1:
        return []
    else:
        base_wavs = {
            1: "1.wav", 2: "2.wav", 3: "3.wav", 4: "4.wav", 5: "5.wav",
            6: "6.wav", 7: "7.wav", 8: "8.wav", 9: "9.wav", 10: "10.wav",
            20: "20-90.wav", 30: "20-90.wav", 40: "20-90.wav", 50: "20-90.wav",
            60: "20-90.wav", 70: "20-90.wav", 80: "20-90.wav", 90: "20-90.wav",
            100: "100.wav", 1000: "1000.wav", 1000000: "1000000.wav"
        }
        ke_wav = "KƐ.wav"
        e_wav = "E.wav"
        nya_wav = "NYÃ.wav"

        def get_wav(digit):
            return base_wavs.get(digit, "")

        if number < 11:
            return [get_wav(number)]
        elif number < 20:
            return [get_wav(10), ke_wav, get_wav(number % 10)]
        elif number < 100:
            tens = (number // 10) * 10
            units = number % 10
            if units == 0:
                return [get_wav(tens), get_wav(tens // 10)]
            else:
                return [get_wav(tens), get_wav(tens // 10), ke_wav, get_wav(units)]
        elif number < 1000:
            hundreds = number // 100
            remainder = number % 100
            if remainder == 0:
                if hundreds == 1:
                    return [get_wav(100)]
                return [get_wav(100), get_wav(hundreds)]
            if hundreds == 1:
                return [get_wav(100), ke_wav] + generate_wav_sequence(remainder)
            return [get_wav(100), get_wav(hundreds), ke_wav] + generate_wav_sequence(remainder)
        elif number < 1000000:
            thousands = number // 1000
            remainder = number % 1000
            thousand_part = [get_wav(1000)] + generate_wav_sequence(thousands)
            fixed_sequence = [ke_wav, e_wav, nya_wav]
            if remainder == 0:
                return thousand_part
            else:
                return thousand_part + fixed_sequence + generate_wav_sequence(remainder)
        else:
            # Largest magnitude: 10^6, 10^9, 10^12, ... 10^(6+3k)
            k = 0
            mag = 1000000
            while mag * 1000 <= number:
                mag *= 1000
                k += 1
            multiplier = number // mag
            remainder = number % mag
            magnitude_part = magnitude_wav_files(k)
            if multiplier > 1:
                magnitude_part = magnitude_part + generate_wav_sequence(multiplier)
            connector_sequence = [ke_wav, e_wav, nya_wav]
            if remainder == 0:
                return magnitude_part
            else:
                return magnitude_part + connector_sequence + generate_wav_sequence(remainder)


def find_audio_file(name):
    """Resolve a recorded corpus filename, ignoring case/Unicode form.

    The corpus stores many tone/diacritic spellings; callers should not have
    to guess the exact combination. Exact filename wins, then a
    case-insensitive match, then an accent-insensitive one.
    """
    filename = name if name.lower().endswith('.wav') else f"{name}.wav"
    try:
        files = os.listdir(audio_dir)
    except OSError:
        return None
    if filename in files:
        return filename
    lower = filename.lower()
    for f in files:
        if f.lower() == lower:
            return f
    target = normalize_dangme(os.path.splitext(filename)[0])
    for f in files:
        if f.lower().endswith('.wav') and normalize_dangme(os.path.splitext(f)[0]) == target:
            return f
    return None


def decimal_point_wavs():
    """WAVs for ``ngmlóbí`` — the word spoken at a decimal point.

    The corpus has NGMLÓ.wav + BÍ.wav but no single NGMLÓBI.wav, so stitch
    the two recorded syllables instead of silently dropping the marker.
    """
    single = find_audio_file('NGMLÓBI')
    if single:
        return [single]
    parts = [find_audio_file('NGMLÓ'), find_audio_file('BÍ')]
    if all(parts):
        return parts
    return []

# ============================================================
# NUMBER -> DANGME WORDS (used by the Study module)
# Mirrors the phrasing of generate_wav_sequence above.
# ============================================================

_DANGME_DIGIT_WORDS = {
    1: 'kákē', 2: 'ényɔ̃', 3: 'étɛ̃̄', 4: 'éywiɛ', 5: 'énũɔ̃',
    6: 'ékpa', 7: 'kpaagō', 8: 'kpaanyɔ̃', 9: 'nɛ̃̄ɛ̃̄', 10: 'nyɔ̃ngmã́'
}

def _dangme_magnitude_phrase(k):
    prefix = (' mĩ ayɔ' * (k // 3)).strip()
    suffix = ['', ' akpé', ' lele kpé'][k % 3]
    return ('ayɔ' + prefix + suffix).strip()

def number_to_dangme_words(number):
    if number is None:
        return None
    if isinstance(number, str):
        raw = number.strip().replace(',', '')
        if not raw:
            return None
        if '.' in raw:
            try:
                from dangme_numbers import translate_number
                return translate_number(raw)
            except Exception:
                pass
        try:
            number = int(raw)
        except ValueError:
            try:
                number = float(raw)
            except ValueError:
                return None
    if isinstance(number, float):
        if number.is_integer():
            number = int(number)
        else:
            try:
                from dangme_numbers import translate_number
                return translate_number(str(number))
            except Exception:
                return None
    if number < 0:
        inner = number_to_dangme_words(-number)
        return f'hĩɔ̃ {inner}' if inner else None
    if number == 0:
        return 'ekō bé'
    if number < 11:
        return _DANGME_DIGIT_WORDS[number]
    if number < 20:
        return 'nyɔ̃ngmã́ kɛ ' + _DANGME_DIGIT_WORDS[number % 10]
    if number < 100:
        tens = (number // 10) * 10
        word = 'nyĩngmí ' + _DANGME_DIGIT_WORDS[tens // 10]
        units = number % 10
        if units:
            word += ' kɛ ' + _DANGME_DIGIT_WORDS[units]
        return word
    if number < 1000:
        hundreds = number // 100
        word = 'lafá' if hundreds == 1 else 'lafá ' + _DANGME_DIGIT_WORDS[hundreds]
        remainder = number % 100
        if remainder:
            word += ' kɛ ' + number_to_dangme_words(remainder)
        return word
    if number < 1000000:
        thousands = number // 1000
        word = 'akpé' if thousands == 1 else 'akpé ' + number_to_dangme_words(thousands)
        remainder = number % 1000
        if remainder:
            word += ' kɛ e nyã ' + number_to_dangme_words(remainder)
        return word
    k = 0
    mag = 1000000
    while mag * 1000 <= number:
        mag *= 1000
        k += 1
    multiplier = number // mag
    remainder = number % mag
    word = _dangme_magnitude_phrase(k)
    if multiplier > 1:
        word += ' ' + number_to_dangme_words(multiplier)
    if remainder:
        word += ' kɛ e nyã ' + number_to_dangme_words(remainder)
    return word

_ENGLISH_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
                 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
                 'seventeen', 'eighteen', 'nineteen']
_ENGLISH_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

def _english_under_1000(n):
    if n < 20:
        return _ENGLISH_ONES[n]
    if n < 100:
        word = _ENGLISH_TENS[n // 10]
        if n % 10:
            word += '-' + _ENGLISH_ONES[n % 10]
        return word
    word = _ENGLISH_ONES[n // 100] + ' hundred'
    if n % 100:
        word += ' and ' + _english_under_1000(n % 100)
    return word

def number_to_english_words(number):
    if number is None or number < 0:
        return None
    if number < 1000:
        return _english_under_1000(number)
    for unit, name in [(1000000000000, 'trillion'), (1000000000, 'billion'),
                       (1000000, 'million'), (1000, 'thousand')]:
        if number >= unit:
            main = number // unit
            remainder = number % unit
            word = _english_under_1000(main) + ' ' + name
            if remainder:
                word += ' ' + number_to_english_words(remainder)
            return word
    return _english_under_1000(number)

def split_into_phonemes(text, phoneme_map):
    text = text.replace(" ", "")
    phonemes = []
    i = 0
    n = len(text)

    while i < n:
        matched = False
        for length in range(min(5, n - i), 0, -1):
            substring = text[i:i+length]
            if substring in phoneme_map:
                phonemes.append(phoneme_map[substring])
                i += length
                matched = True
                break
            elif substring.lower() in phoneme_map:
                phonemes.append(phoneme_map[substring.lower()])
                i += length
                matched = True
                break
            elif substring.upper() in phoneme_map:
                phonemes.append(phoneme_map[substring.upper()])
                i += length
                matched = True
                break
        if not matched:
            i += 1
    return phonemes

def process_text(text):
    """Handle decimal points only between numbers"""
    number_pattern = r'\d+\.\d+'
    processed = []
    last_end = 0
    for match in re.finditer(number_pattern, text):
        if match.start() > last_end:
            processed.append(text[last_end:match.start()])
        num_parts = match.group().split('.')
        processed.append(num_parts[0])
        processed.append('.')
        processed.append(num_parts[1])
        last_end = match.end()
    if last_end < len(text):
        processed.append(text[last_end:])
    return ''.join(processed)

def add_pauses_for_punctuation(audio_files):
    """Insert PAUSE.wav ONLY after sentence-ending punctuation (. ! ?).
    Commas, semicolons, colons do NOT get pauses - ensures smooth flow.
    """
    pause_wav = "PAUSE.wav"
    sentence_enders = {'.', '!', '?'}
    processed_files = []
    for file in audio_files:
        processed_files.append(file)
        if file.endswith('.wav') and file[0] in sentence_enders:
            processed_files.append(pause_wav)
    return processed_files


# Characters that make up a spoken token.  Digits are handled separately so
# decimals such as ``1.7`` stay together; everything else falls into letter
# runs and punctuation runs.
_TTS_TOKEN_RE = re.compile(r'\d+\.\d+|\d+|[^\W\d]+|[^\w\s]+', re.UNICODE)


def collect_tts_audio_files(text):
    """Return the ordered corpus WAV filenames for ``text``.

    Numbers are always spoken by the dedicated number engine
    (:func:`generate_wav_sequence` / :func:`parse_and_generate_dangme_number_wav`).
    Before tokenising, English numerals and *written number words* are
    converted to their Dangme number phrase, so ``1.7`` and
    ``one point seven`` both produce ``1.wav KƐ.wav NGMLÓ.wav BÍ.wav 7.wav``
    instead of being handed to the browser's speech synthesiser.

    The scanner also matches multi-word number phrases (``one hundred and
    five`` → ``100.wav 5.wav``) rather than treating each word separately.
    """
    if not text:
        return []

    converted = text
    try:
        from dangme_numbers import translate_numbers_in_text
        converted = translate_numbers_in_text(text, "en2dag")
    except Exception as exc:  # never let number pre-processing break TTS
        logger.warning("TTS: number conversion failed for %r: %s", text, exc)

    # Fast path: the whole (converted) phrase is one number expression.
    number_wavs = parse_and_generate_dangme_number_wav(converted)
    if number_wavs is not None:
        return add_pauses_for_punctuation(list(number_wavs))

    tokens = _TTS_TOKEN_RE.findall(converted)
    audio_files = []
    i = 0
    while i < len(tokens):
        token = tokens[i]

        # --- decimals -------------------------------------------------
        if '.' in token and token.replace('.', '').isdigit():
            parts = token.split('.')
            if int(parts[0]) != 0:
                audio_files.extend(generate_wav_sequence(int(parts[0])))
                audio_files.append("KƐ.wav")
            audio_files.extend(decimal_point_wavs())
            for digit in parts[1]:
                if int(digit) == 0:
                    # Fractional zero = the decimal marker (ngmóbí), so 5.03
                    # is spoken "five, kɛ, ngmóbí, ngmóbí, three".
                    audio_files.extend(decimal_point_wavs())
                else:
                    audio_files.extend(generate_wav_sequence(int(digit)))
            i += 1
            continue

        # --- plain integers -------------------------------------------
        if token.isdigit():
            value = int(token)
            if value == 0:
                audio_files.extend(["E.wav", "KO.wav", "BÉ.wav"])
            else:
                audio_files.extend(generate_wav_sequence(value))
            i += 1
            continue

        # --- punctuation ----------------------------------------------
        if not any(ch.isalpha() for ch in token):
            if token and token[0] in '.,!?;:':
                audio_files.append(token[0] + '.wav')
            i += 1
            continue

        # --- Dangme number phrase (longest match wins) ----------------
        span_match = None
        max_span = min(12, len(tokens) - i)
        for length in range(max_span, 0, -1):
            span_tokens = tokens[i:i + length]
            if not all(t.isalpha() for t in span_tokens):
                continue
            span = ' '.join(span_tokens)
            wavs = parse_and_generate_dangme_number_wav(span)
            if wavs is not None:
                span_match = (length, wavs)
                break
        if span_match is not None:
            length, wavs = span_match
            audio_files.extend(wavs)
            i += length
            continue

        # --- ordinary corpus word -------------------------------------
        wav = find_audio_file(token)
        if wav:
            audio_files.append(wav)
        else:
            audio_files.extend(split_into_phonemes(token, valid_word_file_map))
        i += 1

    return add_pauses_for_punctuation(audio_files)


# ============================================================
# LOGGING FUNCTIONS
# ============================================================

def log_activity(user_id, username, ip_address, action):
    """Log user activity to the database.

    Some routes are exercised with ``LOGIN_DISABLED`` in tests (and a few
    diagnostic endpoints may be reached before authentication); those have no
    user row, so only the application log is written.
    """
    if user_id is None:
        logger.info("Activity (anonymous, %s): %s", ip_address, action)
        return
    activity = ActivityLog(
        user_id=user_id,
        username=username,
        ip_address=ip_address,
        action=action
    )
    db.session.add(activity)
    db.session.commit()

# ============================================================
# ROUTE INITIALIZATION
# ============================================================

def public_app_base_url():
    """Canonical public URL used in emailed confirmation/reset links.

    Only a server-side configured value is trusted.  Request headers such as
    ``Origin``/``X-Forwarded-Host`` are attacker-controlled unless the proxy is
    fully locked down, and using them here would let a crafted registration
    request redirect the victim's confirmation link to another host.

    Set ``PUBLIC_APP_URL`` (or the legacy ``FRONTEND_URL``) in production.  In
    local/Flask-only development the request host is a safe fallback.
    """
    configured = (os.getenv('PUBLIC_APP_URL') or os.getenv('FRONTEND_URL') or '').strip()
    if configured:
        return configured.rstrip('/')
    return request.host_url.rstrip('/')


def send_reset_email(user, token):
    """Send password reset email to user"""
    try:
        from flask import current_app, render_template_string
        from flask_mail import Message

        reset_url = (
            public_app_base_url()
            + url_for('reset_password', token=token)
        )

        html_body = render_template_string('''
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; color: #1f2d2a; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: linear-gradient(135deg, #0f5c56, #1f7a72); color: white; padding: 30px; text-align: center; border-radius: 12px 12px 0 0; }
                .content { background: #f5faf8; padding: 30px; border-radius: 0 0 12px 12px; border: 1px solid #d8e5e1; border-top: 0; }
                .btn { display: inline-block; background: #0f5c56; color: white !important; padding: 14px 30px; text-decoration: none; border-radius: 999px; font-weight: 600; margin: 20px 0; }
                .footer { text-align: center; margin-top: 20px; color: #5f726d; font-size: 14px; }
                .warning { background: #fff8e1; border-left: 4px solid #d99a1e; padding: 15px; margin: 20px 0; border-radius: 4px; }
                .link { word-break: break-all; color: #0f5c56; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1 style="margin:0;font-size:28px;">Reset your password</h1>
                    <p style="margin:8px 0 0;opacity:0.92;">Kwēnɔ̄kĩ́</p>
                </div>
                <div class="content">
                    <p>Hello <strong>{{ user.username }}</strong>,</p>
                    <p>We received a request to reset the password for your Kwēnɔ̄kĩ́ account. Use the button below to choose a new password:</p>
                    <p style="text-align: center;">
                        <a href="{{ reset_url }}" class="btn">Reset my password</a>
                    </p>
                    <p>Or copy this link into your browser:</p>
                    <p class="link">{{ reset_url }}</p>
                    <div class="warning">
                        <strong>Important:</strong>
                        <ul style="margin:8px 0 0;padding-left:20px;">
                            <li>This link expires in <strong>1 hour</strong>.</li>
                            <li>If you didn't request this, you can ignore this email.</li>
                            <li>For security, this link can only be used once.</li>
                        </ul>
                    </div>
                </div>
                <div class="footer">
                    <p>Kwēnɔ̄kĩ́ — Dangme language and culture platform</p>
                </div>
            </div>
        </body>
        </html>
        ''', user=user, reset_url=reset_url)

        text_body = f'''
Hello {user.username},

We received a request to reset the password for your Kwēnɔ̄kĩ́ account.

Reset your password here: {reset_url}

This link expires in 1 hour. If you didn't request this, you can ignore this email.

Kwēnɔ̄kĩ́
        '''

        msg = Message(
            subject='Reset your Kwēnɔ̄kĩ́ password',
            recipients=[user.email],
            body=text_body,
            html=html_body
        )

        current_app.mail.send(msg)
        return True
    except Exception as e:
        logger.error(f"Failed to send reset email to {user.email}: {e}")
        return False


def mask_email(email):
    """Return a privacy-safe version of an address for on-screen messages."""
    if not email or '@' not in email:
        return ''
    local, domain = email.split('@', 1)
    if len(local) <= 2:
        masked_local = local[:1] + '•'
    else:
        masked_local = local[:2] + '•' * min(len(local) - 2, 6)
    return f'{masked_local}@{domain}'


def send_confirmation_email(user, token):
    """Email a single-use link that verifies a new account's address.

    The link deliberately points at whatever host the account was created
    from. When registration runs through the Next.js SPA that is the SPA host,
    so the link opens the SPA's sign-in page after Flask confirms the token.
    """
    try:
        from flask import current_app, render_template_string
        from flask_mail import Message

        confirm_url = (
            public_app_base_url()
            + url_for('confirm_email', token=token)
        )

        html_body = render_template_string('''
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; color: #1f2d2a; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: linear-gradient(135deg, #0f5c56, #1f7a72); color: white; padding: 30px; text-align: center; border-radius: 12px 12px 0 0; }
                .content { background: #f5faf8; padding: 30px; border-radius: 0 0 12px 12px; border: 1px solid #d8e5e1; border-top: 0; }
                .btn { display: inline-block; background: #0f5c56; color: white !important; padding: 14px 30px; text-decoration: none; border-radius: 999px; font-weight: 600; margin: 20px 0; }
                .footer { text-align: center; margin-top: 20px; color: #5f726d; font-size: 14px; }
                .warning { background: #fff8e1; border-left: 4px solid #d99a1e; padding: 15px; margin: 20px 0; border-radius: 4px; }
                .link { word-break: break-all; color: #0f5c56; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1 style="margin:0;font-size:28px;">Welcome to Kwēnɔ̄kĩ́</h1>
                    <p style="margin:8px 0 0;opacity:0.92;">Confirm your email address</p>
                </div>
                <div class="content">
                    <p>Hello <strong>{{ user.username }}</strong>,</p>
                    <p>Thanks for creating your account. Confirm your email address to activate it and start learning:</p>
                    <p style="text-align: center;">
                        <a href="{{ confirm_url }}" class="btn">Confirm my email</a>
                    </p>
                    <p>Or copy this link into your browser:</p>
                    <p class="link">{{ confirm_url }}</p>
                    <div class="warning">
                        <strong>Important:</strong>
                        <ul style="margin:8px 0 0;padding-left:20px;">
                            <li>This link expires in <strong>24 hours</strong>.</li>
                            <li>Your account cannot sign in until the email is confirmed.</li>
                            <li>If you didn't create this account, you can ignore this email.</li>
                        </ul>
                    </div>
                </div>
                <div class="footer">
                    <p>Kwēnɔ̄kĩ́ — Dangme language and culture platform</p>
                </div>
            </div>
        </body>
        </html>
        ''', user=user, confirm_url=confirm_url)

        text_body = f'''
Hello {user.username},

Thanks for creating your Kwēnɔ̄kĩ́ account.

Confirm your email address to activate your account:
{confirm_url}

This link expires in 24 hours. Your account cannot sign in until the email is confirmed. If you didn't create this account, you can ignore this email.

Kwēnɔ̄kĩ́
        '''

        msg = Message(
            subject='Confirm your Kwēnɔ̄kĩ́ email',
            recipients=[user.email],
            body=text_body,
            html=html_body
        )

        current_app.mail.send(msg)
        return True
    except Exception as e:
        logger.error(f"Failed to send confirmation email to {user.email}: {e}")
        return False


def _boggle_word_on_board(word, grid):
    """True when ``word`` can be traced through adjacent cells of ``grid``.

    Cells are whole tiles: a letter with its tone marks ("ɛ́") or a digraph
    ("kp"), so the word is matched tile by tile, not character by character.
    """
    target = unicodedata.normalize('NFC', str(word or "").strip().lower())
    if not target or not grid:
        return False
    size = len(grid)
    if any(len(row) != size for row in grid):
        return False
    tiles = [[unicodedata.normalize('NFC', str(cell)).lower() for cell in row] for row in grid]

    def walk(r, c, index, seen):
        if not (0 <= r < size and 0 <= c < size) or (r, c) in seen:
            return False
        tile = tiles[r][c]
        if not tile or not target.startswith(tile, index):
            return False
        index += len(tile)
        if index == len(target):
            return True
        seen.add((r, c))
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if (dr or dc) and walk(r + dr, c + dc, index, seen):
                    seen.remove((r, c))
                    return True
        seen.remove((r, c))
        return False

    return any(
        walk(r, c, 0, set())
        for r in range(size)
        for c in range(size)
    )


def _current_actor():
    """Return (user_id, username) even when LOGIN_DISABLED is set (tests)."""
    if getattr(current_user, "is_authenticated", False):
        return current_user.id, current_user.username
    return None, "anonymous"


def _translation_route_payload(detected):
    """Turn a chat_routing.TranslationRequest into a JSON-ready response."""
    if detected.needs_clarification:
        if detected.reason == "missing_phrase":
            error = (
                "Which word or phrase would you like translated? "
                "Please include the phrase in your message."
            )
        else:
            error = (
                "Please tell me which language you want the phrase translated "
                "into (English or Dangme)."
            )
        return {
            "success": False,
            "routed": True,
            "reason": detected.reason,
            "error": error,
            "original": detected.phrase,
            "from_language": detected.from_language,
            "to_language": detected.to_language,
        }

    answer, method = do_translate(
        detected.phrase, detected.from_language, detected.to_language
    )
    target_name = "Dangme" if detected.to_language == "dangme" else "English"
    formatted = f"{detected.phrase} in {target_name} is: {answer}"
    return {
        "success": True,
        "routed": True,
        "answer": answer,
        "formatted_answer": formatted,
        "original": detected.phrase,
        "from_language": detected.from_language,
        "to_language": detected.to_language,
        "translation_method": method,
    }


def init_routes(app):
    if getattr(app, 'routes_initialized', False):
        return
    app.routes_initialized = True

    # ============= SHARED DATA CACHE =============
    _synonyms_cache = {}
    _all_dangme_words_cache = []
    _long_intonated_phrases_cache = []

    def get_synonyms_data():
        nonlocal _synonyms_cache, _all_dangme_words_cache
        if _synonyms_cache and _all_dangme_words_cache:
            return _synonyms_cache, _all_dangme_words_cache
            
        try:
            from collections import defaultdict
            source = game_word_source(translator)
            
            _all_dangme_words_cache = [w for w in source.keys() if len(w.split()) == 1 and len(w) >= 3]
            
            eng_to_dangme = defaultdict(set)
            for dangme, translations in source.items():
                if len(dangme.split()) > 1: continue
                    
                if isinstance(translations, str):
                    translations = [translations]
                for eng in translations:
                    if isinstance(eng, str):
                        eng_clean = eng.lower().strip()
                        if len(eng_clean) > 2:
                            eng_to_dangme[eng_clean].add(dangme)
                    
            synonyms = defaultdict(set)
            for eng, dangme_set in eng_to_dangme.items():
                if len(dangme_set) > 1:
                    for word in dangme_set:
                        synonyms[word].update(dangme_set - {word})
            
            _synonyms_cache = {k: list(v) for k, v in synonyms.items()}
            return _synonyms_cache, _all_dangme_words_cache
        except Exception as e:
            logger.error(f"Error loading synonym data: {e}")
            return {}, []

    def get_long_intonated_phrases():
        nonlocal _long_intonated_phrases_cache
        if _long_intonated_phrases_cache:
            return _long_intonated_phrases_cache
        try:
            source = translator.rules.translations.get('dangme_to_english', {})
            intonation_chars = 'áãéɛɛ́ɛ̃íĩóɔɔ́ɔ̃úũã́ɛ̃́ĩ́ɔ̃́ṹɔ̄ɛ̄ūōīēāɔ̃̄ɛ̃̄ũ̄ĩ̄ã̄'
            _long_intonated_phrases_cache = [
                w for w in source.keys()
                if len(w.split()) >= 4 and any(c in intonation_chars for c in w.lower())
            ]
            return _long_intonated_phrases_cache
        except Exception as e:
            logger.error(f"Error loading long intonated phrases: {e}")
            return []

    @app.route('/audio_files/<path:filename>')
    def serve_audio(filename):
        return send_from_directory(audio_dir, filename)

    # ============= AI SERVICE DEMO =============

    @app.route('/ai-demo')
    @login_required
    def ai_demo():
        """Reference demo page for the AIService Puter.js module."""
        return render_template('ai_demo.html',
            user=current_user,
            full_names=current_user.full_names or current_user.username
        )

    # ============= HEALTH CHECK =============

    @app.route('/health')
    def health_check():
        """Health check endpoint for monitoring"""
        status = {
            'status': 'healthy',
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'services': {
                'database': 'ok',
                'neural_model': (
                    'loaded' if new_translator_loaded
                    else 'ct2' if os.path.exists(os.path.join(os.path.dirname(__file__), 'checkpoints', 'best-ct2-int8', 'model.bin'))
                    else 'hf_fallback' if (os.getenv('HF_TRANSLATION_MODEL_ID') or os.getenv('HF_MODEL_ID'))
                    else 'not_loaded'
                ),
                'v2_models': [spec.id for spec in translation_models.available_specs()],
                'audio_directory': os.path.exists(audio_dir),
                # Yes/no only: whether Look & Tell can reach its vision service.
                'look_tell': bool(OPENROUTER_API_KEY),
            }
        }
        try:
            db.session.execute(db.text('SELECT 1'))
        except Exception as e:
            status['services']['database'] = f'error: {str(e)}'
            status['status'] = 'degraded'

        http_status = 200 if status['status'] == 'healthy' else 503
        return jsonify(status), http_status

    # ============= SPA CSRF TOKEN (bot11-web) =============

    @app.route('/bot11/api/csrf', methods=['GET'])
    def bot11_csrf():
        """Issue a session CSRF token for the Next.js SPA (bot11-web).

        The SPA fetches this same-origin through the Next rewrite proxy, then
        sends the token back as the X-CSRFToken header / csrf_token field.
        """
        return jsonify({'csrf_token': generate_csrf()})
    # ============= AUTH JSON API (bot11-web SPA) =============
    #
    # The Jinja pages (/login, /register, /forgot-password) render HTML and are
    # still used by the server-rendered surface. The SPA talks to these JSON
    # endpoints instead, so validation errors appear inline on the form instead
    # of navigating the browser away to a Flask page.

    def _auth_payload():
        """Accept either a JSON body or classic form fields."""
        return request.get_json(silent=True) or request.form

    @app.route('/bot11/api/login', methods=['POST'])
    @limiter.limit("15 per minute")
    def bot11_api_login():
        data = _auth_payload()
        username = (data.get('username') or '').strip()
        password = data.get('password') or ''

        if not username or not password:
            return jsonify(ok=False, error='Please enter both your username and password.'), 400

        # Usernames are stored sanitised (see User.clean_username), so look up
        # the cleaned form to match what registration actually saved.
        username = User.clean_username(username)
        user = User.query.filter_by(username=username).first()
        if not user or not user.check_password(password):
            # One message for both cases so the endpoint cannot be used to
            # discover which usernames exist.
            return jsonify(ok=False, error='Invalid username or password.'), 401
        if user.email_confirmed is False:
            return jsonify(
                ok=False,
                code='email_unconfirmed',
                can_resend=True,
                email=mask_email(user.email),
                error=(
                    'Please confirm your email before signing in. '
                    f'We sent a link to {mask_email(user.email)}.'
                ),
            ), 403
        if not login_user(user):
            return jsonify(ok=False, error='This account is inactive. Please contact support.'), 403

        if not user.session_epoch:
            user.session_epoch = str(uuid4())
        user.last_login = datetime.now(timezone.utc)
        session['auth_epoch'] = user.session_epoch
        log_activity(user.id, user.username, request.remote_addr, "Logged in")
        names_param = ",".join(user.get_names())
        if not user.role_chosen:
            redirect_to = '/choose-role'
        elif (user.user_type or 'general') == 'professional':
            # The /app hub is the games hub, which Professional accounts do not
            # have; Study is their home (the role chooser does the same).
            redirect_to = '/app/study'
        else:
            redirect_to = url_for('app_route', names=names_param)
        return jsonify(
            ok=True,
            redirect=redirect_to,
            user_type=user.user_type or 'general',
            role_chosen=bool(user.role_chosen),
        )

    @app.route('/bot11/api/register', methods=['POST'])
    @limiter.limit("10 per minute")
    def bot11_api_register():
        from sqlalchemy import func

        data = _auth_payload()
        username = (data.get('username') or '').strip()
        email = (data.get('email') or '').strip()
        password = data.get('password') or ''
        confirm_password = data.get('confirm_password') or ''
        names_input = (data.get('names') or '').strip()

        if not username or not email or not password:
            return jsonify(ok=False, error='Please fill in all fields.'), 400
        if password != confirm_password:
            return jsonify(ok=False, error='Passwords do not match.'), 400
        if len(password) < 8:
            return jsonify(ok=False, error='Password must be at least 8 characters.'), 400
        if '@' not in email or '.' not in email.rsplit('@', 1)[-1]:
            return jsonify(ok=False, error='Please enter a valid email address.'), 400
        if not data.get('accepted_terms'):
            return jsonify(
                ok=False,
                error='Please accept the Terms and Privacy Policy to create an account.',
            ), 400

        clean_username = User.clean_username(username)
        if not clean_username:
            return jsonify(ok=False, error='Username must contain letters or numbers.'), 400
        user_type = (data.get('user_type') or '').strip()
        if user_type and user_type not in ('student', 'general', 'professional'):
            return jsonify(ok=False, error='Choose Student, General or Professional.'), 400
        if User.query.filter(func.lower(User.username) == clean_username.lower()).first():
            return jsonify(ok=False, error='That username or email is already registered.'), 409
        if User.query.filter(func.lower(User.email) == email.lower()).first():
            return jsonify(ok=False, error='That username or email is already registered.'), 409

        if names_input:
            full_name = names_input.replace('"', '').replace("'", '').replace('[', '').replace(']', '').replace(',', '').strip()
        else:
            full_name = clean_username
        if not full_name:
            full_name = clean_username

        try:
            new_user = User(username=clean_username, email=email)
            new_user.set_password(password)
            new_user.full_names = full_name
            new_user.email_confirmed = False
            new_user.terms_accepted = True
            if user_type:
                new_user.user_type = user_type
                new_user.role_chosen = True
            new_user.generate_email_confirm_token(expires_in=86400)
            db.session.add(new_user)
            db.session.commit()
        except ValueError as e:
            db.session.rollback()
            return jsonify(ok=False, error=str(e)), 400
        except Exception:
            db.session.rollback()
            logger.exception("SPA registration failed")
            return jsonify(ok=False, error='Registration failed. Please try again.'), 500

        log_activity(new_user.id, new_user.username, request.remote_addr, "Registered")

        email_sent = send_confirmation_email(new_user, new_user.email_confirm_token)
        if email_sent:
            message = (
                'Account created. Check your inbox for the confirmation link, '
                'then sign in.'
            )
        else:
            message = (
                'Account created, but we could not send the confirmation email. '
                'Use “Resend confirmation email” or contact support.'
            )
        return jsonify(
            ok=True,
            requires_confirmation=True,
            email_sent=email_sent,
            email=mask_email(email),
            username=new_user.username,
            message=message,
        )

    @app.route('/bot11/api/resend-confirmation', methods=['POST'])
    @limiter.limit("5 per minute")
    def bot11_api_resend_confirmation():
        """Re-send the confirmation link for an account that is not active yet.

        The response is intentionally identical whether the identifier exists,
        is already confirmed, or is unknown, so the form cannot be used to
        discover which accounts are registered.
        """
        from sqlalchemy import func, or_

        data = _auth_payload()
        identifier = (
            data.get('email')
            or data.get('username')
            or data.get('identifier')
            or ''
        ).strip()
        generic = (
            'If that account is waiting for confirmation, a new link is on '
            'its way. Check your inbox and spam folder.'
        )
        if not identifier:
            return jsonify(ok=False, error='Please enter your username or email.'), 400

        user = User.query.filter(
            or_(
                func.lower(User.email) == identifier.lower(),
                User.username == User.clean_username(identifier),
            )
        ).first()
        if user and user.email_confirmed is False:
            user.generate_email_confirm_token(expires_in=86400)
            db.session.commit()
            if not send_confirmation_email(user, user.email_confirm_token):
                return jsonify(
                    ok=False,
                    error='We could not send the email right now. Please try again later.',
                ), 502
            log_activity(
                user.id, user.username, request.remote_addr,
                "Confirmation email resent",
            )

        return jsonify(ok=True, message=generic)

    @app.route('/bot11/api/forgot-password', methods=['POST'])
    @limiter.limit("5 per minute")
    def bot11_api_forgot_password():
        from sqlalchemy import func

        data = _auth_payload()
        email = (data.get('email') or '').strip()
        if not email:
            return jsonify(ok=False, error='Please enter your email address.'), 400

        user = User.query.filter(func.lower(User.email) == email.lower()).first()
        if user:
            token = user.generate_reset_token(expires_in=3600)
            db.session.commit()
            if not send_reset_email(user, token):
                # Do not expose delivery failures: a different response for a
                # real address would let an attacker enumerate accounts.
                logger.warning('Reset email could not be sent for user id %s', user.id)

        # Same wording whether or not the address exists, so the form cannot be
        # used to discover which emails are registered.
        return jsonify(ok=True, message='If that email is registered, a reset link is on its way.')

    @app.route('/bot11/api/reset-password', methods=['POST'])
    @limiter.limit("10 per minute")
    def bot11_api_reset_password():
        """Complete a password reset from the SPA's reset page."""
        data = _auth_payload()
        token = (data.get('token') or '').strip()
        password = data.get('password') or ''
        confirm_password = data.get('confirm_password') or ''

        if not token:
            return jsonify(ok=False, error='This reset link is missing its token.'), 400
        if not password or not confirm_password:
            return jsonify(ok=False, error='Please fill in both password fields.'), 400
        if password != confirm_password:
            return jsonify(ok=False, error='Passwords do not match.'), 400
        if len(password) < 8:
            return jsonify(ok=False, error='Password must be at least 8 characters.'), 400

        user = User.query.filter_by(reset_token=token).first()
        if not user or not user.verify_reset_token(token):
            return jsonify(
                ok=False,
                code='invalid_token',
                error='This reset link is invalid or has expired. Please request a new one.',
            ), 400

        try:
            user.set_password(password)
            user.clear_reset_token()
            # Invalidate every existing session for this account.
            user.session_epoch = str(uuid4())
            db.session.commit()
        except Exception:
            db.session.rollback()
            logger.exception("SPA password reset failed")
            return jsonify(ok=False, error='Could not update your password. Please try again.'), 500

        log_activity(user.id, user.username, request.remote_addr, "Password reset")
        return jsonify(
            ok=True,
            message='Password updated. You can sign in with your new password.',
        )

    # ============= LOGIN ROUTE =============

    @app.route('/')
    def home():
        return render_template('index.html')

    @app.route('/terms')
    def terms():
        return render_template('terms.html')

    @app.route('/privacy')
    def privacy():
        return render_template('privacy.html')

    @app.route('/login', methods=['GET', 'POST'])
    def login():
        if request.method == 'POST':
            username = request.form['username']
            password = request.form['password']
            user = User.query.filter_by(username=username).first()

            if user and user.check_password(password):
                if user.email_confirmed is False:
                    flash(
                        'Please confirm your email address before signing in. '
                        'Check your inbox for the link we sent you.',
                        'warning',
                    )
                    return render_template('login.html', names=request.args.get('names', ''))
                # login_user() returns False for inactive accounts; without
                # checking it the browser would be redirected to /app while not
                # actually logged in. get_names() always yields a list of
                # strings, so the join below cannot raise.
                if not login_user(user):
                    flash('This account is inactive. Please contact support.', 'danger')
                    return render_template('login.html', names=request.args.get('names', ''))
                if not user.session_epoch:
                    user.session_epoch = str(uuid4())
                user.last_login = datetime.now(timezone.utc)
                session['auth_epoch'] = user.session_epoch
                log_activity(user.id, user.username, request.remote_addr, "Logged in")
                names_param = ",".join(user.get_names())
                return redirect(url_for('app_route', names=names_param))
            flash('Login Unsuccessful. Please check username and password', 'danger')
        names = request.args.get('names', '')
        return render_template('login.html', names=names)

    @app.route('/forgot-password', methods=['GET', 'POST'])
    def forgot_password():
        if request.method == 'POST':
            email = request.form.get('email', '').strip().lower()
            from sqlalchemy import func
            user = User.query.filter(func.lower(User.email) == email).first()
            
            if user:
                # Generate reset token (valid for 1 hour)
                token = user.generate_reset_token(expires_in=3600)
                db.session.commit()
                
                # Send reset email. Delivery failures are logged, never shown,
                # so the response cannot reveal whether the address exists.
                if not send_reset_email(user, token):
                    logger.warning('Reset email could not be sent for user id %s', user.id)
            
            flash('If that email is registered, a reset link has been sent.', 'success')
            return redirect(url_for('login'))
        
        return render_template('forgot_password.html')

    @app.route('/reset-password/<token>', methods=['GET', 'POST'])
    def reset_password(token):
        user = User.query.filter_by(reset_token=token).first()
        
        if not user or not user.verify_reset_token(token):
            flash('Invalid or expired reset link. Please request a new one.', 'danger')
            return redirect(url_for('forgot_password'))
        
        if request.method == 'POST':
            password = request.form.get('password', '')
            confirm_password = request.form.get('confirm_password', '')
            
            if not password or not confirm_password:
                flash('Please fill in all fields', 'danger')
                return render_template('reset_password.html', token=token)
            
            if password != confirm_password:
                flash('Passwords do not match', 'danger')
                return render_template('reset_password.html', token=token)
            
            if len(password) < 8:
                flash('Password must be at least 8 characters', 'danger')
                return render_template('reset_password.html', token=token)
            
            try:
                user.set_password(password)
                user.clear_reset_token()
                # Invalidate every existing session for this account.
                user.session_epoch = str(uuid4())
                db.session.commit()
                
                log_activity(user.id, user.username, request.remote_addr, "Password reset")
                flash('Password reset successful! Please log in with your new password.', 'success')
                return redirect(url_for('login'))
            except Exception as e:
                flash(f'Failed to reset password: {str(e)}', 'danger')
                return render_template('reset_password.html', token=token)
        
        return render_template('reset_password.html', token=token)

    @app.route('/confirm-email/<token>')
    def confirm_email(token):
        """Verify a new account's email address, then hand over to sign-in."""
        user = User.query.filter_by(email_confirm_token=token).first()
        if not user or not user.verify_email_confirm_token(token):
            flash(
                'This confirmation link is invalid or has expired. '
                'Please request a new one.',
                'danger',
            )
            return redirect(url_for('login', confirmed='0'))

        user.email_confirmed = True
        user.clear_email_confirm_token()
        db.session.commit()
        log_activity(
            user.id, user.username, request.remote_addr,
            "Email confirmed",
        )
        flash(
            'Your email is confirmed — welcome to ! '
            'Please sign in.',
            'success',
        )
        return redirect(url_for('login', confirmed='1', username=user.username))

    @app.route('/register', methods=['GET', 'POST'])
    def register():
        if request.method == 'POST':
            username = request.form['username']
            email = request.form['email']
            password = request.form['password']
            confirm_password = request.form['confirm_password']
            names_input = request.form.get('names', '').strip()
            if names_input:
                clean_name = names_input.replace('"', '').replace("'", "").replace('[', '').replace(']', '').replace(',', '').strip()
            else:
                clean_name = username
            full_name = clean_name
            if not username or not password or not email:
                flash('Please fill in all fields', 'danger')
                return render_template('register.html')
            if '@' not in email or '.' not in email.rsplit('@', 1)[-1]:
                flash('Please enter a valid email address.', 'danger')
                return render_template('register.html')
            if password != confirm_password:
                flash('Passwords do not match', 'danger')
                return render_template('register.html')
            if len(password) < 8:
                flash('Password must be at least 8 characters.', 'danger')
                return render_template('register.html')
            if not request.form.get('terms'):
                flash('Please accept the Terms and Privacy Policy to create an account.', 'danger')
                return render_template('register.html')
            clean_username = User.clean_username(username)
            if not clean_username:
                flash('Username must contain letters or numbers.', 'danger')
                return render_template('register.html')
            if User.query.filter_by(username=clean_username).first():
                flash('Username already exists', 'danger')
                return render_template('register.html')
            from sqlalchemy import func
            if User.query.filter(func.lower(User.email) == email.lower()).first():
                flash('Email already registered', 'danger')
                return render_template('register.html')
            try:
                new_user = User(username=clean_username, email=email)
                new_user.set_password(password)
                new_user.full_names = full_name
                new_user.email_confirmed = False
                new_user.terms_accepted = True
                new_user.generate_email_confirm_token(expires_in=86400)
                db.session.add(new_user)
                db.session.commit()
                log_activity(new_user.id, new_user.username, request.remote_addr, "Registered")
            except Exception as e:
                db.session.rollback()
                flash(f'Registration failed: {str(e)}', 'danger')
                return render_template('register.html')

            if send_confirmation_email(new_user, new_user.email_confirm_token):
                flash(
                    'Account created! Check your inbox for the confirmation '
                    'link, then sign in.',
                    'success',
                )
            else:
                flash(
                    'Account created, but we could not send the confirmation '
                    'email. Please contact support or try signing in later.',
                    'warning',
                )
            return redirect(url_for('login'))
        return render_template('register.html')

    @app.route('/logout')
    @login_required
    def logout():
        logout_user()
        flash('You have been logged out.', 'info')
        return redirect(url_for('home'))

    @app.route('/app')
    @login_required
    def app_route():
        names_param = request.args.get('names', '')
        if names_param:
            full_name = names_param
        else:
            full_name = ' '.join(current_user.get_names())
        resp = make_response(render_template('app.html',
                            username=current_user.username,
                            full_names=full_name))
        # Prevent browsers/proxies from caching the SPA so game/UI fixes always load
        resp.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, post-check=0, pre-check=0'
        resp.headers['Pragma'] = 'no-cache'
        resp.headers['Expires'] = '0'
        return resp

    @app.route('/choose-role', methods=['GET', 'POST'])
    @login_required
    def choose_role():
        if request.method == 'POST':
            user_type = request.form.get('user_type')
            if user_type in ('student', 'general', 'professional'):
                current_user.user_type = user_type
                current_user.role_chosen = True
                db.session.commit()
                return jsonify({'success': True, 'user_type': user_type})
            return jsonify({'success': False, 'error': 'Invalid role'}), 400
        return render_template('choose_role.html')

    @app.route('/api/user/role', methods=['GET', 'POST'])
    @login_required
    def api_user_role():
        if request.method == 'POST':
            payload = request.get_json(silent=True) or request.form
            user_type = (payload.get('user_type') or '').strip()
            if user_type not in ('student', 'general', 'professional'):
                return jsonify({'success': False, 'error': 'Choose Student, General or Professional.'}), 400
            current_user.user_type = user_type
            current_user.role_chosen = True
            db.session.commit()
            return jsonify({
                'success': True,
                'user_type': user_type,
                'role_chosen': True,
            })
        return jsonify({
            'user_type': current_user.user_type or 'general',
            'role_chosen': bool(current_user.role_chosen),
        })

    PROFILE_GENDERS = {'female', 'male', 'non-binary', 'prefer-not-to-say'}
    PROFILE_AGES = {
        'under-13', '13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+',
        'prefer-not-to-say',
    }
    PROFILE_EDUCATION = {
        'primary', 'jhs', 'shs', 'diploma', 'bachelor', 'master', 'phd',
        'other',
    }
    PROFILE_DIALECTS = {
        'ada', 'ningo', 'prampram', 'shai', 'osudoku', 'krobo', 'kpone',
    }

    def _profile_payload(user):
        return {
            'id': user.id,
            'username': user.username,
            'full_names': user.get_names(),
            'is_admin': bool(user.is_admin),
            'avatar_url': user.avatar_url or None,
            'user_type': user.user_type or 'general',
            'role_chosen': bool(user.role_chosen),
            'gender': user.gender or '',
            'age_range': user.age_range or '',
            'education_level': user.education_level or '',
            'school': user.school or '',
            'program': user.program or '',
            'dangme_area': user.dangme_area or '',
            'dialect': user.dialect or '',
            'bio': user.bio or '',
        }

    @app.route('/api/user/profile', methods=['GET', 'POST'])
    @login_required
    def user_profile():
        if request.method == 'GET':
            return jsonify({'success': True, 'profile': _profile_payload(current_user)})

        data = request.get_json(silent=True) or {}
        text_fields = {
            'gender': 24,
            'age_range': 24,
            'education_level': 40,
            'school': 160,
            'program': 160,
            'dangme_area': 80,
            'dialect': 40,
            'bio': 400,
        }
        values = {}
        for field, limit in text_fields.items():
            if field not in data:
                continue
            raw = data.get(field)
            if raw is None:
                values[field] = ''
            elif not isinstance(raw, str):
                return jsonify({'success': False, 'error': f'{field} must be text.'}), 400
            else:
                values[field] = raw.strip()[:limit]

        if values.get('gender') and values['gender'] not in PROFILE_GENDERS:
            return jsonify({'success': False, 'error': 'Choose a valid gender option.'}), 400
        if values.get('age_range') and values['age_range'] not in PROFILE_AGES:
            return jsonify({'success': False, 'error': 'Choose a valid age range.'}), 400
        if values.get('education_level') and values['education_level'] not in PROFILE_EDUCATION:
            return jsonify({'success': False, 'error': 'Choose a valid education level.'}), 400
        # Earlier builds split Krobo into its two states.
        if values.get('dialect') in ('yilo-krobo', 'manya-krobo'):
            values['dialect'] = 'krobo'
        if values.get('dialect') and values['dialect'] not in PROFILE_DIALECTS:
            return jsonify({'success': False, 'error': 'Choose one of the seven Dangme dialects.'}), 400

        for field, value in values.items():
            setattr(current_user, field, value or None)
        db.session.commit()
        return jsonify({'success': True, 'profile': _profile_payload(current_user)})


    # ============================================================
    # TRANSLATION ENDPOINT - UPDATED WITH NEURAL MODEL
    # ============================================================
    
    @app.route('/api/translate/models', methods=['GET'])
    def translate_models():
        """List opt-in translation models. Copy is supplied by the server."""
        return jsonify({
            'success': True,
            'models': translation_models.public_models(),
            'copy': translation_models.PUBLIC_COPY,
            'max_chars': translation_models.MAX_SOURCE_CHARS,
        })

    @app.route('/api/translate', methods=['POST'])
    @login_required
    @limiter.limit("60/minute")
    def translate_text():
        """Unified translation service using trained MarianMT model.

        An optional ``model`` field selects an opt-in V2 CT2 checkpoint.  When
        it is absent (or ``default``), the original pipeline runs unchanged.
        """
        try:
            data = request.get_json()
            text = data.get('text', '').strip()
            from_lang = data.get('from_language', 'auto')
            to_lang = data.get('to_language', 'english')
            requested_model = (
                data.get('model') or data.get('model_id') or translation_models.DEFAULT_MODEL_ID
            )

            if not text:
                return jsonify({'success': False, 'error': 'No text provided'}), 400
            if len(text) > 5000:
                return jsonify({'success': False, 'error': 'Text is too long (maximum 5000 characters).'}), 413

            if from_lang == 'auto':
                from_lang = detect_language(text)
                logger.debug(f"Auto-detected language: {from_lang}")

            # Phrases the corpus already holds (greetings, everyday words) come
            # straight from it, with every recorded form, before any model runs.
            try:
                translation_models.resolve_spec(requested_model)
            except translation_models.UnknownTranslationModel as exc:
                return jsonify({'success': False, 'error': str(exc)}), 400
            forms = corpus_forms(text, from_lang, to_lang) if len(text) <= 120 else []
            if forms:
                payload = {
                    'translated_text': forms[0],
                    'method': 'corpus',
                    'model': 'corpus',
                    'needs_review': False,
                    'model_fallback': None,
                    'confidence': None,
                    'alternatives': [{'text': f, 'confidence': None, 'source': 'corpus'} for f in forms[1:]],
                }
            else:
                # do_translate() remains the single tested default path.  V2
                # models are opt-in, bounded to one short sentence, and never
                # split inside this request handler.
                payload, status, error = _translate_with_optional_model(
                    text, from_lang, to_lang, requested_model
                )
                if payload is None:
                    return jsonify({'success': False, 'error': error}), status

            result = payload['translated_text']
            method_used = payload['method']

            log_activity(current_user.id, current_user.username, request.remote_addr,
                        f"Translation ({method_used}): {text[:50]}... -> {result[:50]}...")

            return jsonify({
                'success': True,
                'translated_text': result,
                'original': text,
                'method': method_used,
                'from_language': from_lang,
                'to_language': to_lang,
                'trained_model_loaded': new_translator_loaded,
                'model': payload['model'],
                'needs_review': payload['needs_review'],
                'model_fallback': payload['model_fallback'],
                'confidence': payload.get('confidence'),
                'alternatives': payload.get('alternatives', []),
            })

        except Exception as e:
            logger.error(f"Translation error: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/translate/suggest', methods=['POST'])
    @login_required
    def suggest_translation():
        """Get suggestions for similar words."""
        try:
            data = request.json
            text = data.get('text', '').strip()
            language = data.get('language', 'dangme').lower()

            if not text:
                return jsonify({'success': False, 'error': 'No text provided'}), 400

            suggestions = translator.find_similar_words(text, language)

            return jsonify({
                'success': True,
                'text': text,
                'suggestions': suggestions,
                'count': len(suggestions)
            })
        except Exception as e:
            logger.error(f"Suggestion error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/translate/add', methods=['POST'])
    @login_required
    def add_translation():
        """Add a new translation to the database (admin only)."""
        try:
            if not current_user.is_admin:
                return jsonify({'success': False, 'error': 'Admin access required'}), 403

            data = request.json
            dangme = data.get('dangme', '').strip()
            english = data.get('english', '').strip()

            if not dangme or not english:
                return jsonify({'success': False, 'error': 'Both Dangme and English are required'}), 400

            translator.add_translation(dangme, english)
            _CORPUS_INDEX.clear()  # corpus-first lookups see the correction now
            
            log_activity(current_user.id, current_user.username, request.remote_addr,
                        f"Added translation: {dangme} -> {english}")
            
            return jsonify({
                'success': True,
                'message': f'Translation added: {dangme} -> {english}'
            })
        except Exception as e:
            logger.error(f"Add translation error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/translate/stats', methods=['GET'])
    @login_required
    def get_translation_stats():
        """Get translation statistics including trained model status"""
        try:
            model_info = {}
            if new_translator_loaded and new_translator:
                model_info = {
                    'loaded': True,
                    'model_dir': new_translator.model_dir,
                    'device': new_translator.device,
                }
            else:
                model_info = {'loaded': False}
            
            stats = {
                'dangme_words': len(translator.rules.translations.get('dangme_to_english', {})),
                'english_words': len(translator.rules.translations.get('english_to_dangme', {})),
                'neural': model_info,
                # Names/untranslatable nouns that are preserved during
                # translation, plus the words known to be translatable.
                'nouns': noun_guard.stats(),
            }

            return jsonify({
                'success': True,
                'stats': stats
            })
        except Exception as e:
            logger.error(f"Translation stats error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/translate/proper-nouns', methods=['GET'])
    @login_required
    def get_proper_nouns():
        """List/search the nouns that are kept unchanged during translation.

        Query parameters:
            q        - substring to search for (case-insensitive)
            category - exact category name (Countries, Languages, ...)
            limit    - maximum results (default 100, max 500)
        """
        try:
            query = (request.args.get('q') or '').strip()
            category = (request.args.get('category') or '').strip()
            try:
                limit = int(request.args.get('limit', 100))
            except (TypeError, ValueError):
                limit = 100
            limit = max(1, min(limit, 500))

            results = noun_guard.search(query=query, category=category, limit=limit)
            return jsonify({
                'success': True,
                'query': query,
                'category': category,
                'count': len(results),
                'results': results,
                'categories': noun_guard.categories(),
                'stats': noun_guard.stats(),
            })
        except Exception as e:
            logger.error(f"Proper noun list error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/look-tell', methods=['POST'])
    @login_required
    @limiter.limit("20/minute")
    def look_tell():
        """Identify an object from a captured camera image.

        Accepts ``multipart/form-data`` with an ``image`` file.  The vision
        model returns an English label, which is then run through the normal
        translation pipeline so the response already contains the Dangme
        equivalent — that keeps the client free of any translation secrets.
        """
        try:
            if not OPENROUTER_API_KEY:
                return jsonify({
                    'success': False,
                    'error': 'Look & Tell is not configured on the server yet.',
                }), 503

            if 'image' not in request.files:
                return jsonify({'success': False, 'error': 'No image provided'}), 400

            upload = request.files['image']
            if not upload or not upload.filename:
                return jsonify({'success': False, 'error': 'No image file received'}), 400

            allowed = {'image/jpeg', 'image/jpg', 'image/png', 'image/webp'}
            if upload.mimetype not in allowed:
                return jsonify({'success': False, 'error': 'Only JPG, PNG and WebP images are supported'}), 415

            # Cap upload size before reading the whole body.
            request.stream  # noqa: B018 - touched only to surface a bad body error early
            image_bytes = upload.read()
            if len(image_bytes) > 5 * 1024 * 1024:
                return jsonify({'success': False, 'error': 'Image is too large (max 5 MB)'}), 413
            if len(image_bytes) < 16:
                return jsonify({'success': False, 'error': 'Image is too small to identify'}), 400

            # Trust the file's signature, not only the browser-provided MIME
            # type, so a mislabelled upload cannot reach the vision model.
            head = image_bytes[:16]
            if not (
                head.startswith(b"\xff\xd8")  # JPEG
                or head.startswith(b"\x89PNG")  # PNG
                or (head.startswith(b"RIFF") and b"WEBP" in image_bytes[:16])
            ):
                return jsonify({
                    'success': False,
                    'error': 'That file is not a JPG, PNG or WebP image.',
                }), 415

            mode = (request.form.get('mode') or 'object').strip().lower()
            if mode == 'text':
                recognised = _vision_read_text(image_bytes)
                if not recognised:
                    return jsonify({
                        'success': False,
                        'error': (
                            'No readable text found. Fill the frame with the page '
                            'and hold the phone steady.'
                        ),
                    }), 502

                wants_translation = str(
                    request.form.get('translate') or ''
                ).strip().lower() in {'1', 'true', 'yes', 'on'}
                translated = ''
                method = None
                if wants_translation:
                    translated, method = do_translate(recognised, 'english', 'dangme')
                    translated = translated or ''

                try:
                    log_activity(
                        current_user.id, current_user.username, request.remote_addr,
                        f"Look & Tell text: {recognised[:60]}",
                    )
                except Exception as log_exc:  # never lose a result over an audit write
                    db.session.rollback()
                    logger.warning(f"Look & Tell activity log failed: {log_exc}")

                return jsonify({
                    'success': True,
                    'mode': 'text',
                    'text': recognised,
                    'english_text': recognised,
                    'dangme_text': translated,
                    'translation_method': method,
                })

            label_en = _vision_describe_image(image_bytes)
            if not label_en:
                return jsonify({
                    'success': False,
                    'error': 'Could not identify the object. Try holding steadier on something clearly in view.',
                }), 502

            # Translate the label through the protected translation pipeline so
            # it stays bilingual English / Dangme.  Names are preserved.
            translated, method = do_translate(label_en, 'english', 'dangme')
            label_dg = translated if translated else label_en

            try:
                log_activity(
                    current_user.id, current_user.username, request.remote_addr,
                    f"Look & Tell: {label_en[:60]} -> {label_dg[:60]}",
                )
            except Exception as log_exc:  # never lose a result over an audit write
                db.session.rollback()
                logger.warning(f"Look & Tell activity log failed: {log_exc}")

            return jsonify({
                'success': True,
                'mode': 'object',
                'label': label_en,
                'english_label': label_en,
                'dangme_label': label_dg,
                'translation_method': method,
            })
        except Exception as exc:
            logger.error(f"Look & Tell error: {exc}")
            return jsonify({'success': False, 'error': str(exc)}), 500

    # ============================================================
    # DANGME WORD SUGGESTIONS (autocomplete from MODEL_TRAINER.json)
    # ============================================================
    _dangme_suggestions_cache = None

    def _load_dangme_suggestions():
        nonlocal _dangme_suggestions_cache
        if _dangme_suggestions_cache is not None:
            return _dangme_suggestions_cache
        try:
            data_path = os.path.join(os.path.dirname(__file__), 'data', 'MODEL_TRAINER.json')
            with open(data_path, 'r', encoding='utf-8') as f:
                raw = json.load(f)
            pairs = raw.get('dangme_to_english', {})
            # Build suggestion list: (dangme_word, english_meaning)
            suggestions = []
            seen = set()
            for dangme, english_list in pairs.items():
                key = dangme.strip().lower()
                if key in seen or len(dangme) > 60:
                    continue
                seen.add(key)
                meaning = english_list[0] if isinstance(english_list, list) and english_list else ''
                suggestions.append({'word': dangme.strip(), 'meaning': str(meaning)[:50]})
            _dangme_suggestions_cache = suggestions
            logger.info(f"Loaded {len(suggestions)} Dangme suggestions from MODEL_TRAINER.json")
            return suggestions
        except Exception as e:
            logger.error(f"Failed to load Dangme suggestions: {e}")
            return []

    @app.route('/api/dangme-suggest')
    def dangme_suggest():
        """Return Dangme word suggestions based on prefix."""
        try:
            query = request.args.get('q', '').strip().lower()
            if not query or len(query) < 1:
                return jsonify({'success': True, 'suggestions': []})
            all_words = _load_dangme_suggestions()
            # Prefix match on Dangme word
            prefix_matches = [w for w in all_words if w['word'].lower().startswith(query)]
            # Also do substring match if few prefix results
            if len(prefix_matches) < 5:
                sub_matches = [w for w in all_words if query in w['word'].lower() and w not in prefix_matches]
                prefix_matches.extend(sub_matches)
            # Limit to 10 results
            results = prefix_matches[:10]
            return jsonify({'success': True, 'suggestions': results})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/chat/route', methods=['POST'])
    @login_required
    @limiter.limit("30/minute")
    def chat_route():
        """Classify a chat message before the AI is called.

        Translation requests are answered by the deterministic translation
        pipeline; ordinary language questions are left for the AI.
        """
        data = request.get_json(silent=True) or {}
        message = str(data.get('message', '')).strip()
        input_language = str(data.get('input_language', 'english')).lower()
        response_language = str(data.get('response_language', 'english')).lower()
        if not message:
            return jsonify({'success': False, 'routed': False, 'error': 'No message provided'}), 400
        if len(message) > 5000:
            return jsonify({'success': False, 'routed': False, 'error': 'Message is too long.'}), 413

        detected = detect_translation_request(
            message,
            input_language,
            response_language,
            context=data.get('context'),
        )
        if detected is None:
            return jsonify({'success': True, 'routed': False})
        return jsonify(_translation_route_payload(detected))

    @app.route('/api/chat', methods=['POST'])
    @login_required
    @limiter.limit("10/minute")
    def chat_with_ai():
        """AI Chatbot endpoint with Dangme/English language selection.

        Translation routing logic:
        - English in, English out: No translation (direct AI chat).
        - English in, Dangme out: AI responds in English, then response is
          translated to Dangme via do_translate().
        - Dangme in, English out: User message is translated to English via
          do_translate() before being sent to the AI.
        - Dangme in, Dangme out: User message is translated to English before
          hitting the AI, and the AI's English response is translated to Dangme.
        """
        global api_counter
        # Same rule as the student community: chat is part of the student
        # experience. LOGIN_DISABLED (tests only) skips it like login_required.
        if (not current_app.config.get('LOGIN_DISABLED')
                and (getattr(current_user, 'user_type', None) or 'general') != 'student'):
            return jsonify({
                'success': False,
                'error': 'Dangme Buddy is available to student accounts only.',
            }), 403
        try:
            data = request.get_json()
            message = data.get('message', '').strip()
            input_language = data.get('input_language', 'english').lower()
            response_language = data.get('response_language', 'english').lower()

            if input_language not in ('dangme', 'english') or response_language not in ('dangme', 'english'):
                return jsonify({'success': False, 'error': 'Languages must be "dangme" or "english"'}), 400

            if not message:
                return jsonify({'success': False, 'error': 'No message provided'}), 400
            if len(message) > 5000:
                return jsonify({'success': False, 'error': 'Message is too long (maximum 5000 characters).'}), 413

            detected = detect_translation_request(
                message,
                input_language,
                response_language,
                context=data.get('context'),
            )
            if detected is not None:
                payload = _translation_route_payload(detected)
                if payload.get('success') and payload.get('answer'):
                    user_id, username = _current_actor()
                    log_activity(
                        user_id,
                        username,
                        request.remote_addr,
                        f"Chat translation ({payload['from_language']}->{payload['to_language']}): "
                        f"{str(payload.get('original', ''))[:50]}",
                    )
                return jsonify(payload)

            user_id, username = _current_actor()
            logger.info(f"Chat from {username} (in={input_language}, out={response_language}): {message[:100]}...")

            input_translation_method = None
            response_translation_method = None

            # Step 1: Translate user input to English if it is in Dangme
            if input_language == 'dangme':
                translated_input, input_translation_method = do_translate(message, 'dangme', 'english')
                send_to_ai = translated_input if translated_input and translated_input != message else message
            else:
                send_to_ai = message

            # Step 2: Call the AI (always with English input). Skip providers
            # with no key instead of sending a guaranteed 401.
            context = str(data.get('context') or '').strip()
            ai_prompt = send_to_ai
            if context:
                ai_prompt = (
                    f"Conversation context (for reference only): {context[:600]}\n\n"
                    f"Learner: {send_to_ai}"
                )
            result = {'success': False, 'error': 'No AI provider configured'}
            if GROQ_API_KEY:
                result = call_groq(ai_prompt)
                if not result['success']:
                    logger.warning(f"Groq failed, falling back to DeepSeek: {result.get('error')}")
            if not result['success'] and DEEPSEEK_API_KEY:
                result = call_deepseek(ai_prompt)
                if not result['success']:
                    logger.warning(f"DeepSeek failed, falling back to OpenRouter: {result.get('error')}")
            if not result['success'] and OPENROUTER_API_KEY:
                result = call_openrouter(ai_prompt)

            if not result['success']:
                # Provide specific guidance based on what failed
                configured = []
                if GROQ_API_KEY:
                    configured.append('Groq')
                if DEEPSEEK_API_KEY:
                    configured.append('DeepSeek')
                if OPENROUTER_API_KEY:
                    configured.append('OpenRouter')
                if not configured:
                    error_msg = ('AI service is not configured. Please add an OPENROUTER_API_KEY '
                                 '(or GROQ_API_KEY / DEEPSEEK_API_KEY) to the .env file.')
                else:
                    error_msg = ('The AI service is temporarily unavailable ('
                                 + '/'.join(configured) + ' could not answer). Please try again in a moment.')
                return jsonify({
                    'success': False,
                    'error': error_msg,
                    'details': result.get('error')
                }), 503

            ai_response = result['response']

            # Step 3: Translate AI response to Dangme if requested.
            if response_language == 'dangme':
                final_answer, response_translation_method = do_translate(ai_response, 'english', 'dangme')
                if not final_answer or final_answer == ai_response:
                    final_answer = ai_response
            else:
                final_answer = ai_response

            log_activity(user_id, username, request.remote_addr,
                        f"Chat (in={input_language}, out={response_language}): {message[:50]}... -> {final_answer[:50]}...")

            return jsonify({
                'success': True,
                'routed': False,
                'answer': final_answer,
                'english_response': ai_response,
                'input_language': input_language,
                'response_language': response_language,
                'input_translation_method': input_translation_method,
                'response_translation_method': response_translation_method,
                'provider': result['provider'],
                'timestamp': datetime.now().isoformat()
            })
        except Exception as e:
            logger.error(f"Chat error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============================================================
    # SPEECH-TO-TEXT — VOICE TRANSLATOR (English microphone input)
    # ============================================================
    #
    # The browser records a short English clip with MediaRecorder and posts it
    # here.  Groq Whisper turns it into text; the *client* then sends that text
    # through the existing /api/translate pipeline, exactly like typed input.
    # Keeping the two steps separate means this endpoint can never change or
    # bypass the trained translation model, the proper-noun guard, or TTS.

    @app.route('/api/speech/transcribe', methods=['POST'])
    @login_required
    @limiter.limit("30/minute")
    def transcribe_speech():
        """Transcribe a short English recording with Groq Whisper.

        Accepts ``multipart/form-data`` with an ``audio`` file.  A successful
        response contains only the transcript; translation is deliberately left
        to the existing ``/api/translate`` endpoint.
        """
        try:
            if not GROQ_API_KEY:
                return jsonify({
                    'success': False,
                    'error': 'Voice input is not configured on the server yet.',
                }), 503

            upload = request.files.get('audio')
            if upload is None or not upload.filename:
                return jsonify({
                    'success': False,
                    'error': 'No recording was received. Please try again.',
                }), 400

            mime = (upload.mimetype or '').split(';', 1)[0].strip().lower()
            extension = SPEECH_AUDIO_TYPES.get(mime)

            # Some browsers omit the Blob MIME type; fall back to the filename
            # extension so a valid recording is not rejected unnecessarily.
            if not extension and '.' in (upload.filename or ''):
                suffix = upload.filename.rsplit('.', 1)[-1].lower()
                if suffix in SPEECH_EXTENSION_TYPES:
                    extension = 'm4a' if suffix == 'mp4' else suffix
                    mime = SPEECH_EXTENSION_TYPES[suffix]

            if not extension:
                return jsonify({
                    'success': False,
                    'error': 'That audio format is not supported. Please record again in your browser.',
                }), 415

            audio_bytes = upload.read()
            if len(audio_bytes) < 1024:
                return jsonify({
                    'success': False,
                    'error': 'The recording was too short. Hold the microphone and speak a full sentence.',
                }), 400
            if len(audio_bytes) > SPEECH_MAX_BYTES:
                return jsonify({
                    'success': False,
                    'error': 'The recording is too long. Please keep it under about 30 seconds.',
                }), 413
            if not _looks_like_supported_audio(audio_bytes):
                return jsonify({
                    'success': False,
                    'error': 'That recording could not be read. Please try again.',
                }), 415

            # English is the only language the voice translator offers.  The
            # parameter is validated so the endpoint cannot be repurposed.
            language = (request.form.get('language') or 'en').strip().lower()
            if language != 'en':
                language = 'en'

            try:
                response = requests.post(
                    GROQ_STT_URL,
                    headers={'Authorization': f'Bearer {GROQ_API_KEY}'},
                    data={
                        'model': GROQ_STT_MODEL,
                        'language': language,
                        'response_format': 'json',
                        'temperature': '0',
                    },
                    files={'file': (f'voice-note.{extension}', audio_bytes, mime)},
                    timeout=60,
                )
            except requests.Timeout:
                return jsonify({
                    'success': False,
                    'error': 'Speech recognition took too long. Please try a shorter sentence.',
                }), 504
            except requests.RequestException as exc:
                logger.error(f"Speech recognition request failed: {exc}")
                return jsonify({
                    'success': False,
                    'error': 'Speech recognition is unavailable right now. Please try again shortly.',
                }), 502

            if response.status_code != 200:
                logger.warning(
                    "Groq speech recognition failed (%s): %s",
                    response.status_code,
                    (response.text or '')[:500],
                )
                if response.status_code == 429:
                    return jsonify({
                        'success': False,
                        'error': 'Voice input is busy right now. Wait a few seconds and try again.',
                    }), 429
                if response.status_code in (401, 403):
                    return jsonify({
                        'success': False,
                        'error': 'Voice input is not configured correctly on the server.',
                    }), 503
                return jsonify({
                    'success': False,
                    'error': 'Could not transcribe that recording. Please try again.',
                }), 502

            try:
                payload = response.json()
            except ValueError:
                payload = {}
            text = str(payload.get('text') or '').strip()
            if not text:
                return jsonify({
                    'success': False,
                    'error': 'No speech was detected. Please speak a little louder and try again.',
                }), 422

            try:
                log_activity(
                    current_user.id, current_user.username, request.remote_addr,
                    f"Voice transcription: {text[:80]}",
                )
            except Exception as log_exc:  # never lose a transcript over an audit write
                db.session.rollback()
                logger.warning(f"Voice transcription activity log failed: {log_exc}")

            return jsonify({
                'success': True,
                'text': text,
                'language': language,
                'model': GROQ_STT_MODEL,
            })
        except Exception as exc:
            logger.error(f"Speech transcription error: {exc}")
            return jsonify({
                'success': False,
                'error': 'Could not transcribe that recording. Please try again.',
            }), 500

    # ============================================================
    # TTS ENDPOINT - KEEP EXISTING
    # ============================================================
    
    @app.route('/tts', methods=['POST'])
    @login_required
    @limiter.limit("30/minute")
    def tts():
        try:
            data = request.json
            text = data.get('text')
            speed = float(data.get('speed', 1.0))
            voice_type = data.get('voiceType', 'adult-female')

            if not text:
                return jsonify({"error": "No text provided"}), 400
            if len(text) > 5000:
                return jsonify({"error": "Text is too long (maximum 5000 characters)."}), 413

            # Check cache first
            cache_key = hashlib.md5(f"{TTS_CACHE_VERSION}:{text}:{voice_type}:{speed}".encode()).hexdigest()
            cache_path = os.path.join(tts_cache_dir, f"{cache_key}.wav")
            if os.path.exists(cache_path):
                logger.info(f"TTS cache hit: {text[:30]}... -> {cache_key}")
                return send_file(cache_path, mimetype='audio/wav')

            # Collect the corpus WAVs.  Numerals *and* written number words
            # are converted to Dangme number phrases inside the helper, so
            # every number is voiced by the dedicated number engine.
            audio_files = collect_tts_audio_files(text)
            logger.info(f"TTS: Audio files collected: {audio_files}")

            voice_key = voice_type if voice_type in VALID_VOICES else 'adult-female'
            combined_audio, sample_rate = process_voice(audio_files, speed, voice_key)

            is_game_request = (len(text.strip().split()) == 1 and
                              text.strip() in valid_word_file_map and
                              request.referrer and '/app' in request.referrer)

            if is_game_request:
                log_activity(current_user.id, current_user.username, request.remote_addr, f"Game word played: {text}")
            else:
                log_activity(current_user.id, current_user.username, request.remote_addr, f"TTS generated: {text[:50]}...")

            if combined_audio is None or len(combined_audio) == 0:
                logger.error(f"TTS: No audio generated. Text: {text}, Voice: {voice_type}, Files attempted: {audio_files}")
                return jsonify({"error": "Failed to generate audio. No matching sounds found."}), 400

            if sample_rate is None:
                logger.error(f"TTS: Sample rate is None. Text: {text}, Voice: {voice_type}")
                return jsonify({"error": "Failed to generate audio. Sample rate not detected."}), 400

            logger.info(f"TTS: Audio generated successfully. Length: {len(combined_audio)} samples, Sample rate: {sample_rate}")
            
            audio_buffer = BytesIO()
            sf.write(audio_buffer, combined_audio, sample_rate, format='WAV')
            audio_buffer.seek(0)
            logger.info(f"TTS: WAV file written, size: {audio_buffer.getbuffer().nbytes} bytes")

            # Save to cache (atomic write: temp file + rename)
            audio_buffer.seek(0)
            cache_data = audio_buffer.read()
            tmp_path = cache_path + '.tmp'
            try:
                with open(tmp_path, 'wb') as f:
                    f.write(cache_data)
                os.replace(tmp_path, cache_path)
                logger.info(f"TTS: Cached audio for key {cache_key}")
            except Exception as e:
                logger.warning(f"TTS: Cache write failed: {e}")
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

            audio_buffer.seek(0)
            return send_file(audio_buffer, mimetype='audio/wav')

        except Exception as e:
            logger.error(f"TTS error: {str(e)}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/tts/english/voices', methods=['GET'])
    @login_required
    def tts_english_voices():
        """The available English neural voices (default first)."""
        return jsonify({
            'success': True,
            'default': DEFAULT_ENGLISH_VOICE,
            'voices': [
                {'key': key, 'label': label}
                for key, label in ENGLISH_TTS_VOICES.items()
            ],
        })

    @app.route('/api/tts/english', methods=['POST'])
    @login_required
    @limiter.limit("30/minute")
    def tts_english():
        """Natural English speech via edge-tts, with a gTTS fallback.

        Kept separate from ``/tts`` because the Dangme corpus is WAV-based while
        English uses real neural MP3 voices. The default is a soft Nigerian
        English female voice (en-NG-EzinneNeural).
        """
        try:
            data = request.get_json(silent=True) or {}
            text = str(data.get('text') or '').strip()
            voice = str(data.get('voice') or DEFAULT_ENGLISH_VOICE)
            try:
                speed = float(data.get('speed', 1.0))
            except (TypeError, ValueError):
                speed = 1.0
            speed = max(0.5, min(2.0, speed))

            if not text:
                return jsonify({'error': 'No text provided'}), 400
            if len(text) > 5000:
                return jsonify({'error': 'Text is too long (maximum 5000 characters).'}), 413
            if voice not in ENGLISH_TTS_VOICES:
                voice = DEFAULT_ENGLISH_VOICE

            cache_key = hashlib.md5(
                f"en-v1:{text}:{voice}:{speed}".encode('utf-8')
            ).hexdigest()
            cache_path = os.path.join(english_tts_cache_dir, f"{cache_key}.mp3")
            if os.path.exists(cache_path) and os.path.getsize(cache_path) > 0:
                return send_file(cache_path, mimetype='audio/mpeg', conditional=True)

            tmp_path = cache_path + '.tmp'

            def _edge_save():
                import asyncio
                import edge_tts

                # edge-tts accepts a signed percentage such as "-10%".
                rate_pct = int(round((speed - 1.0) * 100))
                rate = f"{rate_pct:+d}%"

                async def run():
                    communicate = edge_tts.Communicate(text, voice, rate=rate)
                    await communicate.save(tmp_path)

                loop = asyncio.new_event_loop()
                try:
                    asyncio.set_event_loop(loop)
                    loop.run_until_complete(run())
                finally:
                    try:
                        loop.run_until_complete(loop.shutdown_asyncgens())
                    except Exception:
                        pass
                    loop.close()
                    asyncio.set_event_loop(None)

            error = None
            try:
                _edge_save()
            except Exception as exc:
                error = exc
                logger.warning("English edge-tts failed, trying gTTS: %s", exc)
                try:
                    from gtts import gTTS
                    gTTS(text=text, lang='en', tld='co.uk', slow=speed < 0.85).save(tmp_path)
                except Exception as fallback_exc:
                    logger.error("English gTTS fallback failed: %s", fallback_exc)
                    try:
                        os.remove(tmp_path)
                    except OSError:
                        pass
                    return jsonify({
                        'success': False,
                        'error': 'English speech is temporarily unavailable. Please try again.',
                        'details': str(error or fallback_exc),
                    }), 503

            if not os.path.exists(tmp_path) or os.path.getsize(tmp_path) == 0:
                return jsonify({'success': False, 'error': 'English speech returned no audio.'}), 502

            try:
                os.replace(tmp_path, cache_path)
            except OSError:
                # Another request may have written the same clip first.
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"English TTS ({voice}): {text[:50]}...",
            )
            return send_file(cache_path, mimetype='audio/mpeg', conditional=True)
        except Exception as e:
            logger.error(f"English TTS error: {str(e)}")
            return jsonify({'error': str(e)}), 500

    @app.route('/api/translate/with-tts', methods=['POST'])
    @login_required
    @limiter.limit("30/minute")
    def translate_with_tts():
        """Special endpoint for translation followed by immediate TTS"""
        try:
            data = request.json
            text = data.get('text', '').strip()
            gender = data.get('gender', 'female')
            age_group = data.get('age_group', 'adult')
            language = data.get('language', 'dangme')
            speed = float(data.get('speed', 1.0))
            
            if not text:
                return jsonify({"error": "No text provided"}), 400
            if len(text) > 5000:
                return jsonify({"error": "Text is too long (maximum 5000 characters)."}), 413

            from_lang = 'dangme' if language == 'dangme' else 'english'
            to_lang = 'english' if language == 'dangme' else 'dangme'

            # Use the same protected translation path as /api/translate so
            # names are never changed before TTS is generated.
            translated_text, translation_method = do_translate(text, from_lang, to_lang)
            logger.debug(f"Translate+TTS used {translation_method} translation")

            if not translated_text or translated_text == text:
                translated_text = text  # Keep original if translation fails

            # 1. Collect the corpus WAVs (numbers use the dedicated engine)
            audio_files = collect_tts_audio_files(translated_text)

            voice_key = f"{age_group}-{gender}"
            if voice_key not in VALID_VOICES:
                voice_key = 'adult-female'
            combined_audio, sample_rate = process_voice(audio_files, speed, voice_key)

            if combined_audio is None or len(combined_audio) == 0:
                return jsonify({"error": "Failed to generate audio for translated text."}), 400

            # 4. Prepare response
            audio_buffer = BytesIO()
            sf.write(audio_buffer, combined_audio, sample_rate, format='WAV')
            audio_buffer.seek(0)

            log_activity(current_user.id, current_user.username, request.remote_addr, f"Translate+TTS: {text[:50]}...")
            return send_file(audio_buffer, mimetype='audio/wav')

        except Exception as e:
            logger.error(f"Translate with TTS error: {str(e)}")
            return jsonify({"error": str(e)}), 500

    @app.route('/activity_logs')
    @login_required
    def activity_logs():
        if not current_user.is_admin:
            return "Access denied", 403
        logs = ActivityLog.query.order_by(ActivityLog.timestamp.desc()).all()
        return render_template('activity_logs.html', logs=logs)

    # ============= TEACHER DASHBOARD =============
    GAME_LABELS = {
        'picture': 'Picture Playground', 'number': 'Number Game', 'math': 'Math Game',
        'currency': 'Currency Game', 'vocab': 'Vocabulary Game', 'time-seasons': 'Time & Seasons',
    }

    def teacher_stats_rows():
        from sqlalchemy import func
        from models import GameSession
        rows = db.session.query(
            User.id, User.username, User.full_names, User.user_type,
            GameSession.game_type,
            func.count(GameSession.id).label('plays'),
            func.avg(GameSession.accuracy).label('avg_accuracy'),
            func.sum(GameSession.score).label('total_score'),
            func.max(GameSession.score).label('best_score'),
            func.max(GameSession.played_at).label('last_played'),
        ).join(GameSession, GameSession.user_id == User.id, isouter=True) \
         .filter(User.is_admin == False) \
         .group_by(User.id, User.username, User.full_names, User.user_type, GameSession.game_type) \
         .order_by(User.username, GameSession.game_type).all()
        return rows

    @app.route('/teacher-dashboard')
    @login_required
    def teacher_dashboard():
        if not current_user.is_admin:
            return "Access denied", 403
        rows = teacher_stats_rows()
        summary = {
            'students': User.query.filter(User.is_admin == False).count(),
            'plays': sum(int(r.plays or 0) for r in rows),
        }
        accs = [float(r.avg_accuracy or 0) for r in rows if (r.plays or 0) > 0]
        summary['avg_accuracy'] = round(sum(accs) / len(accs), 1) if accs else 0.0
        return render_template('teacher_dashboard.html', rows=rows,
                               labels=GAME_LABELS, summary=summary)

    @app.route('/teacher-dashboard/export.csv')
    @login_required
    def teacher_dashboard_export():
        if not current_user.is_admin:
            return "Access denied", 403
        import csv, io
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(['username', 'full_names', 'user_type', 'game_type',
                         'plays', 'avg_accuracy', 'total_score', 'best_score', 'last_played'])
        for r in teacher_stats_rows():
            writer.writerow([r.username, r.full_names or '', r.user_type or '',
                             r.game_type or '', int(r.plays or 0),
                             round(float(r.avg_accuracy or 0), 1),
                             int(r.total_score or 0), int(r.best_score or 0),
                             r.last_played.isoformat() if r.last_played else ''])
        from flask import Response
        return Response(buf.getvalue(), mimetype='text/csv',
                        headers={'Content-Disposition': 'attachment; filename=teacher_dashboard.csv'})

    @app.route('/api/user', methods=['GET'])
    @login_required
    def get_current_user():
        return jsonify(_profile_payload(current_user))

    # ============================================================
    # PROFILE AVATAR
    # ============================================================
    @app.route('/api/user/avatar', methods=['POST'])
    @login_required
    def upload_avatar():
        if 'image' not in request.files:
            return jsonify({'success': False, 'error': 'No image provided'}), 400
        file = request.files['image']
        if not file or file.filename == '':
            return jsonify({'success': False, 'error': 'No file selected'}), 400

        max_bytes = 5 * 1024 * 1024
        raw = file.read(max_bytes + 1)
        if len(raw) > max_bytes:
            return jsonify({'success': False, 'error': 'Image is too large (maximum 5 MB).'}), 413

        # Trust the bytes, not the extension or the browser-supplied MIME type.
        head = raw[:12]
        if head.startswith(b'\x89PNG\r\n\x1a\n'):
            ext = '.png'
        elif head.startswith(b'\xff\xd8\xff'):
            ext = '.jpg'
        elif head.startswith((b'GIF87a', b'GIF89a')):
            ext = '.gif'
        elif head.startswith(b'RIFF') and head[8:12] == b'WEBP':
            ext = '.webp'
        else:
            return jsonify({'success': False,
                            'error': 'That file is not a PNG, JPG, GIF or WEBP image.'}), 400

        avatar_dir = os.path.join(os.path.dirname(__file__), 'static', 'avatars')
        os.makedirs(avatar_dir, exist_ok=True)
        # Unique name per upload so browsers never show a stale cached image.
        safe_name = f"avatar_{current_user.id}_{uuid4().hex[:10]}{ext}"
        filepath = os.path.join(avatar_dir, safe_name)
        with open(filepath, 'wb') as out:
            out.write(raw)

        # Remove this user's previous avatar files.
        prefix = f"avatar_{current_user.id}"
        for existing in os.listdir(avatar_dir):
            if existing.startswith(prefix) and existing != safe_name:
                try:
                    os.remove(os.path.join(avatar_dir, existing))
                except OSError:
                    pass

        current_user.avatar_url = f"/static/avatars/{safe_name}"
        db.session.commit()
        return jsonify({'success': True, 'avatar_url': current_user.avatar_url})

    @app.route('/api/user/avatar', methods=['DELETE'])
    @login_required
    def delete_avatar():
        avatar_dir = os.path.join(os.path.dirname(__file__), 'static', 'avatars')
        prefix = f"avatar_{current_user.id}"
        if os.path.isdir(avatar_dir):
            for existing in os.listdir(avatar_dir):
                if existing.startswith(prefix):
                    try:
                        os.remove(os.path.join(avatar_dir, existing))
                    except OSError:
                        pass
        current_user.avatar_url = None
        db.session.commit()
        return jsonify({'success': True})

    # ============================================================
    # GAME ROUTES - KEEP EXISTING
    # ============================================================

    @app.route('/api/game/words')
    @login_required
    def api_game_words():
        try:
            import random
            import os
            
            audio_files = [f for f in os.listdir(audio_dir) if f.endswith('.wav')]
            intonation_chars = 'áãéɛɛ́ɛ̃íĩóɔɔ́ɔ̃úũã́ɛ̃́ĩ́ɔ̃́ṹɔ̄ɛ̄ūōīēāɔ̃̄ɛ̃̄ũ̄ĩ̄ã̄'
            
            recorded_words = []
            for f in audio_files:
                stem = os.path.splitext(f)[0].strip()
                if not stem or stem.isdigit() or stem in ['PAUSE', 'NGMLÓBI', 'Welcomewert8'] or len(stem) < 2:
                    continue
                recorded_words.append(stem)
            
            long_intonated = [w for w in recorded_words if len(w) >= 4 and any(c in intonation_chars for c in w.lower())]
            other_words = [w for w in recorded_words if w not in long_intonated]
            
            total_target = min(50, len(recorded_words))
            selected = []
            
            import math
            n_long_intonated = math.ceil(total_target * 0.95)
            n_long_intonated = min(n_long_intonated, total_target)
            if len(long_intonated) >= n_long_intonated:
                selected.extend(random.sample(long_intonated, n_long_intonated))
            elif len(long_intonated) > 0:
                selected.extend(long_intonated)
            
            remaining = total_target - len(selected)
            if remaining > 0 and other_words:
                pool = [w for w in other_words if w not in selected]
                random.shuffle(pool)
                selected.extend(pool[:remaining])
            
            while len(selected) < total_target:
                remaining_pool = [w for w in recorded_words if w not in selected]
                if not remaining_pool:
                    break
                selected.append(random.choice(remaining_pool))
                
            random.shuffle(selected)
            return jsonify({'success': True, 'words': selected, 'count': len(selected)})
        except Exception as e:
            logger.error(f"Error getting game words: {str(e)}")
            return jsonify({'success': False, 'error': 'Failed to get game words'}), 500

    @app.route('/api/game/pronounce', methods=['POST'])
    @login_required
    def game_pronounce_word():
        try:
            data = request.json
            word = data.get('word', '').strip()
            if not word:
                return jsonify({"error": "No word provided"}), 400
            # Audio files are looked up by filename; reject separators and
            # traversal sequences so the lookup can never escape audio_dir.
            if '..' in word or '/' in word or '\\' in word or '\x00' in word:
                return jsonify({"error": "Invalid word"}), 400
            
            filename = f"{word}.wav"
            filepath = os.path.join(audio_dir, filename)
            
            if not os.path.exists(filepath):
                all_files = os.listdir(audio_dir)
                found = False
                for f in all_files:
                    if f.lower() == filename.lower():
                        filepath = os.path.join(audio_dir, f)
                        found = True
                        break
                
                if not found:
                    # Numbers (figures or written English words) are routed
                    # through the dedicated number engine, exactly like /tts.
                    audio_seq = collect_tts_audio_files(word)

                    if not audio_seq:
                        return jsonify({"error": f"No audio components for '{word}'"}), 404

                    combined_audio, sample_rate = process_voice(audio_seq, 1.0, 'original')

                    if combined_audio is None or len(combined_audio) == 0:
                         return jsonify({"error": f"Audio for '{word}' could not be generated"}), 404

                    audio_buffer = BytesIO()
                    sf.write(audio_buffer, combined_audio, sample_rate, format='WAV')
                    audio_buffer.seek(0)
                    return send_file(audio_buffer, mimetype='audio/wav')
            
            return send_file(filepath, mimetype='audio/wav')
        except Exception as e:
            logger.error(f"Game pronunciation error: {str(e)}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/game/available-words')
    @login_required
    def get_available_game_words():
        return api_game_words()

    @app.route('/api/game/synonyms/question')
    @login_required
    def get_synonym_question():
        import random
        syns, all_words = get_synonyms_data()
        if not syns:
            return jsonify({'success': False, 'error': 'No synonym data available'}), 404
            
        # Prefer words with clear meaning; include concrete nouns that have multiple names.
        keys = list(syns.keys())
        word = random.choice(keys)
        correct_synonym = random.choice(syns[word])

        source = game_word_source(translator)
        meaning_raw = source.get(word, '')
        if isinstance(meaning_raw, list):
            meaning = meaning_raw[0] if meaning_raw else ''
        else:
            meaning = meaning_raw or ''
        # If meaning empty, try synonym
        if not meaning:
            m2 = source.get(correct_synonym, '')
            meaning = m2[0] if isinstance(m2, list) and m2 else (m2 or '')

        distractors = []
        attempts = 0
        while len(distractors) < 3 and attempts < 120:
            attempts += 1
            d = random.choice(all_words)
            if d != word and d != correct_synonym and d not in syns.get(word, []) and d not in distractors:
                distractors.append(d)

        while len(distractors) < 3:
            d = random.choice(keys)
            if d != word and d != correct_synonym and d not in syns.get(word, []) and d not in distractors:
                distractors.append(d)

        options = distractors + [correct_synonym]
        random.shuffle(options)

        return jsonify({
            'success': True,
            'word': word,
            'meaning': meaning,
            'correct_answer': correct_synonym,
            'options': options
        })

    # ============= MENTION MODE GAME =============

    @app.route('/api/game/mention/question')
    @login_required
    def get_mention_question():
        import random
        import os
        intonation_chars = 'áãéɛɛ́ɛ̃íĩóɔɔ́ɔ̃úũã́ɛ̃́ĩ́ɔ̃́ṹɔ̄ɛ̄ūōīēāɔ̃̄ɛ̃̄ũ̄ĩ̄ã̄'
        
        audio_files = [f for f in os.listdir(audio_dir) if f.endswith('.wav')]
        stems = [os.path.splitext(f)[0] for f in audio_files if not os.path.splitext(f)[0].isdigit() and len(os.path.splitext(f)[0]) > 1]
        
        long_intonated = [w for w in stems if len(w) >= 4 and any(c in intonation_chars for c in w.lower())]
        
        if not stems:
            return jsonify({'success': False, 'error': 'No recordings available'}), 404
        
        word = random.choice(long_intonated if long_intonated else stems)
        return jsonify({
            'success': True,
            'word': word
        })

    @app.route('/api/game/mention/compare', methods=['POST'])
    @login_required
    def compare_mention():
        try:
            import base64
            import librosa
            import numpy as np
            from scipy.spatial.distance import cosine
            
            data = request.json
            user_audio_b64 = data.get('audio')
            target_word = data.get('word')
            
            if not user_audio_b64 or not target_word:
                return jsonify({'success': False, 'error': 'Missing audio or word'}), 400
                
            header, encoded = user_audio_b64.split(",", 1) if ',' in user_audio_b64 else (None, user_audio_b64)
            audio_bytes = base64.b64decode(encoded)
            user_buffer = BytesIO(audio_bytes)
            
            user_y, user_sr = librosa.load(user_buffer, sr=None)
            
            if np.max(np.abs(user_y)) < 0.01:
                return jsonify({
                    'success': True, 'is_correct': False, 'accuracy_score': 0,
                    'pitch_feedback': 'No speech detected. Please speak louder and closer to the microphone.',
                    'user_pitch': 0, 'ref_pitch': 0
                })
            
            ref_path = os.path.join(audio_dir, f"{target_word}.wav")
            if not os.path.exists(ref_path):
                for f in os.listdir(audio_dir):
                    if f.lower() == f"{target_word.lower()}.wav":
                        ref_path = os.path.join(audio_dir, f)
                        break
            
            if not os.path.exists(ref_path):
                return jsonify({'success': False, 'error': 'Reference audio not found'}), 404
                
            ref_y, ref_sr = librosa.load(ref_path, sr=user_sr)
            
            def extract_pitch_contour(y, sr):
                pitches, magnitudes = librosa.piptrack(y=y, sr=sr)
                contour = []
                for t in range(pitches.shape[1]):
                    idx = magnitudes[:, t].argmax()
                    p = pitches[idx, t]
                    if p > 0:
                        contour.append(p)
                return np.array(contour) if contour else np.array([])
            
            user_pc = extract_pitch_contour(user_y, user_sr)
            ref_pc = extract_pitch_contour(ref_y, ref_sr)
            
            user_pitch = float(np.mean(user_pc)) if len(user_pc) > 0 else 0
            ref_pitch = float(np.mean(ref_pc)) if len(ref_pc) > 0 else 0
            
            pitch_feedback = "No pitch detected"
            user_has_pitch = user_pitch > 0 and len(user_pc) > len(user_pc) * 0.1
            ref_has_pitch = ref_pitch > 0
            
            if user_has_pitch and ref_has_pitch:
                diff_ratio = (user_pitch - ref_pitch) / ref_pitch
                if abs(diff_ratio) < 0.15:
                    pitch_feedback = f"Pitch correct! ({user_pitch:.0f} Hz, target {ref_pitch:.0f} Hz)"
                elif diff_ratio >= 0.15 and diff_ratio < 0.3:
                    pitch_feedback = f"⬆ Slightly high ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Lower your voice a little."
                elif diff_ratio >= 0.3:
                    pitch_feedback = f"⬆⬆ OVER-TONE! Too high ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Speak in a lower register."
                elif diff_ratio <= -0.15 and diff_ratio > -0.3:
                    pitch_feedback = f"⬇ Slightly low ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Raise your voice a little."
                else:
                    pitch_feedback = f"⬇⬇ UNDER-TONE! Too low ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Speak in a higher register."
            elif not user_has_pitch and ref_has_pitch:
                pitch_feedback = "Could not detect pitch. Try speaking more clearly into the microphone."
            elif ref_has_pitch:
                pitch_feedback = "Pitch detected but unclear. Speak with more force."

            user_mfcc = librosa.feature.mfcc(y=user_y, sr=user_sr, n_mfcc=13)
            ref_mfcc = librosa.feature.mfcc(y=ref_y, sr=ref_sr, n_mfcc=13)
            
            def normalize_mfcc(mfcc):
                mu = np.mean(mfcc, axis=1, keepdims=True)
                sigma = np.std(mfcc, axis=1, keepdims=True) + 1e-10
                return (mfcc - mu) / sigma
            
            user_mfcc_norm = normalize_mfcc(user_mfcc)
            ref_mfcc_norm = normalize_mfcc(ref_mfcc)
            
            user_mfcc_mean = np.mean(user_mfcc_norm, axis=1)
            ref_mfcc_mean = np.mean(ref_mfcc_norm, axis=1)
            
            similarity = max(0, 1 - cosine(user_mfcc_mean, ref_mfcc_mean))
            accuracy_score = int(similarity * 100)
            is_correct = accuracy_score > 65
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'accuracy_score': accuracy_score,
                'pitch_feedback': pitch_feedback,
                'user_pitch': float(user_pitch),
                'ref_pitch': float(ref_pitch),
                'user_has_pitch': bool(user_has_pitch),
                'ref_has_pitch': bool(ref_has_pitch)
            })
            
        except Exception as e:
            logger.error(f"Error in mention comparison: {str(e)}")
            import traceback
            logger.error(traceback.format_exc())
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= CROSSWORD PUZZLE ROUTES =============

    @app.route('/api/crossword/generate', methods=['POST'])
    @login_required
    def crossword_generate():
        try:
            from game_crossword import get_crossword_generator, get_puzzle_store

            data = request.json or {}
            difficulty = data.get('difficulty', 'easy')
            if difficulty not in ('easy', 'medium', 'hard'):
                difficulty = 'easy'

            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data available'}), 404

            generator = get_crossword_generator(source)
            puzzle = generator.generate(difficulty=difficulty)
            if not puzzle:
                return jsonify({'success': False, 'error': 'Could not generate puzzle. Try again.'}), 500

            store = get_puzzle_store()
            puzzle_id = store.save(puzzle)

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Crossword generated: {difficulty}, {puzzle['word_count']} words"
            )

            return jsonify({
                'success': True,
                'puzzle_id': puzzle_id,
                'size': puzzle['size'],
                'grid': puzzle['grid'],
                'words': puzzle['words'],
                'word_count': puzzle['word_count'],
                'difficulty': puzzle['difficulty'],
            })
        except Exception as e:
            logger.error(f"Crossword generate error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/crossword/check', methods=['POST'])
    @login_required
    def crossword_check():
        try:
            from game_crossword import get_puzzle_store

            data = request.json or {}
            puzzle_id = data.get('puzzle_id')
            filled_grid = data.get('filled_grid', [])

            if not puzzle_id:
                return jsonify({'success': False, 'error': 'Missing puzzle_id'}), 400

            store = get_puzzle_store()
            result = store.check_answers(puzzle_id, filled_grid)
            if not result.get('success'):
                return jsonify(result), 404

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Crossword check: {result['correct']}/{result['total']} letters, score {result['score']}"
            )

            return jsonify(result)
        except Exception as e:
            logger.error(f"Crossword check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/crossword/hint', methods=['POST'])
    @login_required
    def crossword_hint():
        try:
            from game_crossword import get_puzzle_store

            data = request.json or {}
            puzzle_id = data.get('puzzle_id')
            row = data.get('row')
            col = data.get('col')
            hint_type = data.get('type', 'letter')

            if not puzzle_id or row is None or col is None:
                return jsonify({'success': False, 'error': 'Missing puzzle_id, row, or col'}), 400

            store = get_puzzle_store()
            result = store.get_hint(puzzle_id, int(row), int(col))
            if not result.get('success'):
                return jsonify(result), 404

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Crossword hint: {hint_type} at ({row},{col})"
            )

            return jsonify(result)
        except Exception as e:
            logger.error(f"Crossword hint error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= PICTURE GAME ROUTES =============

    @app.route('/api/picture-game/categories')
    @login_required
    def picture_game_categories():
        try:
            from game_picture import get_picture_game
            game = get_picture_game()
            return jsonify({'success': True, 'categories': game.get_categories()})
        except Exception as e:
            logger.error(f"Picture game categories error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/picture-game/nouns')
    @login_required
    def picture_game_nouns():
        try:
            from game_picture import get_picture_game
            game = get_picture_game()
            return jsonify({'success': True, 'nouns': game.get_all_nouns()})
        except Exception as e:
            logger.error(f"Picture game nouns error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/picture-game/question', methods=['GET', 'POST'])
    @login_required
    def picture_game_question():
        try:
            from game_picture import get_picture_game
            game = get_picture_game()

            if request.method == 'POST':
                data = request.json or {}
                categories = data.get('categories') or 'all'
                include = data.get('include')
                mode = data.get('mode', 'p2w')
                exclude = data.get('exclude')
            else:
                mode = request.args.get('mode', 'p2w')
                cats = request.args.get('categories', 'all')
                categories = cats.split(',') if cats and cats != 'all' else 'all'
                exclude = request.args.get('exclude')
                include = None
                if exclude:
                    exclude = exclude.split(',')

            if mode not in ('p2w', 'w2p'):
                mode = 'p2w'

            result = game.get_question(categories=categories, mode=mode,
                                       include=include, exclude=exclude)

            if not result.get('success'):
                return jsonify(result), 404

            log_activity(current_user.id, current_user.username, request.remote_addr,
                        f"Picture game: {result['dangme']} -> {result['english']} ({result['category']})")

            return jsonify({'success': True, 'question': result})
        except Exception as e:
            logger.error(f"Picture game error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/picture-game/check', methods=['POST'])
    @login_required
    def picture_game_check():
        try:
            data = request.json
            selected_answer = data.get('answer', '').strip()
            question_key = data.get('question_key', '').strip()

            from game_picture import get_picture_game
            game = get_picture_game()
            entry = game.entry_by_key.get(question_key)
            if not entry:
                return jsonify({'success': False, 'error': 'Invalid question'}), 400
            correct_answer = entry['dangme']
            
            is_correct = selected_answer.lower() == correct_answer.lower()
            
            log_activity(current_user.id, current_user.username, request.remote_addr,
                        f"Picture game answer: {selected_answer} -> {'Correct' if is_correct else 'Incorrect'}")
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer
            })
        except Exception as e:
            logger.error(f"Picture game check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/picture-game/stats')
    @login_required
    def picture_game_stats():
        try:
            from game_picture import get_picture_game
            game = get_picture_game()

            return jsonify({
                'success': True,
                'total_concrete_nouns': len(game.all_entries),
                'cached_images': len(game.all_entries),
                'categories': len(game.categories),
                'cache_dir': str(game.base_dir)
            })
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/picture-game/hint', methods=['POST'])
    @login_required
    def picture_game_hint():
        try:
            data = request.json or {}
            dangme = data.get('dangme', '').strip()
            english = data.get('english', '').strip()

            if not dangme and not english:
                return jsonify({'success': False, 'error': 'No word provided'}), 400

            from game_picture import get_picture_game
            game = get_picture_game()

            for entry in game.all_entries:
                if (dangme and entry['dangme'].lower() == dangme.lower()) or \
                   (english and entry['english'].lower() == english.lower()):
                    return jsonify({
                        'success': True,
                        'dangme': entry['dangme'],
                        'english': entry['english'],
                        'category': entry['category_label'],
                    })

            return jsonify({'success': False, 'error': 'Word not found'}), 404
        except Exception as e:
            logger.error(f"Picture game hint error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/picture-game')
    @login_required
    def picture_game_page():
        return render_template('picture_game.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)

    # ============= STUDY MODULE ROUTES =============

    @app.route('/study')
    @login_required
    def study_page():
        return render_template('study.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)

    @app.route('/api/study/number-translate', methods=['GET'])
    @login_required
    def study_number_translate():
        try:
            raw = request.args.get('number', '').strip().replace(',', '')
            if not raw:
                return jsonify({'success': False, 'error': 'No number provided'}), 400
            if '.' in raw:
                parts = raw.split('.')
                if len(parts) != 2 or not parts[1].isdigit() or not (parts[0].lstrip('-').isdigit() or parts[0] == ''):
                    return jsonify({'success': False, 'error': 'Invalid number'}), 400
                negative = parts[0].startswith('-')
                whole = parts[0].lstrip('-') or '0'
                int_whole = int(whole)
                whole_dangme = number_to_dangme_words(int_whole) if int_whole != 0 else ''
                digits_dangme = [('ékō' if ch == '0' else (number_to_dangme_words(int(ch)) or 'ékō')) for ch in parts[1]]
                dangme = ' '.join(x for x in [('hĩɔ̃' if negative else ''), whole_dangme, ('kɛ' if whole_dangme else ''), 'ngmlóbí'] + digits_dangme if x)
                if negative and whole_dangme == '':
                    dangme = 'hĩɔ̃ ngmlóbí ' + ' '.join(digits_dangme)
                eng_whole = number_to_english_words(int_whole) or 'zero'
                eng_digits = ' '.join(number_to_english_words(int(ch)) for ch in parts[1])
                english = f"{'negative ' if negative else ''}{eng_whole} point {eng_digits}"
                return jsonify({'success': True, 'number': raw, 'dangme': dangme, 'english': english})
            negative = raw.startswith('-')
            number = int(raw)
            dangme = number_to_dangme_words(abs(number))
            english = number_to_english_words(abs(number))
            if dangme is None:
                return jsonify({'success': False, 'error': 'Number out of range'}), 400
            if negative:
                dangme = 'hĩɔ̃ ' + dangme
                english = 'negative ' + english
            return jsonify({'success': True, 'number': number,
                            'dangme': dangme, 'english': english})
        except ValueError:
            return jsonify({'success': False, 'error': 'Invalid number'}), 400
        except Exception as e:
            logger.error(f"Study number translate error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/study/number-translate-range', methods=['GET'])
    @login_required
    def study_number_translate_range():
        try:
            start = int(request.args.get('start', '0'))
            end = int(request.args.get('end', '0'))
            if start < 0 or end < start:
                return jsonify({'success': False, 'error': 'Invalid range'}), 400
            if end - start > 1000:
                return jsonify({'success': False, 'error': 'Range too large'}), 400
            results = [{'number': n, 'dangme': number_to_dangme_words(n)}
                       for n in range(start, end + 1)]
            return jsonify({'success': True, 'results': results})
        except ValueError:
            return jsonify({'success': False, 'error': 'Invalid range'}), 400
        except Exception as e:
            logger.error(f"Study number translate range error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/study/phonetics')
    @login_required
    def study_phonetics():
        try:
            import os
            vowel_letters = ('A', 'E', 'I', 'O', 'U', '\u0254', '\u025b', '\u0186', '\u0190')
            onset_prefixes = ['NGML', 'NGL', 'NGM', 'NYL', 'KPL', 'TSL', 'GBL',
                              'GB', 'KP', 'NY', 'NG', 'TS', 'NGW']
            excluded = {'PAUSE', 'Welcomewert8', 'Recording 964', '20-90'}

            stems = []
            for f in os.listdir(audio_dir):
                if not f.endswith('.wav'):
                    continue
                stem = os.path.splitext(f)[0].strip()
                if not stem or stem.isdigit() or stem in excluded:
                    continue
                stems.append(stem)

            import unicodedata

            def sound_key(s):
                """Plain and low-tone (grave) spellings carry the same sound,
                so both map to one key."""
                nfd = unicodedata.normalize('NFD', s)
                stripped = ''.join(c for c in nfd if c != '\u0300')
                return unicodedata.normalize('NFC', stripped)

            groups = {}
            for stem in sorted(set(stems)):
                upper = stem.upper()
                base = unicodedata.normalize('NFD', upper)[0]
                if base in vowel_letters:
                    onset = 'Vowels'
                elif len(upper) >= 2:
                    matched = next((p for p in onset_prefixes if upper.startswith(p)), None)
                    onset = matched if matched else upper[0]
                else:
                    onset = upper[0]
                groups.setdefault(onset, {}).setdefault(sound_key(stem), []).append(stem)

            ordered = ['Vowels', 'B', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'S', 'T', 'V', 'W', 'Y', 'Z', 'GB', 'GBL', 'KP', 'KPL', 'NG', 'NGL', 'NGM', 'NGML', 'NY', 'NYL', 'TS', 'TSL']
            result = []
            for key in ordered:
                sounds = groups.get(key)
                if not sounds:
                    continue
                items = []
                for variants in sounds.values():
                    plain = next((v for v in variants if v == sound_key(v)), None)
                    play = plain if plain else variants[0]
                    items.append({
                        'label': ' / '.join(variants) if len(variants) > 1 else variants[0],
                        'play': play
                    })
                result.append({'onset': key, 'items': items})
            return jsonify({'success': True, 'groups': result, 'count': len(stems)})
        except Exception as e:
            logger.error(f"Study phonetics error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= TIME & SEASONS GAME ROUTES =============

    @app.route('/time-seasons')
    @login_required
    def time_seasons_page():
        return render_template('time_seasons.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)

    @app.route('/api/time-game/question', methods=['GET'])
    @login_required
    def time_game_question():
        try:
            from game_time_seasons import get_time_seasons_game
            
            category = request.args.get('category', 'mixed')
            difficulty = request.args.get('difficulty', 'medium')
            direction = request.args.get('direction', 'english_to_dangme')
            
            game = get_time_seasons_game()
            
            if direction == 'dangme_to_english':
                question = game.get_reverse_question(category, difficulty)
            else:
                question = game.get_question(category, difficulty)
            
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Time game question: {question['category']} - {question['question'][:30]}"
            )
            
            return jsonify(question)
            
        except Exception as e:
            logger.error(f"Time game question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500
    
    @app.route('/api/time-game/check', methods=['POST'])
    @login_required
    def time_game_check():
        try:
            data = request.json
            selected_answer = data.get('answer', '').strip()
            correct_answer = data.get('correct_answer', '').strip()
            
            is_correct = selected_answer.lower() == correct_answer.lower()
            
            from models import TimeGameProgress
            
            progress = TimeGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            if not progress:
                progress = TimeGameProgress(user_id=current_user.id)
                db.session.add(progress)
            
            progress.total_questions = (progress.total_questions or 0) + 1
            
            if is_correct:
                progress.correct_answers = (progress.correct_answers or 0) + 1
                progress.streak = (progress.streak or 0) + 1
                progress.score = (progress.score or 0) + 10 + (progress.streak // 5) * 5
                progress.high_score = max(progress.high_score or 0, progress.score or 0)
            else:
                progress.streak = 0
            
            progress.played_at = datetime.now()
            db.session.commit()
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Time game check: {selected_answer} -> {'Correct' if is_correct else 'Incorrect'}"
            )
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer,
                'score': progress.score,
                'streak': progress.streak,
                'total_questions': progress.total_questions,
                'correct_answers': progress.correct_answers
            })
            
        except Exception as e:
            logger.error(f"Time game check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500
    
    @app.route('/api/time-game/stats')
    @login_required
    def time_game_stats():
        try:
            from game_time_seasons import get_time_seasons_game
            from models import TimeGameProgress
            
            game = get_time_seasons_game()
            vocab_stats = game.get_stats()
            
            progress = TimeGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            return jsonify({
                'success': True,
                'vocabulary': vocab_stats,
                'progress': {
                    'score': progress.score if progress else 0,
                    'high_score': progress.high_score if progress else 0,
                    'streak': progress.streak if progress else 0,
                    'total_questions': progress.total_questions if progress else 0,
                    'correct_answers': progress.correct_answers if progress else 0,
                    'accuracy': round((progress.correct_answers / progress.total_questions * 100) if progress and progress.total_questions > 0 else 0, 1)
                }
            })
            
        except Exception as e:
            logger.error(f"Time game stats error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= VOCABULARY GAME ROUTES =============

    @app.route('/api/vocab-game/question', methods=['GET'])
    @login_required
    def vocab_game_question():
        try:
            from game_vocab import get_vocab_game
            difficulty = request.args.get('difficulty', 'medium')
            source = game_word_source(translator)
            game = get_vocab_game(source)
            question = game.get_question(difficulty, exclude=set(_recent('vocab')))
            if question.get('dangme'):
                _remember('vocab', question['dangme'])
            return jsonify(question)
        except Exception as e:
            logger.error(f"Vocab game question error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/vocab-game/check', methods=['POST'])
    @login_required
    def vocab_game_check():
        try:
            data = request.json or {}
            answer = data.get('answer', '').strip()
            correct_answer = data.get('correct_answer', '').strip()
            dangme = data.get('dangme', '').strip()
            difficulty = data.get('difficulty', 'medium')
            
            is_correct = answer.lower() == correct_answer.lower()
            
            # Simple scoring rules: easy=10, medium=20, hard=30
            score_map = {'easy': 10, 'medium': 20, 'hard': 30}
            points = score_map.get(difficulty, 20) if is_correct else 0
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Vocab game check: {dangme} -> {'Correct' if is_correct else 'Incorrect'}"
            )
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer,
                'score': points
            })
        except Exception as e:
            logger.error(f"Vocab game check error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/vocab-game/difficulty', methods=['GET', 'POST'])
    @login_required
    def vocab_game_difficulty():
        return jsonify({'success': True, 'msg': 'Difficulty set successfully'})

    @app.route('/vocab-game')
    @login_required
    def vocab_game_page():
        return render_template('vocab_game.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)


    # ============= NUMBERING GAME ROUTES =============

    @app.route('/api/number-game/question', methods=['GET'])
    @login_required
    def number_game_question():
        try:
            from game_number import get_number_game
            mode = request.args.get('mode', 'visual_english_to_dangme')
            # Backwards-compatible aliases for the old A/B/C mode codes
            legacy_mode_map = {
                'A': 'visual_english_to_dangme',
                'B': 'visual_dangme_to_english',
                'C': 'dangme_to_english_visual',
                'audio': 'dangme_to_english_visual',
            }
            backend_mode = legacy_mode_map.get(mode, mode)
            level = int(request.args.get('level', 1))
            format_type = request.args.get('format', 'words')

            game = get_number_game()
            question = game.get_question(backend_mode, level, format_type)
            return jsonify(question)
        except Exception as e:
            logger.error(f"Number game question error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/number-game/modes', methods=['GET'])
    @login_required
    def number_game_modes():
        try:
            from game_number import get_number_game
            game = get_number_game()
            return jsonify({'success': True, 'modes': game.get_modes()})
        except Exception as e:
            logger.error(f"Number game modes error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/number-game/check', methods=['POST'])
    @login_required
    def number_game_check():
        try:
            data = request.json or {}
            answer = str(data.get('answer', '')).strip()
            correct_answer = str(data.get('correct_answer', '')).strip()
            level = int(data.get('level', 1))
            multiplier = float(data.get('multiplier', 1.0))
            mode = data.get('mode', 'visual_english_to_dangme')

            is_correct = answer.lower() == correct_answer.lower()
            points = int(10 * multiplier) if is_correct else 0

            from models import NumberGameProgress
            progress = NumberGameProgress.query.filter_by(user_id=current_user.id).first()
            if not progress:
                progress = NumberGameProgress(user_id=current_user.id)
                db.session.add(progress)

            progress.total_questions = (progress.total_questions or 0) + 1
            if is_correct:
                progress.correct_answers = (progress.correct_answers or 0) + 1
                progress.streak = (progress.streak or 0) + 1
                progress.score = (progress.score or 0) + points
                progress.high_score = max(progress.high_score or 0, progress.score or 0)
            else:
                progress.streak = 0

            progress.current_level = level
            progress.played_at = datetime.now()
            db.session.commit()

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Number game [{mode}] check: Level {level} -> {'Correct' if is_correct else 'Incorrect'}"
            )

            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer,
                'score': points,
                'total_score': progress.score,
                'high_score': progress.high_score,
                'streak': progress.streak
            })
        except Exception as e:
            logger.error(f"Number game check error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/number-game/level', methods=['GET', 'POST'])
    @login_required
    def number_game_level():
        try:
            from models import NumberGameProgress
            progress = NumberGameProgress.query.filter_by(user_id=current_user.id).first()
            return jsonify({
                'success': True,
                'current_level': progress.current_level if progress else 1,
                'high_score': progress.high_score if progress else 0
            })
        except Exception as e:
            logger.error(f"Number game level error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ---- Matching Race sub-mode ----

    @app.route('/api/number-game/matching-race', methods=['GET'])
    @login_required
    def number_game_matching_race():
        try:
            from game_number import get_number_game
            level = int(request.args.get('level', 1))
            pairs = int(request.args.get('pairs', 6))
            game = get_number_game()
            board = game.get_matching_race(level, pairs)
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Matching Race started: Level {level}, {pairs} pairs"
            )
            return jsonify(board)
        except Exception as e:
            logger.error(f"Matching race error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/number-game/matching-race/complete', methods=['POST'])
    @login_required
    def number_game_matching_race_complete():
        try:
            data = request.json or {}
            level = int(data.get('level', 1))
            matched = int(data.get('matched', 0))
            total_pairs = int(data.get('total_pairs', 0))
            time_taken = float(data.get('time_taken_seconds', 0))
            multiplier = float(data.get('multiplier', 1.0))

            # Score: points per correct match, bonus for finishing under time
            base_points = matched * 15
            speed_bonus = 20 if (total_pairs and matched == total_pairs and time_taken > 0) else 0
            points = int((base_points + speed_bonus) * multiplier)

            from models import NumberGameProgress
            progress = NumberGameProgress.query.filter_by(user_id=current_user.id).first()
            if not progress:
                progress = NumberGameProgress(user_id=current_user.id)
                db.session.add(progress)

            progress.total_questions = (progress.total_questions or 0) + total_pairs
            progress.correct_answers = (progress.correct_answers or 0) + matched
            progress.score = (progress.score or 0) + points
            progress.high_score = max(progress.high_score or 0, progress.score or 0)
            progress.current_level = level
            progress.played_at = datetime.now()
            db.session.commit()

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Matching Race complete: {matched}/{total_pairs} in {time_taken:.1f}s (+{points} pts)"
            )

            return jsonify({
                'success': True,
                'points_earned': points,
                'total_score': progress.score,
                'high_score': progress.high_score
            })
        except Exception as e:
            logger.error(f"Matching race complete error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/number-game')
    @login_required
    def number_game_page():
        return render_template('number_game.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)


    # ============= MATHEMATICS GAME ROUTES =============

    @app.route('/api/math-game/question', methods=['GET'])
    @login_required
    def math_game_question():
        try:
            level = int(request.args.get('level', 1))
            display = request.args.get('display', 'english')
            
            game = get_math_game()
            question = game.get_question(level, display)
            recent = set(_recent('math'))
            for _ in range(12):  # small levels have few sums; avoid repeats
                key = str(question.get('question') or question.get('expression') or '')
                if key not in recent:
                    break
                question = game.get_question(level, display)
            _remember('math', str(question.get('question') or question.get('expression') or ''))

            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500

            # Server-side answer for /check; the browser may display the
            # answer, but it cannot choose what counts as correct.
            session['math_answer'] = str(question.get('correct_answer', ''))
            session['math_level'] = level
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Math game question: Level {level}, {question['operation']}"
            )
            
            return jsonify(question)
            
        except Exception as e:
            logger.error(f"Math game question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/math-game/check', methods=['POST'])
    @login_required
    def math_game_check():
        try:
            data = request.json
            selected = str(data.get('selected', '')).strip()
            correct = session.get('math_answer', '')
            try:
                level = int(session.get('math_level', data.get('level', 1)) or 1)
            except (TypeError, ValueError):
                level = 1
            level = max(1, min(level, 8))
            
            if not correct:
                return jsonify({'success': False, 'error': 'Get a question first'}), 400
            
            is_correct = selected.lower() == str(correct).lower()
            session.pop('math_answer', None)
            
            from models import MathGameProgress
            progress = MathGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            if not progress:
                progress = MathGameProgress(user_id=current_user.id)
                db.session.add(progress)
            
            progress.total_questions = (progress.total_questions or 0) + 1
            
            if is_correct:
                progress.correct_answers = (progress.correct_answers or 0) + 1
                progress.streak = (progress.streak or 0) + 1
                multiplier = {1: 1, 2: 1.5, 3: 2, 4: 2.5, 5: 3, 6: 4, 7: 5, 8: 6}.get(level, 1)
                points = int(10 * multiplier)
                progress.score = (progress.score or 0) + points
                progress.high_score = max(progress.high_score or 0, progress.score or 0)
            else:
                progress.streak = 0
            
            progress.played_at = datetime.now()
            db.session.commit()
            
            # Check level progression
            if progress.total_questions >= 10:
                accuracy = progress.correct_answers / progress.total_questions
                current_level = progress.current_level or 1
                if accuracy >= 0.7 and current_level < 8:
                    progress.current_level = current_level + 1
                    db.session.commit()
                    level_up = True
                else:
                    level_up = False
            else:
                level_up = False
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct,
                'score': progress.score,
                'streak': progress.streak,
                'total_questions': progress.total_questions,
                'correct_answers': progress.correct_answers,
                'current_level': progress.current_level or 1,
                'level_up': level_up
            })
            
        except Exception as e:
            logger.error(f"Math game check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/math-game/levels')
    @login_required
    def math_game_levels():
        try:
            game = get_math_game()
            levels = game.get_level_info()
            
            from models import MathGameProgress
            progress = MathGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            return jsonify({
                'success': True,
                'levels': levels,
                'current_level': progress.current_level if progress else 1
            })
            
        except Exception as e:
            logger.error(f"Math game levels error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/math-game')
    @login_required
    def math_game_page():
        return render_template('math_game.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)

    # ============= BOGGLE GAME ROUTES =============

    @app.route('/api/boggle/generate', methods=['POST'])
    @login_required
    def boggle_generate():
        try:
            from game_boggle import get_boggle_game
            
            data = request.json or {}
            size = data.get('size', 4)
            if size not in (4, 5):
                size = 4
                
            game = get_boggle_game(game_word_source(translator))
            board_data = game.generate_board(size)
            
            if not board_data:
                return jsonify({'success': False, 'error': 'Failed to generate boggle board'}), 500

            # Keep the authoritative board on the server.  The browser only
            # needs the letters; accepting a client-side word list would let
            # any dictionary word score.
            session['boggle_grid'] = board_data['grid']
            session['boggle_size'] = board_data['size']
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Boggle generated: {size}x{size} board with {board_data['possible_count']} possible words"
            )
            
            return jsonify({
                'success': True,
                'board': board_data['grid'],
                'size': board_data['size'],
                'possible_count': board_data['possible_count']
            })
        except Exception as e:
            logger.error(f"Boggle generate error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/boggle/check', methods=['POST'])
    @login_required
    def boggle_check():
        try:
            from game_boggle import get_boggle_game
            
            data = request.json or {}
            word = data.get('word', '').strip()
            grid = session.get('boggle_grid')
            
            if not word:
                return jsonify({'success': False, 'error': 'No word provided'}), 400
            if not grid:
                return jsonify({'success': False, 'is_valid': False, 'score': 0, 'reason': 'Generate a board first.'}), 400
            if len(word) > 60:
                return jsonify({'success': True, 'is_valid': False, 'score': 0, 'reason': 'Word is too long.'})
            
            game = get_boggle_game(game_word_source(translator))
            known_word = bool(game.check_word(word))
            on_board = _boggle_word_on_board(word, grid)
            result = {
                'success': True,
                'is_valid': known_word and on_board,
                'score': int(game.get_word_score(word)) if (known_word and on_board) else 0,
            }
            if not known_word:
                result['reason'] = 'Not a Dangme word.'
            elif not on_board:
                result['reason'] = 'Trace the word through adjacent tiles.'

            if result['is_valid']:
                log_activity(
                    current_user.id, current_user.username, request.remote_addr,
                    f"Boggle word accepted: {word} (+{result['score']} points)"
                )
            else:
                log_activity(
                    current_user.id, current_user.username, request.remote_addr,
                    f"Boggle word rejected: {word}"
                )
            
            return jsonify(result)
        except Exception as e:
            logger.error(f"Boggle check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

# ============= MEMORY MATCH GAME ROUTES =============

    @app.route('/api/memory/board', methods=['GET'])
    @login_required
    def memory_board():
        try:
            from game_memory import get_memory_match_game
            pairs = int(request.args.get('pairs', 6))
            game = get_memory_match_game(game_word_source(translator))
            if not game:
                return jsonify({'success': False, 'error': 'Memory game not available'}), 500
            board = game.get_board(pairs)
            return jsonify(board)
        except Exception as e:
            logger.error(f"Memory board error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/word-match/board', methods=['GET'])
    @login_required
    def word_match_board():
        try:
            import random
            mode = request.args.get('mode', 'concrete')
            category = request.args.get('category', 'all')
            pairs_count = max(4, min(10, int(request.args.get('pairs', 6))))
            pairs = []

            if mode == 'concrete':
                from game_picture import get_picture_game
                pg = get_picture_game()
                pool = pg._build_pool(category if category else 'all')
                pool = [e for e in pool if e.get('english') and e.get('dangme')]
                random.shuffle(pool)
                seen = set()
                for e in pool:
                    key = (e.get('dangme', '').strip().lower(), e.get('english', '').strip().lower())
                    if not key[0] or not key[1] or key in seen:
                        continue
                    seen.add(key)
                    pairs.append({
                        'dangme': e.get('dangme', '').strip(),
                        'english': e.get('english', '').strip(),
                        'category': e.get('category_label', ''),
                    })
                    if len(pairs) >= pairs_count:
                        break
                categories = pg.get_categories()
            else:
                vocab = game_word_source(translator)
                items = list(vocab.items())
                random.shuffle(items)
                seen = set()
                for w, eng in items:
                    d = unicodedata.normalize('NFC', str(w).strip())
                    e = eng[0] if isinstance(eng, list) else eng
                    e = str(e or '').strip()
                    key = (d.lower(), e.lower())
                    if not d or not e or key in seen or len(d.split()) > 3:
                        continue
                    seen.add(key)
                    pairs.append({'dangme': d, 'english': e, 'category': 'Words'})
                    if len(pairs) >= pairs_count:
                        break
                categories = []

            return jsonify({
                'success': True,
                'mode': mode,
                'category': category,
                'pairs': pairs,
                'categories': categories,
            })
        except Exception as e:
            logger.error(f"Word match board error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/memory-game')
    @login_required
    def memory_game_page():
        return redirect(url_for('app_route', play='memory-match'))

# ============= TYPING GAME ROUTES =============

    @app.route('/api/typing/question', methods=['GET'])
    @login_required
    def typing_question():
        try:
            from game_typing import get_typing_game
            difficulty = request.args.get('difficulty', 'medium')
            game = get_typing_game(game_word_source(translator))
            if not game:
                return jsonify({'success': False, 'error': 'Typing game not available'}), 500
            return jsonify(game.get_question(difficulty))
        except Exception as e:
            logger.error(f"Typing question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/typing-game')
    @login_required
    def typing_game_page():
        return redirect(url_for('app_route', play='typing'))

# ============= WORD SCRAMBLE GAME ROUTES =============

    @app.route('/api/scramble/question', methods=['GET'])
    @login_required
    def scramble_question():
        try:
            from game_scramble import get_word_scramble_game
            difficulty = request.args.get('difficulty', 'medium')
            level = request.args.get('level', 1, type=int)
            game = get_word_scramble_game(game_word_source(translator))
            if not game:
                return jsonify({'success': False, 'error': 'Scramble game not available'}), 500
            return jsonify(game.get_question(difficulty=difficulty, level=level))
        except Exception as e:
            logger.error(f"Scramble question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/scramble/check', methods=['POST'])
    @login_required
    def scramble_check():
        try:
            from game_scramble import get_word_scramble_game
            data = request.json or {}
            answer = data.get('answer', '')
            correct_answer = data.get('correct_answer', '')
            game = get_word_scramble_game(game_word_source(translator))
            is_correct = game.check_answer(answer, correct_answer)
            return jsonify({'is_correct': is_correct})
        except Exception as e:
            logger.error(f"Scramble check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/scramble-game')
    @login_required
    def scramble_game_page():
        return redirect(url_for('app_route', play='word-scramble'))

# ============= HANGMAN GAME ROUTES =============

    @app.route('/api/hangman/question', methods=['GET'])
    @login_required
    def hangman_question():
        try:
            from game_hangman import get_hangman_game
            difficulty = request.args.get('difficulty', 'medium')
            game = get_hangman_game(game_word_source(translator))
            if not game:
                return jsonify({'success': False, 'error': 'Hangman game not available'}), 500
            return jsonify(game.get_question(difficulty))
        except Exception as e:
            logger.error(f"Hangman question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/hangman/guess', methods=['POST'])
    @login_required
    def hangman_guess():
        try:
            from game_hangman import get_hangman_game
            data = request.json or {}
            word = data.get('word', '')
            guess = data.get('guess', '')
            current_display = data.get('current_display', '')
            game = get_hangman_game(game_word_source(translator))
            display, is_correct = game.check_guess(word, guess, current_display)
            return jsonify({'is_correct_guess': is_correct, 'display': display})
        except Exception as e:
            logger.error(f"Hangman guess error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/spelling/question', methods=['GET'])
    @login_required
    def spelling_question_route():
        try:
            from game_spelling import get_spelling_bee_game
            difficulty = request.args.get('difficulty', 'medium')
            level = request.args.get('level', 1, type=int)
            game = get_spelling_bee_game(game_word_source(translator))
            q = game.get_question(difficulty=difficulty, level=level)
            if not q.get('success'):
                return jsonify({'success': False, 'error': q.get('error', 'No question')}), 404
            return jsonify(q)
        except Exception as e:
            logger.error(f"Spelling question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/spelling/check', methods=['POST'])
    @login_required
    def spelling_check_route():
        try:
            from game_spelling import get_spelling_bee_game
            data = request.json or {}
            answer = (data.get('answer') or '').strip()
            correct = (data.get('correct_answer') or data.get('word') or '').strip()
            game = get_spelling_bee_game(game_word_source(translator))
            ok = game.check_answer(answer, correct) if game else False
            return jsonify({'is_correct': ok, 'correct_answer': correct})
        except Exception as e:
            logger.error(f"Spelling check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500


    @app.route('/hangman-game')
    @login_required
    def hangman_game_page():
        return redirect(url_for('app_route', play='hangman'))

# ============= WORD LADDER GAME ROUTES =============

    @app.route('/api/wordladder/question', methods=['GET'])
    @login_required
    def wordladder_question():
        try:
            from game_wordladder import get_word_ladder_game
            game = get_word_ladder_game(game_word_source(translator))
            if not game:
                return jsonify({'success': False, 'error': 'Word ladder game not available'}), 500
            return jsonify(game.get_question())
        except Exception as e:
            logger.error(f"Word ladder question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/wordladder/check', methods=['POST'])
    @login_required
    def wordladder_check():
        try:
            from game_wordladder import get_word_ladder_game
            data = request.json or {}
            current = data.get('current', '')
            next_word = data.get('next_word', '')
            game = get_word_ladder_game(game_word_source(translator))
            result = game.check_step(current, next_word)
            if isinstance(result, dict):
                return jsonify(result)
            return jsonify({'valid_step': bool(result)})
        except Exception as e:
            logger.error(f"Word ladder check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/wordladder-game')
    @login_required
    def wordladder_game_page():
        return redirect(url_for('app_route', play='word-ladder'))

# ============= FLASHCARD GAME ROUTES =============

    @app.route('/api/flashcard/question', methods=['GET'])
    @login_required
    def flashcard_question():
        try:
            from game_flashcard import get_flashcard_game
            game = get_flashcard_game(game_word_source(translator))
            if not game:
                return jsonify({'success': False, 'error': 'Flashcard game not available'}), 500
            return jsonify(game.get_question())
        except Exception as e:
            logger.error(f"Flashcard question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/flashcard/review', methods=['POST'])
    @login_required
    def flashcard_review():
        try:
            from game_flashcard import get_flashcard_game
            data = request.json or {}
            word = data.get('word', '')
            quality = int(data.get('quality', 3))
            game = get_flashcard_game(game_word_source(translator))
            result = game.submit_review(word, quality)
            return jsonify(result)
        except Exception as e:
            logger.error(f"Flashcard review error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/flashcard')
    @login_required
    def flashcard_page():
        return redirect(url_for('app_route', play='flashcard'))

# ============= WORD FAMILIES GAME ROUTES =============

    @app.route('/api/wordfamilies/themes', methods=['GET'])
    @login_required
    def wordfamilies_themes():
        try:
            from game_wordfamilies import get_word_families_game
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            game = get_word_families_game(source)
            return jsonify({'success': True, 'themes': game.get_themes()})
        except Exception as e:
            logger.error(f"Word families themes error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/wordfamilies/question', methods=['GET'])
    @login_required
    def wordfamilies_question():
        try:
            from game_wordfamilies import get_word_families_game
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            theme = request.args.get('theme', 'food')
            difficulty = request.args.get('difficulty', 'medium')
            game = get_word_families_game(source)
            question = game.get_question(theme=theme, difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Word families question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/wordfamilies-game')
    @login_required
    def wordfamilies_page():
        return redirect(url_for('app_route', play='word-families'))

# ============= COMPOUND WORD BUILDER GAME ROUTES =============

    @app.route('/api/compound/question', methods=['GET'])
    @login_required
    def compound_question():
        try:
            from game_compound import get_compound_builder_game
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            difficulty = request.args.get('difficulty', 'medium')
            game = get_compound_builder_game(source)
            question = game.get_question(difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Compound question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/compound-game')
    @login_required
    def compound_page():
        return redirect(url_for('app_route', play='compound-word'))

# ============= VERB CONJUGATION GAME ROUTES =============

    @app.route('/api/verb/question', methods=['GET'])
    @login_required
    def verb_question():
        try:
            from game_verb import get_verb_conjugation_game
            difficulty = request.args.get('difficulty', 'medium')
            game = get_verb_conjugation_game()
            question = game.get_question(difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Verb question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/verb/check', methods=['POST'])
    @login_required
    def verb_check():
        try:
            from game_verb import get_verb_conjugation_game
            data = request.json or {}
            answer = data.get('answer', '')
            correct_answer = data.get('correct_answer', '')
            game = get_verb_conjugation_game()
            is_correct = game.check_answer(answer, correct_answer)
            return jsonify({'is_correct': is_correct})
        except Exception as e:
            logger.error(f"Verb check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/verb-game')
    @login_required
    def verb_page():
        return redirect(url_for('app_route', play='verb-conjugation'))

# ============= NOUN CLASS GAME ROUTES =============

    @app.route('/api/nounclass/question', methods=['GET'])
    @login_required
    def nounclass_question():
        try:
            from game_nounclass import get_noun_class_game
            difficulty = request.args.get('difficulty', 'medium')
            game = get_noun_class_game()
            question = game.get_question(difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Noun class question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/nounclass-game')
    @login_required
    def nounclass_page():
        return redirect(url_for('app_route', play='noun-class'))

# ============= PREPOSITION GAME ROUTES =============

    @app.route('/api/preposition/question', methods=['GET'])
    @login_required
    def preposition_question():
        try:
            from game_preposition import get_preposition_game
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            difficulty = request.args.get('difficulty', 'medium')
            game = get_preposition_game(source)
            question = game.get_question(difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Preposition question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/preposition/check', methods=['POST'])
    @login_required
    def preposition_check():
        try:
            from game_preposition import get_preposition_game
            data = request.json or {}
            answer = data.get('answer', '')
            correct_answer = data.get('correct_answer', '')
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            game = get_preposition_game(source)
            is_correct = game.check_answer(answer, correct_answer)
            return jsonify({'is_correct': is_correct})
        except Exception as e:
            logger.error(f"Preposition check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/preposition-game')
    @login_required
    def preposition_page():
        return redirect(url_for('app_route', play='preposition'))

# ============= SENTENCE BUILDER GAME ROUTES =============

    @app.route('/api/sentence/question', methods=['GET'])
    @login_required
    def sentence_question():
        try:
            from game_sentence import get_sentence_builder_game
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            difficulty = request.args.get('difficulty', 'medium')
            game = get_sentence_builder_game(source)
            question = game.get_question(difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            # Every word the dictionary can vouch for gets a short English
            # gloss. Unknown grammar words are returned blank rather than
            # guessed, so the learner is never taught an invented meaning.
            question['word_glosses'] = _word_glosses(question.get('scrambled_words', []))
            return jsonify(question)
        except Exception as e:
            logger.error(f"Sentence question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/sentence/check', methods=['POST'])
    @login_required
    def sentence_check():
        try:
            from game_sentence import get_sentence_builder_game
            data = request.json or {}
            answer = data.get('answer', '')
            correct_answer = data.get('correct_answer', '')
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            game = get_sentence_builder_game(source)
            is_correct = game.check_answer(answer, correct_answer)
            return jsonify({'is_correct': is_correct})
        except Exception as e:
            logger.error(f"Sentence check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/sentence-game')
    @login_required
    def sentence_page():
        return redirect(url_for('app_route', play='sentence-builder'))

# ============= FILL IN THE BLANK GAME ROUTES =============

    @app.route('/api/fillblank/question', methods=['GET'])
    @login_required
    def fillblank_question():
        try:
            from game_fillblank import get_fill_blank_game
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            difficulty = request.args.get('difficulty', 'medium')
            game = get_fill_blank_game(source)
            question = game.get_question(difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Fill blank question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/fillblank/check', methods=['POST'])
    @login_required
    def fillblank_check():
        try:
            from game_fillblank import get_fill_blank_game
            data = request.json or {}
            answer = data.get('answer', '')
            correct_answer = data.get('correct_answer', '')
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            game = get_fill_blank_game(source)
            is_correct = game.check_answer(answer, correct_answer)
            return jsonify({'is_correct': is_correct})
        except Exception as e:
            logger.error(f"Fill blank check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/fillblank-game')
    @login_required
    def fillblank_page():
        return redirect(url_for('app_route', play='fill-blank'))

# ============= MINIMAL PAIRS GAME ROUTES =============

    @app.route('/api/minimalpairs/question', methods=['GET'])
    @login_required
    def minimalpairs_question():
        try:
            from game_minimalpairs import get_minimal_pairs_game
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            difficulty = request.args.get('difficulty', 'medium')
            level = request.args.get('level', 1, type=int)
            game = get_minimal_pairs_game(source)
            question = game.get_question(difficulty=difficulty, level=level)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Minimal pairs question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/minimalpairs/check', methods=['POST'])
    @login_required
    def minimalpairs_check():
        try:
            from game_minimalpairs import get_minimal_pairs_game
            data = request.json or {}
            answer = data.get('answer', '')
            correct_answer = data.get('correct_answer', '')
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            game = get_minimal_pairs_game(source)
            is_correct = game.check_answer(answer, correct_answer)
            return jsonify({'is_correct': is_correct})
        except Exception as e:
            logger.error(f"Minimal pairs check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/minimal-pairs')
    @login_required
    def minimalpairs_page():
        return redirect(url_for('app_route', play='minimal-pairs'))

# ============= ANTONYM / HOMONYM GAME ROUTES =============

    @app.route('/api/antonym/question', methods=['GET'])
    @login_required
    def antonym_question():
        try:
            from game_antonym import get_antonym_homonym_game
            mode = request.args.get('mode', 'antonym')
            difficulty = request.args.get('difficulty', 'medium')
            game = get_antonym_homonym_game(game_word_source(translator))
            question = game.get_question(mode=mode, difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Antonym question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/antonym-game')
    @login_required
    def antonym_page():
        return redirect(url_for('app_route', play='antonym'))

# ============= MARKETPLACE DIALOGUES GAME ROUTES =============

    @app.route('/api/marketplace/question', methods=['GET'])
    @login_required
    def marketplace_question():
        try:
            from game_marketplace import get_marketplace_game
            difficulty = request.args.get('difficulty', 'medium')
            game = get_marketplace_game()
            question = game.get_question(difficulty=difficulty)
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            return jsonify(question)
        except Exception as e:
            logger.error(f"Marketplace question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/marketplace/check', methods=['POST'])
    @login_required
    def marketplace_check():
        try:
            from game_marketplace import get_marketplace_game
            data = request.json or {}
            answer = data.get('answer', '')
            game = get_marketplace_game()
            result = game.check_answer(answer)
            return jsonify({'is_correct': result.get('is_correct', False), 'feedback': result.get('feedback', '')})
        except Exception as e:
            logger.error(f"Marketplace check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/marketplace-game')
    @login_required
    def marketplace_page():
        return redirect(url_for('app_route', play='marketplace'))

# ============= DAILY CHALLENGE GAME ROUTES =============

    @app.route('/api/dailychallenge', methods=['GET'])
    @login_required
    def dailychallenge():
        try:
            from game_dailychallenge import get_daily_challenge
            source = game_word_source(translator)
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data'}), 404
            mode = request.args.get('mode')
            try:
                index = max(0, int(request.args.get('index', 0)))
            except ValueError:
                index = 0
            game = get_daily_challenge(source)
            challenge = game.get_challenge(mode=mode, index=index)
            if not challenge.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate challenge'}), 500
            return jsonify(challenge)
        except Exception as e:
            logger.error(f"Daily challenge error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/daily-challenge')
    @login_required
    def dailychallenge_page():
        return redirect(url_for('app_route', play='daily-challenge'))

# ============= BOGGLE GAME PAGE ROUTE =============

    @app.route('/boggle-game')
    @login_required
    def boggle_page():
        return redirect(url_for('app_route', play='boggle'))

    @app.route('/crossword-game')
    @login_required
    def crossword_page():
        return redirect(url_for('app_route', play='crossword'))

    @app.route('/pronunciation')
    @login_required
    def pronunciation_page():
        return redirect(url_for('app_route', play='game'))

# ============= CURRENCY GAME ROUTES =============

    # ============================================================
    # CURRENCY CONVERTER API (correct system from M.E. Kropp Dakubu)
    # ============================================================

    @app.route('/api/currency/units', methods=['GET'])
    @login_required
    def currency_api_units():
        from currency_converter import get_units_list, CATEGORIES, CAT_COLORS
        return jsonify({'units': get_units_list(), 'categories': CATEGORIES, 'cat_colors': CAT_COLORS})

    @app.route('/api/currency/convert', methods=['POST'])
    @login_required
    def currency_api_convert():
        from currency_converter import convert, to_cowries, resolve_unit, INFO
        data = request.get_json()
        try:
            amount = float(data.get('amount', 1))
            from_u = data.get('from', 'cowry')
            to_u = data.get('to', 'penny')
            result = convert(amount, from_u, to_u)
            total_cowries = to_cowries(amount, from_u)
            from_resolved, _ = resolve_unit(from_u)
            from_info = INFO.get(from_resolved, {})
            to_resolved, _ = resolve_unit(to_u)
            to_info = INFO.get(to_resolved, {})
            return jsonify({
                'success': True, 'result': result, 'amount': amount,
                'from': from_u, 'to': to_u,
                'total_cowries': total_cowries,
                'from_category': from_info.get('category', ''),
                'to_category': to_info.get('category', '')
            })
        except ValueError as e:
            return jsonify({'error': str(e)}), 400

    @app.route('/api/currency/show', methods=['POST'])
    @login_required
    def currency_api_show():
        from currency_converter import show_all
        data = request.get_json()
        try:
            amount = float(data.get('amount', 1))
            unit = data.get('unit', 'cowry')
            result = show_all(amount, unit)
            return jsonify({'success': True, **result})
        except ValueError as e:
            return jsonify({'error': str(e)}), 400

    @app.route('/api/currency/table', methods=['GET'])
    @login_required
    def currency_api_table():
        from currency_converter import get_table_data, CATEGORIES, CAT_COLORS
        data = get_table_data()
        data['categories'] = CATEGORIES
        data['cat_colors'] = CAT_COLORS
        return jsonify(data)

    # ============================================================
    # OLD CURRENCY GAME ROUTES (kept for backward compat)
    # ============================================================

    @app.route('/api/currency/game/question', methods=['GET'])
    @login_required
    def currency_game_question():
        try:
            level = int(request.args.get('level', 1))
            format_type = request.args.get('format', 'numerals')

            currency_system = get_currency_system()
            question = currency_system.get_question(level, format_type)

            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate currency question'}), 500

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Currency game question: Level {level}, Format {format_type}"
            )

            return jsonify(question)

        except Exception as e:
            logger.error(f"Currency game question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/currency/game/check', methods=['POST'])
    @login_required
    def currency_game_check():
        try:
            data = request.json
            selected_answer = data.get('answer', '').strip()
            correct_answer = data.get('correct_answer', '').strip()
            level = int(data.get('level', 1))
            format_type = data.get('format', 'numerals')

            is_correct = selected_answer.lower() == correct_answer.lower()

            from models import CurrencyGameProgress
            progress = CurrencyGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()

            if not progress:
                progress = CurrencyGameProgress(user_id=current_user.id)
                db.session.add(progress)

            progress.total_questions = (progress.total_questions or 0) + 1

            if is_correct:
                progress.correct_answers = (progress.correct_answers or 0) + 1
                progress.streak = (progress.streak or 0) + 1
                # Currency game scoring: base 10 points, multiplied by level
                points = int(10 * level)
                progress.score = (progress.score or 0) + points
                progress.high_score = max(progress.high_score or 0, progress.score or 0)
            else:
                progress.streak = 0

            progress.played_at = datetime.now()
            db.session.commit()

            # Check level progression (every 10 questions)
            if progress.total_questions >= 10:
                accuracy = progress.correct_answers / progress.total_questions
                current_level = progress.current_level or 1
                if accuracy >= 0.7 and current_level < 6:  # Currency game has 6 levels
                    progress.current_level = current_level + 1
                    db.session.commit()
                    level_up = True
                else:
                    level_up = False
            else:
                level_up = False

            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer,
                'score': progress.score,
                'streak': progress.streak,
                'total_questions': progress.total_questions,
                'correct_answers': progress.correct_answers,
                'current_level': progress.current_level or 1,
                'level_up': level_up
            })

        except Exception as e:
            logger.error(f"Currency game check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/currency/game/levels')
    @login_required
    def currency_game_levels():
        try:
            from models import CurrencyGameProgress
            progress = CurrencyGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()

            return jsonify({
                'success': True,
                'current_level': progress.current_level if progress else 1,
                'max_level': 6  # Currency game has 6 levels based on game_currency.py
            })

        except Exception as e:
            logger.error(f"Currency game levels error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============================================================
    # CURRENCY CONVERSION GAME (simple, no login required)
    # ============================================================
    import random as _random

    @app.route('/api/currency-game/question', methods=['GET'])
    def currency_game_simple_question():
        try:
            from currency_converter import UNITS, convert, INFO, CATEGORIES
            units_data = []
            for entry in UNITS:
                name, cps, dang, note, cat_key = entry
                units_data.append({
                    "name": name, "cowries": cps, "dangme": dang,
                    "note": note, "category": CATEGORIES.get(cat_key, cat_key), "cat_key": cat_key
                })

            from_u = _random.choice(units_data)
            to_u = _random.choice(units_data)
            while to_u['name'] == from_u['name']:
                to_u = _random.choice(units_data)

            amount = _random.choice([1, 2, 3, 5, 10, 20, 50, 100])
            result = convert(amount, from_u['name'], to_u['name'])

            result_rounded = round(result, 4)
            if result_rounded == int(result_rounded):
                result_rounded = int(result_rounded)

            from_d = ' (' + from_u['dangme'] + ')' if from_u['dangme'] and from_u['dangme'] != '-' else ''
            to_d = ' (' + to_u['dangme'] + ')' if to_u['dangme'] and to_u['dangme'] != '-' else ''
            question = f"How many {to_u['name']}{to_d} is {amount} {from_u['name']}{from_d}?"

            wrong_options = set()
            wrong_options.add(str(result_rounded))
            attempts = 0
            while len(wrong_options) < 4 and attempts < 100:
                offset = _random.choice([0.25, 0.5, 1.5, 2, 3, 5, 10, 0.75, 1.25])
                direction = _random.choice([1, -1])
                wrong = round(result + direction * offset * _random.choice([1, 1, 2, 5]), 4)
                if wrong <= 0:
                    wrong = round(result * _random.choice([2, 3, 5, 10, 20]), 4)
                if wrong == int(wrong):
                    wrong = int(wrong)
                wrong_options.add(str(wrong))
                attempts += 1

            options = list(wrong_options)
            _random.shuffle(options)

            return jsonify({
                "question": question,
                "answer": str(result_rounded),
                "options": options,
                "hint": f"{from_u['category']} → {to_u['category']}"
            })

        except Exception as e:
            from flask import current_app
            current_app.logger.error(f"Currency game question error: {str(e)}")
            return jsonify({'error': str(e)}), 500

    # ============================================================
    # SUBJECTS PAGES
    # ============================================================

    SUBJECTS = {
        'language-basics': {
            'name': 'Language Basics',
            'icon': 'fas fa-font',
            'color': '#4CAF50',
            'description': 'Master the alphabet, pronunciation, and core vocabulary',
            'games': [
                {'name': 'Flashcard', 'icon': 'fas fa-layer-group', 'url': '/flashcard', 'desc': 'Build vocabulary with spaced repetition'},
                {'name': 'Picture Game', 'icon': 'fas fa-image', 'url': '/picture-game', 'desc': 'Learn words through images'},
                {'name': 'Vocabulary', 'icon': 'fas fa-book', 'url': '/vocab-game', 'desc': 'Practice common Dangme words'},
                {'name': 'Pronunciation', 'icon': 'fas fa-microphone', 'url': '/pronunciation', 'desc': 'Practice saying words aloud'},
            ]
        },
        'numbers-math': {
            'name': 'Numbers & Math',
            'icon': 'fas fa-calculator',
            'color': '#2196F3',
            'description': 'Learn numbers, counting, and basic math in Dangme',
            'games': [
                {'name': 'Numbers', 'icon': 'fas fa-sort-numeric-up', 'url': '/number-game', 'desc': 'Learn Dangme numbers'},
                {'name': 'Math', 'icon': 'fas fa-plus-circle', 'url': '/math-game', 'desc': 'Solve math problems in Dangme'},
                {'name': 'Currency', 'icon': 'fas fa-money-bill-wave', 'url': '/currency-game', 'desc': 'Understand money and prices'},
            ]
        },
        'word-games': {
            'name': 'Word Games',
            'icon': 'fas fa-puzzle-piece',
            'color': '#9C27B0',
            'description': 'Fun word puzzles and vocabulary challenges',
            'games': [
                {'name': 'Scramble', 'icon': 'fas fa-random', 'url': '/scramble-game', 'desc': 'Unscramble Dangme words'},
                {'name': 'Boggle', 'icon': 'fas fa-th', 'url': '/boggle-game', 'desc': 'Find words in the letter grid'},
                {'name': 'Hangman', 'icon': 'fas fa-skull', 'url': '/hangman-game', 'desc': 'Guess the word before time runs out'},
                {'name': 'Word Ladder', 'icon': 'fas fa-stairs', 'url': '/wordladder-game', 'desc': 'Change one letter at a time'},
                {'name': 'Word Families', 'icon': 'fas fa-sitemap', 'url': '/wordfamilies-game', 'desc': 'Group related words together'},
                {'name': 'Compound Builder', 'icon': 'fas fa-link', 'url': '/compound-game', 'desc': 'Build compound Dangme words'},
            ]
        },
        'grammar': {
            'name': 'Grammar',
            'icon': 'fas fa-check-double',
            'color': '#FF9800',
            'description': 'Master Dangme grammar, verbs, and sentence structure',
            'games': [
                {'name': 'Verbs', 'icon': 'fas fa-running', 'url': '/verb-game', 'desc': 'Conjugate Dangme verbs'},
                {'name': 'Noun Class', 'icon': 'fas fa-tag', 'url': '/nounclass-game', 'desc': 'Identify noun classes'},
                {'name': 'Prepositions', 'icon': 'fas fa-arrows-alt', 'url': '/preposition-game', 'desc': 'Master location words'},
                {'name': 'Sentence Builder', 'icon': 'fas fa-align-left', 'url': '/sentence-game', 'desc': 'Build complete sentences'},
                {'name': 'Fill Blank', 'icon': 'fas fa-underline', 'url': '/fillblank-game', 'desc': 'Complete the sentence'},
            ]
        },
        'speaking-listening': {
            'name': 'Speaking & Listening',
            'icon': 'fas fa-headphones',
            'color': '#E91E63',
            'description': 'Improve pronunciation and listening comprehension',
            'games': [
                {'name': 'Typing', 'icon': 'fas fa-keyboard', 'url': '/typing-game', 'desc': 'Type what you hear'},
                {'name': 'Memory Match', 'icon': 'fas fa-brain', 'url': '/memory-game', 'desc': 'Match audio to text'},
                {'name': 'Minimal Pairs', 'icon': 'fas fa-balance-scale', 'url': '/minimal-pairs', 'desc': 'Hear the difference between similar sounds'},
            ]
        },
        'advanced': {
            'name': 'Advanced Topics',
            'icon': 'fas fa-star',
            'color': '#607D8B',
            'description': 'Time, antonyms, crosswords, and daily challenges',
            'games': [
                {'name': 'Time & Seasons', 'icon': 'fas fa-clock', 'url': '/time-seasons', 'desc': 'Tell time and name seasons'},
                {'name': 'Antonym', 'icon': 'fas fa-exchange-alt', 'url': '/antonym-game', 'desc': 'Match opposite words'},
                {'name': 'Crossword', 'icon': 'fas fa-border-all', 'url': '/crossword-game', 'desc': 'Solve Dangme crossword puzzles'},
                {'name': 'Daily Challenge', 'icon': 'fas fa-calendar-day', 'url': '/daily-challenge', 'desc': 'A new challenge every day'},
                {'name': 'Marketplace', 'icon': 'fas fa-store', 'url': '/marketplace-game', 'desc': 'Practice buying and selling'},
            ]
        },
    }

    @app.route('/subjects')
    @login_required
    def subjects_page():
        return render_template('subjects.html', subjects=SUBJECTS)

    @app.route('/subject/<slug>')
    @login_required
    def subject_page(slug):
        subject = SUBJECTS.get(slug)
        if not subject:
            flash('Subject not found.', 'error')
            return redirect(url_for('subjects_page'))
        return render_template('subject_games.html', subject=subject)

    # ============================================================
    # LEADERBOARD API
    # ============================================================

    def _mark_student_rows(groups):
        """Flag rows whose player is a Student, so chat links show only for
        people a Student can actually message (chat is student-only)."""
        names = {row['username'] for rows in groups for row in rows}
        students = set()
        if names:
            students = {
                name for (name,) in db.session.query(User.username).filter(
                    User.username.in_(names), User.user_type == 'student'
                ).all()
            }
        for rows in groups:
            for row in rows:
                row['is_student'] = row['username'] in students

    @app.route('/api/leaderboard')
    @login_required
    def api_leaderboard():
        try:
            game = request.args.get('game', 'overall')
            try:
                limit = int(request.args.get('limit', 50))
            except (TypeError, ValueError):
                limit = 50
            # Never let a caller ask for the whole user table (and never run
            # the grouped leaderboard query more than 100 rows deep).
            limit = max(1, min(limit, 100))
            if game != 'overall' and not re.fullmatch(r'[a-z0-9-]{1,40}', game):
                return jsonify({'success': False, 'error': 'Unknown game'}), 400
            from models import GameSession
            from sqlalchemy import func

            if game == 'overall':
                rows = db.session.query(
                    GameSession.user_id,
                    User.username,
                    User.avatar_url,
                    func.sum(GameSession.score).label('total_score'),
                    func.count(GameSession.id).label('plays'),
                    func.avg(GameSession.accuracy).label('avg_accuracy'),
                    func.max(GameSession.score).label('best_score'),
                    func.max(GameSession.played_at).label('last_played'),
                ).join(User).group_by(GameSession.user_id, User.username, User.avatar_url).order_by(
                    func.sum(GameSession.score).desc()
                ).limit(limit).all()

                overall = []
                for rank, row in enumerate(rows, 1):
                    overall.append({
                        'rank': rank,
                        'username': row.username,
                        'avatar_url': row.avatar_url,
                        'total_score': int(row.total_score or 0),
                        'plays': int(row.plays or 0),
                        'avg_accuracy': round(float(row.avg_accuracy or 0), 1),
                        'best_score': int(row.best_score or 0),
                        'last_played': row.last_played.isoformat() if row.last_played else None,
                    })

                per_game = {}
                for gt in ['marketplace','minimal-pairs','antonym','daily-challenge','preposition','boggle','word-scramble','typing','flashcard','vocab','number','math','currency','time-seasons','sentence-builder','fill-blank','memory-match','hangman','word-families','compound-word','verb-conjugation','noun-class','word-ladder','crossword','picture','mention']:
                    game_rows = db.session.query(
                        GameSession.user_id,
                        User.username,
                        User.avatar_url,
                        func.sum(GameSession.score).label('total_score'),
                        func.count(GameSession.id).label('plays'),
                        func.avg(GameSession.accuracy).label('avg_accuracy'),
                        func.max(GameSession.score).label('best_score'),
                        func.max(GameSession.played_at).label('last_played'),
                    ).join(User).filter(
                        GameSession.game_type == gt
                    ).group_by(GameSession.user_id, User.username, User.avatar_url).order_by(
                        func.sum(GameSession.score).desc()
                    ).limit(limit).all()

                    per_game[gt] = []
                    for rank, row in enumerate(game_rows, 1):
                        per_game[gt].append({
                            'rank': rank,
                            'username': row.username,
                            'avatar_url': row.avatar_url,
                            'total_score': int(row.total_score or 0),
                            'plays': int(row.plays or 0),
                            'avg_accuracy': round(float(row.avg_accuracy or 0), 1),
                            'best_score': int(row.best_score or 0),
                            'last_played': row.last_played.isoformat() if row.last_played else None,
                        })

                _mark_student_rows([overall, *per_game.values()])
                return jsonify({
                    'success': True,
                    'overall': overall,
                    'per_game': per_game,
                    'current_user': current_user.username,
                })
            else:
                game_rows = db.session.query(
                    GameSession.user_id,
                    User.username,
                    User.avatar_url,
                    func.sum(GameSession.score).label('total_score'),
                    func.count(GameSession.id).label('plays'),
                    func.avg(GameSession.accuracy).label('avg_accuracy'),
                    func.max(GameSession.score).label('best_score'),
                    func.max(GameSession.played_at).label('last_played'),
                ).join(User).filter(
                    GameSession.game_type == game
                ).group_by(GameSession.user_id, User.username, User.avatar_url).order_by(
                    func.sum(GameSession.score).desc()
                ).limit(limit).all()

                results = []
                for rank, row in enumerate(game_rows, 1):
                    results.append({
                        'rank': rank,
                        'username': row.username,
                        'avatar_url': row.avatar_url,
                        'total_score': int(row.total_score or 0),
                        'plays': int(row.plays or 0),
                        'avg_accuracy': round(float(row.avg_accuracy or 0), 1),
                        'best_score': int(row.best_score or 0),
                        'last_played': row.last_played.isoformat() if row.last_played else None,
                    })

                _mark_student_rows([results])
                return jsonify({
                    'success': True,
                    'per_game': {game: results},
                    'current_user': current_user.username,
                })
        except Exception as e:
            logger.error(f"Leaderboard error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500


    @app.route('/api/challenges', methods=['GET'])
    @login_required
    def api_challenges_list():
        from models import GameChallenge
        rows = GameChallenge.query.filter(
            (GameChallenge.challenger_id == current_user.id) | (GameChallenge.opponent_id == current_user.id)
        ).order_by(GameChallenge.created_at.desc()).limit(50).all()
        return jsonify({'success': True, 'challenges': [r.to_dict(current_user.id) for r in rows]})

    @app.route('/api/challenges', methods=['POST'])
    @login_required
    def api_challenge_create():
        from models import GameChallenge, User
        data = request.get_json(silent=True) or {}
        opponent_username = str(data.get('opponent_username','')).strip()
        game_type = str(data.get('game_type','')).strip()
        if not re.fullmatch(r'[a-z0-9-]{1,40}', game_type):
            return jsonify({'success': False, 'error': 'Unknown game'}), 400
        opponent = User.query.filter_by(username=opponent_username).first()
        if not opponent or opponent.id == current_user.id:
            return jsonify({'success': False, 'error': 'Choose another user'}), 400
        existing = GameChallenge.query.filter(
            GameChallenge.status.in_(['pending','accepted']),
            ((GameChallenge.challenger_id==current_user.id) & (GameChallenge.opponent_id==opponent.id)) |
            ((GameChallenge.challenger_id==opponent.id) & (GameChallenge.opponent_id==current_user.id)),
            GameChallenge.game_type==game_type
        ).first()
        if existing:
            return jsonify({'success': True, 'challenge': existing.to_dict(current_user.id)})
        ch = GameChallenge(challenger_id=current_user.id, opponent_id=opponent.id, game_type=game_type, status='pending')
        db.session.add(ch)
        db.session.commit()
        return jsonify({'success': True, 'challenge': ch.to_dict(current_user.id)})

    @app.route('/api/challenges/<int:challenge_id>/accept', methods=['POST'])
    @login_required
    def api_challenge_accept(challenge_id):
        from models import GameChallenge
        ch = GameChallenge.query.get_or_404(challenge_id)
        if ch.opponent_id != current_user.id or ch.status != 'pending':
            return jsonify({'success': False, 'error': 'Cannot accept this challenge'}), 400
        ch.status = 'accepted'
        db.session.commit()
        return jsonify({'success': True, 'challenge': ch.to_dict(current_user.id)})

    @app.route('/api/challenges/<int:challenge_id>/decline', methods=['POST'])
    @login_required
    def api_challenge_decline(challenge_id):
        from models import GameChallenge
        ch = GameChallenge.query.get_or_404(challenge_id)
        if ch.opponent_id != current_user.id or ch.status != 'pending':
            return jsonify({'success': False, 'error': 'Cannot decline this challenge'}), 400
        ch.status = 'declined'
        db.session.commit()
        return jsonify({'success': True, 'challenge': ch.to_dict(current_user.id)})

    @app.route('/api/challenges/<int:challenge_id>/submit-latest', methods=['POST'])
    @login_required
    def api_challenge_submit_latest(challenge_id):
        from models import GameChallenge, GameSession
        ch = GameChallenge.query.get_or_404(challenge_id)
        if current_user.id not in (ch.challenger_id, ch.opponent_id) or ch.status not in ('pending','accepted'):
            return jsonify({'success': False, 'error': 'Cannot submit for this challenge'}), 400
        s = GameSession.query.filter_by(user_id=current_user.id, game_type=ch.game_type).order_by(GameSession.played_at.desc()).first()
        if not s:
            return jsonify({'success': False, 'error': 'Play the game first, then submit your result.'}), 400
        if ch.status == 'pending' and current_user.id == ch.opponent_id:
            ch.status = 'accepted'
        if current_user.id == ch.challenger_id:
            ch.challenger_score, ch.challenger_accuracy = int(s.score or 0), float(s.accuracy or 0)
        else:
            ch.opponent_score, ch.opponent_accuracy = int(s.score or 0), float(s.accuracy or 0)
        if ch.challenger_score is not None and ch.opponent_score is not None:
            ch.status = 'completed'
            if ch.challenger_score > ch.opponent_score: ch.winner_id = ch.challenger_id
            elif ch.opponent_score > ch.challenger_score: ch.winner_id = ch.opponent_id
            else: ch.winner_id = None
        db.session.commit()
        return jsonify({'success': True, 'challenge': ch.to_dict(current_user.id)})

    @app.route('/api/challenges/<int:challenge_id>/submit', methods=['POST'])
    @login_required
    def api_challenge_submit(challenge_id):
        from models import GameChallenge
        ch = GameChallenge.query.get_or_404(challenge_id)
        if current_user.id not in (ch.challenger_id, ch.opponent_id) or ch.status not in ('pending','accepted'):
            return jsonify({'success': False, 'error': 'Cannot submit for this challenge'}), 400
        data = request.get_json(silent=True) or {}
        try:
            score = max(0, min(int(data.get('score', 0) or 0), 1000000))
            accuracy = max(0.0, min(float(data.get('accuracy', 0) or 0), 100.0))
        except (TypeError, ValueError):
            return jsonify({'success': False, 'error': 'Invalid score'}), 400
        if ch.status == 'pending' and current_user.id == ch.opponent_id:
            ch.status = 'accepted'
        if current_user.id == ch.challenger_id:
            ch.challenger_score, ch.challenger_accuracy = score, accuracy
        else:
            ch.opponent_score, ch.opponent_accuracy = score, accuracy
        if ch.challenger_score is not None and ch.opponent_score is not None:
            ch.status = 'completed'
            if ch.challenger_score > ch.opponent_score: ch.winner_id = ch.challenger_id
            elif ch.opponent_score > ch.challenger_score: ch.winner_id = ch.opponent_id
            else: ch.winner_id = None
        db.session.commit()
        return jsonify({'success': True, 'challenge': ch.to_dict(current_user.id)})
    @app.route('/api/user/evaluation', methods=['GET'])
    @login_required
    def api_user_evaluation():
        try:
            from models import GameSession, GameLevelProgress, ActivityLog
            from sqlalchemy import func

            uid = current_user.id
            # Per-game stats for this user
            game_rows = db.session.query(
                GameSession.game_type,
                func.count(GameSession.id).label('plays'),
                func.sum(GameSession.score).label('total_score'),
                func.avg(GameSession.score).label('avg_score'),
                func.avg(GameSession.accuracy).label('avg_accuracy'),
                func.max(GameSession.score).label('best_score'),
                func.sum(GameSession.correct_answers).label('correct_answers'),
                func.sum(GameSession.total_questions).label('total_questions'),
                func.max(GameSession.played_at).label('last_played'),
            ).filter(GameSession.user_id == uid).group_by(GameSession.game_type).all()

            # Global averages per game for comparison
            global_rows = db.session.query(
                GameSession.game_type,
                func.avg(GameSession.score).label('avg_score'),
                func.avg(GameSession.accuracy).label('avg_accuracy'),
            ).group_by(GameSession.game_type).all()
            global_map = {r.game_type: {'avg_score': round(float(r.avg_score or 0), 1), 'avg_accuracy': round(float(r.avg_accuracy or 0), 1)} for r in global_rows}

            # Levels
            levels = {r.game_type: {'level': int(r.level), 'auto': bool(r.auto), 'best_score': int(r.best_score or 0), 'plays': int(r.plays or 0)}
                      for r in GameLevelProgress.query.filter_by(user_id=uid).all()}

            games = []
            for r in game_rows:
                g = global_map.get(r.game_type, {})
                total_q = int(r.total_questions or 0)
                correct = int(r.correct_answers or 0)
                games.append({
                    'game_type': r.game_type,
                    'plays': int(r.plays or 0),
                    'total_score': int(r.total_score or 0),
                    'avg_score': round(float(r.avg_score or 0), 1),
                    'avg_accuracy': round(float(r.avg_accuracy or 0), 1),
                    'best_score': int(r.best_score or 0),
                    'correct_answers': correct,
                    'total_questions': total_q,
                    'wrong_answers': max(0, total_q - correct),
                    'last_played': r.last_played.isoformat() if r.last_played else None,
                    'global_avg_score': g.get('avg_score', 0),
                    'global_avg_accuracy': g.get('avg_accuracy', 0),
                    'level': levels.get(r.game_type, {}).get('level', 1),
                })
            games.sort(key=lambda x: (-(x['plays']), x['avg_accuracy']))

            # Module/activity time proxy (counts)
            activity_rows = db.session.query(
                ActivityLog.action,
                func.count(ActivityLog.id).label('count'),
                func.max(ActivityLog.timestamp).label('last')
            ).filter(ActivityLog.user_id == uid).group_by(ActivityLog.action).order_by(func.count(ActivityLog.id).desc()).limit(50).all()
            # simplify actions into modules
            module_map = {}
            for r in activity_rows:
                a = (r.action or '').lower()
                if a.startswith('game:') or 'game' in a:
                    mod = 'Games'
                elif 'tts' in a or 'audio' in a or 'pronounce' in a:
                    mod = 'Audio / Pronunciation'
                elif 'translat' in a:
                    mod = 'Translation'
                elif 'chat' in a or 'buddy' in a:
                    mod = 'Dangme Buddy'
                elif 'message' in a:
                    mod = 'Messages'
                elif 'study' in a or 'lesson' in a:
                    mod = 'Study'
                elif 'look' in a:
                    mod = 'Look & Tell'
                elif 'login' in a or 'register' in a:
                    mod = 'Account'
                else:
                    mod = 'Other'
                module_map.setdefault(mod, {'module': mod, 'actions': 0, 'last': None})
                module_map[mod]['actions'] += int(r.count or 0)
                if r.last and (module_map[mod]['last'] is None or r.last > module_map[mod]['last']):
                    module_map[mod]['last'] = r.last
            modules = list(module_map.values())
            modules.sort(key=lambda x: -x['actions'])
            for m in modules:
                m['last'] = m['last'].isoformat() if m['last'] else None

            # Phonetics focus from minimal-pairs and related games
            phonetics = []
            for g in games:
                if g['game_type'] in ('minimal-pairs', 'pronunciation', 'spelling', 'typing'):
                    advice = 'Practice listening and repeating slowly, then type/spell the word.'
                    if g['game_type'] == 'minimal-pairs':
                        advice = 'Focus on tone and similar-sounding pairs. Listen to each word, repeat it, then compare the pair.'
                    elif g['game_type'] == 'pronunciation':
                        advice = 'Listen to the model audio first, then record yourself and compare.'
                    phonetics.append({
                        'area': g['game_type'],
                        'avg_accuracy': g['avg_accuracy'],
                        'wrong_answers': g['wrong_answers'],
                        'plays': g['plays'],
                        'advice': advice,
                    })

            # weak games
            weak_games = [g for g in games if g['plays'] >= 1 and g['avg_accuracy'] < 70]
            weak_games.sort(key=lambda x: (x['avg_accuracy'], -x['plays']))

            overall = {
                'plays': sum(g['plays'] for g in games),
                'total_score': sum(g['total_score'] for g in games),
                'avg_accuracy': round(sum(g['avg_accuracy'] * g['plays'] for g in games) / max(1, sum(g['plays'] for g in games)), 1),
                'games_played': len(games),
            }

            return jsonify({'success': True, 'overall': overall, 'games': games, 'modules': modules, 'phonetics': phonetics, 'weak_games': weak_games[:5]})
        except Exception as e:
            logger.error(f"User evaluation error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/leaderboard/user')
    @login_required
    def api_leaderboard_user():
        try:
            from models import GameSession
            from sqlalchemy import func

            stats = db.session.query(
                func.count(GameSession.id).label('total_plays'),
                func.sum(GameSession.score).label('total_score'),
                func.avg(GameSession.accuracy).label('avg_accuracy'),
                func.count(func.distinct(GameSession.game_type)).label('games_unlocked'),
            ).filter(GameSession.user_id == current_user.id).first()

            return jsonify({
                'success': True,
                'username': current_user.username,
                'overall': {
                    'total_plays': int(stats.total_plays or 0),
                    'total_score': int(stats.total_score or 0),
                    'avg_accuracy': round(float(stats.avg_accuracy or 0), 1),
                    'games_unlocked': int(stats.games_unlocked or 0),
                }
            })
        except Exception as e:
            logger.error(f"Leaderboard user stats error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/currency-game')
    @login_required
    def currency_game_page():
        return render_template('currency_game.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)

    # ============= GAME LEVELS (1–5, persisted) =============
    def _level_row(game_type, create=False):
        from models import GameLevelProgress
        row = GameLevelProgress.query.filter_by(
            user_id=current_user.id, game_type=game_type
        ).first()
        if row is None and create:
            row = GameLevelProgress(
                user_id=current_user.id, game_type=game_type, level=1, auto=True
            )
            db.session.add(row)
            db.session.flush()
        return row

    @app.route('/api/game-level', methods=['GET'])
    @login_required
    def get_game_level():
        game_type = str(request.args.get('game_type', '')).strip()
        if not re.fullmatch(r'[a-z0-9-]{1,40}', game_type):
            return jsonify({'success': False, 'error': 'Unknown game'}), 400
        row = _level_row(game_type)
        return jsonify({
            'success': True,
            'game_type': game_type,
            'level': int(row.level if row else 1),
            'auto': bool(row.auto if row else True),
            'best_score': int(row.best_score if row else 0),
            'plays': int(row.plays if row else 0),
            'max_level': 5,
        })

    @app.route('/api/game-levels', methods=['GET'])
    @login_required
    def get_game_levels():
        from models import GameLevelProgress
        rows = GameLevelProgress.query.filter_by(user_id=current_user.id).all()
        return jsonify({
            'success': True,
            'max_level': 5,
            'levels': {r.game_type: {'level': int(r.level), 'auto': bool(r.auto)} for r in rows},
        })

    @app.route('/api/game-level', methods=['POST'])
    @login_required
    def set_game_level():
        data = request.get_json(silent=True) or {}
        game_type = str(data.get('game_type', '')).strip()
        if not re.fullmatch(r'[a-z0-9-]{1,40}', game_type):
            return jsonify({'success': False, 'error': 'Unknown game'}), 400
        row = _level_row(game_type, create=True)
        try:
            if 'level' in data and data.get('level') is not None:
                level = int(data.get('level'))
                if level < 1 or level > 5:
                    return jsonify({'success': False, 'error': 'Level must be between 1 and 5'}), 400
                row.level = level
                # A deliberate choice pins the level until Auto is selected.
                row.auto = bool(data.get('auto', False))
            if 'auto' in data:
                row.auto = bool(data.get('auto'))
        except (TypeError, ValueError):
            return jsonify({'success': False, 'error': 'Level must be a number'}), 400
        db.session.commit()
        return jsonify({
            'success': True,
            'game_type': game_type,
            'level': int(row.level),
            'auto': bool(row.auto),
            'max_level': 5,
        })

    # ============= GAME SESSION SAVING =============
    @app.route('/api/game/session', methods=['POST'])
    @login_required
    @limiter.limit("60 per minute")
    def api_game_session():
        """Record one completed game play (feeds leaderboard + progress).

        When the learner is on Auto and scores at least 80% in a round of three
        or more questions, the server promotes them one level (max 5).
        """
        try:
            from models import GameSession
            data = request.json or {}
            game_type = str(data.get('game_type', '')).strip()
            if not re.fullmatch(r'[a-z0-9-]{1,40}', game_type):
                return jsonify({'success': False, 'error': 'game_type required'}), 400
            try:
                score = int(data.get('score', 0) or 0)
                total_questions = int(data.get('total_questions', 0) or 0)
                correct_answers = int(data.get('correct_answers', 0) or 0)
            except (TypeError, ValueError):
                return jsonify({'success': False, 'error': 'Numeric fields must be integers'}), 400
            # Keep the stored values in a sane range and calculate accuracy on
            # the server: a client must not be able to post 10^9 points or an
            # accuracy unrelated to its answers.
            total_questions = max(0, min(total_questions, 1000))
            correct_answers = max(0, min(correct_answers, total_questions))
            score = max(0, min(score, total_questions * 1000))
            accuracy = round(correct_answers / total_questions * 100, 1) if total_questions else 0.0
            session_row = GameSession(
                user_id=current_user.id,
                game_type=game_type,
                score=score,
                total_questions=total_questions,
                correct_answers=correct_answers,
                accuracy=accuracy,
            )
            db.session.add(session_row)

            # --- level bookkeeping -------------------------------------
            row = _level_row(game_type, create=True)
            row.plays = int(row.plays or 0) + 1
            row.best_score = max(int(row.best_score or 0), score)
            level_up = False
            if 'level' in data and data.get('level') is not None:
                try:
                    chosen = int(data.get('level'))
                except (TypeError, ValueError):
                    chosen = row.level
                if 1 <= chosen <= 5:
                    row.level = chosen
                    row.auto = bool(data.get('auto', False))
            if 'auto' in data:
                row.auto = bool(data.get('auto'))
            if row.auto and total_questions >= 3 and accuracy >= 80 and row.level < 5:
                row.level = int(row.level) + 1
                level_up = True

            db.session.commit()
            return jsonify({
                'success': True,
                'id': session_row.id,
                'level': int(row.level),
                'auto': bool(row.auto),
                'level_up': level_up,
                'promoted_to': int(row.level) if level_up else None,
                'accuracy': accuracy,
            })
        except Exception as e:
            logger.error(f"Game session save error: {str(e)}")
            db.session.rollback()
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= OPS / RESILIENCY =============
    @app.route('/healthz')
    def healthz():
        return jsonify({'status': 'ok', 'time': datetime.now().isoformat()}), 200

    # ============= CORPUS / TRANSLATION DATA =============
    @app.route('/api/dangme_corpus')
    def dangme_corpus():
        """Serve the dangme corpus JSON for word suggestions.
        
        Provides both dangme->english and english->dangme translation pairs
        for the frontend word suggestion feature.
        """
        try:
            import os
            import json
            corpus_path = os.path.join(os.path.dirname(__file__), "dangme_corpus.json")
            if os.path.exists(corpus_path):
                with open(corpus_path, 'r', encoding='utf-8') as f:
                    corpus_data = json.load(f)
                return jsonify(corpus_data)
            else:
                return jsonify({'error': 'Corpus file not found'}), 404
        except Exception as e:
            logger.error(f"Failed to load dangme corpus: {str(e)}")
            return jsonify({'error': 'Failed to load corpus data'}), 500

    @app.after_request
    def add_caching_headers(resp):
        if request.path.startswith('/static/'):
            # Dev server already sends no-cache; only cache hard in production
            if not app.debug and resp.headers.get('Cache-Control', '').startswith('no-cache'):
                resp.headers['Cache-Control'] = 'public, max-age=86400'
        resp.headers.setdefault('X-Content-Type-Options', 'nosniff')
        resp.headers.setdefault('X-Frame-Options', 'SAMEORIGIN')
        resp.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        # Keep the microphone for the speech-practice game and the camera for
        # Look & Tell; geolocation is not used anywhere.
        resp.headers.setdefault(
            'Permissions-Policy',
            'camera=(self), geolocation=(), microphone=(self)',
        )
        resp.headers.setdefault('Cross-Origin-Opener-Policy', 'same-origin')
        if request.is_secure:
            resp.headers.setdefault(
                'Strict-Transport-Security',
                'max-age=31536000; includeSubDomains',
            )
        return resp

    @app.errorhandler(404)
    def not_found(e):
        return render_template('404.html'), 404

    @app.errorhandler(500)
    def internal_error(e):
        logger.error(f"500 error: {e}")
        return render_template('500.html'), 500

