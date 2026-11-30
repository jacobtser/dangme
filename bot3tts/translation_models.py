"""Opt-in V2 CTranslate2 translation models for the legacy app.

The shipped default path is deliberately untouched.  This module only exposes
V2 models when a real int8 CT2 directory is present on this host:

    bot3tts/checkpoints/v2-en2dag-ct2-int8/
    bot3tts/checkpoints/v2-dag2en-ct2-int8/

Each directory can be overridden with an environment variable so staging can
point at a different artifact without changing code.

Design notes (low-memory Render plan):

* CT2 int8 is used, not PyTorch.  A full Marian checkpoint is ~884 MiB; a CT2
  int8 model is ~80 MiB.
* Only one V2 model is loaded at a time.  Selecting the other direction
  unloads the first.
* Loading is lazy, serialized, and protected by both a module lock and a
  per-instance lock.
* Text is never split inside the request handler.  V2 requests are bounded to
  one short sentence; the client splits longer input into several calls.
"""

from __future__ import annotations

import gc
import math
import os
import threading
from dataclasses import dataclass
from typing import Dict, List, Optional

DEFAULT_MODEL_ID = "default"

ENV_EN2DAG = "DANGME_V2_EN2DAG_CT2"
ENV_DAG2EN = "DANGME_V2_DAG2EN_CT2"

CHECKPOINTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "checkpoints")

DEFAULT_CT2_PATHS = {
    "v2-en2dag": os.path.join(CHECKPOINTS_DIR, "v2-en2dag-ct2-int8"),
    "v2-dag2en": os.path.join(CHECKPOINTS_DIR, "v2-dag2en-ct2-int8"),
}

MAX_SOURCE_TOKENS = 120
MAX_SOURCE_CHARS = 1200
MAX_DECODING_LENGTH = 128

PUBLIC_COPY = {
    "selector_label": "Translation version",
    "default_label": "Version 1 · Classic",
    "review_notice": (
        "Version 2 is the improved neural model and the default. It is still "
        "learning, so check the result and send a correction when a word looks "
        "wrong."
    ),
    "long_text_error": (
        "Version 2 translates one short sentence at a time. "
        "Long text is split automatically."
    ),
}


class UnknownTranslationModel(ValueError):
    """Raised when a request names a model that is not in the allow-list."""


class TextTooLong(ValueError):
    """Raised when one V2 request exceeds the model's safe source length."""


@dataclass(frozen=True)
class TranslationModelSpec:
    id: str
    label: str
    direction: str
    from_language: str
    to_language: str
    path: str
    env_var: str
    needs_review: bool = True


def _clean_model_id(value: object) -> str:
    return str(value or DEFAULT_MODEL_ID).strip().lower().replace("_", "-")


def _valid_ct2_dir(path: str) -> bool:
    """A CT2 model.bin must be a real binary, not a Git LFS pointer."""
    if not path or not os.path.isdir(path):
        return False
    model_bin = os.path.join(path, "model.bin")
    if not os.path.isfile(model_bin) or not os.path.isfile(os.path.join(path, "config.json")):
        return False
    try:
        if os.path.getsize(model_bin) < 1024 * 1024:
            return False
    except OSError:
        return False
    return True


def _path_for(model_id: str, env_var: str) -> str:
    override = os.getenv(env_var, "").strip()
    raw = override or DEFAULT_CT2_PATHS.get(model_id, "")
    return os.path.abspath(os.path.expanduser(raw)) if raw else ""


def available_specs() -> List[TranslationModelSpec]:
    """Return only CT2 V2 models that actually exist on this host."""
    definitions = (
        ("v2-en2dag", "Version 2 · Neural (recommended)", "en2dag", "english", "dangme", ENV_EN2DAG),
        ("v2-dag2en", "Version 2 · Neural (recommended)", "dag2en", "dangme", "english", ENV_DAG2EN),
    )
    specs: List[TranslationModelSpec] = []
    for model_id, label, direction, from_lang, to_lang, env_var in definitions:
        path = _path_for(model_id, env_var)
        if not _valid_ct2_dir(path):
            continue
        specs.append(
            TranslationModelSpec(
                id=model_id,
                label=label,
                direction=direction,
                from_language=from_lang,
                to_language=to_lang,
                path=path,
                env_var=env_var,
            )
        )
    return specs


def public_models() -> List[dict]:
    """Client-safe model list. Local filesystem paths are not exposed."""
    models = [
        {
            "id": DEFAULT_MODEL_ID,
            "label": PUBLIC_COPY["default_label"],
            "from_language": None,
            "to_language": None,
            "needs_review": False,
            "recommended": False,
        }
    ]
    for spec in available_specs():
        models.append(
            {
                "id": spec.id,
                "label": spec.label,
                "from_language": spec.from_language,
                "to_language": spec.to_language,
                "needs_review": spec.needs_review,
                "recommended": True,
            }
        )
    return models


def recommended_model_id(from_language: str, to_language: str) -> str:
    """Best available model for a direction.

    Version 2 is the default whenever its CT2 checkpoint is installed for the
    requested direction. Version 1 (the original pipeline) remains the fallback
    and stays selectable.
    """
    for spec in available_specs():
        if spec.from_language == from_language and spec.to_language == to_language:
            return spec.id
    return DEFAULT_MODEL_ID


def resolve_spec(model_id: object) -> Optional[TranslationModelSpec]:
    """Resolve a model ID to an available spec; ``None`` means unchanged default."""
    value = _clean_model_id(model_id)
    if value in ("", DEFAULT_MODEL_ID, "current", "shipped"):
        return None

    aliases = {
        "v2-en": "v2-en2dag",
        "en2dag-v2": "v2-en2dag",
        "v2-da": "v2-dag2en",
        "dag2en-v2": "v2-dag2en",
    }
    value = aliases.get(value, value)

    specs = available_specs()
    for spec in specs:
        if value == spec.id:
            return spec
    known = [DEFAULT_MODEL_ID] + [spec.id for spec in specs]
    raise UnknownTranslationModel(
        f"Unknown translation model {model_id!r}. Available models: {', '.join(known)}."
    )


# The free server has 512 MB. Loading a second model on top of a crept-up
# process got it killed (HTTP 502 for the learner). Below this resident size a
# model load is safe; above it the request falls back to Version 1 instead.
LOAD_HEADROOM_BYTES = int(os.environ.get("V2_LOAD_MAX_RSS_MB", "380")) * 1024 * 1024


def resident_bytes() -> Optional[int]:
    """Current resident memory of this process (Linux), or None elsewhere."""
    try:
        with open("/proc/self/statm", encoding="ascii") as handle:
            pages = int(handle.read().split()[1])
        return pages * os.sysconf("SC_PAGE_SIZE")
    except (OSError, ValueError, AttributeError, IndexError):
        return None


def release_free_memory() -> None:
    """Hand freed heap back to the operating system (glibc only)."""
    try:
        import ctypes

        ctypes.CDLL("libc.so.6").malloc_trim(0)
    except Exception:
        pass


class NotEnoughMemory(RuntimeError):
    """Loading this model now could exceed the server's memory limit."""


class CT2Model:
    """One lazily loaded CTranslate2 model."""

    def __init__(self, spec: TranslationModelSpec):
        self.spec = spec
        self._translator = None
        self._tokenizer = None
        self._load_lock = threading.Lock()

    def _ensure_loaded(self):
        if self._translator is not None and self._tokenizer is not None:
            return self._translator, self._tokenizer
        with self._load_lock:
            if self._translator is None or self._tokenizer is None:
                used = resident_bytes()
                if used is not None and used > LOAD_HEADROOM_BYTES:
                    release_free_memory()
                    used = resident_bytes()
                    if used is not None and used > LOAD_HEADROOM_BYTES:
                        raise NotEnoughMemory(
                            f"{self.spec.id}: {used // 1048576} MB in use, model not loaded"
                        )
                import ctranslate2
                from transformers import MarianTokenizer

                translator = ctranslate2.Translator(self.spec.path, compute_type="int8")
                tokenizer = MarianTokenizer.from_pretrained(
                    self.spec.path, local_files_only=True
                )
                self._translator = translator
                self._tokenizer = tokenizer
        return self._translator, self._tokenizer

    def unload(self) -> None:
        translator = self._translator
        self._translator = None
        self._tokenizer = None
        if translator is not None:
            unload_model = getattr(translator, "unload_model", None)
            if callable(unload_model):
                try:
                    unload_model()
                except Exception:
                    pass
        del translator
        gc.collect()
        release_free_memory()

    def token_count(self, text: str) -> int:
        _, tokenizer = self._ensure_loaded()
        return len(tokenizer.encode(text.strip()))

    def translate(self, text: str) -> str:
        return self.translate_scored(text)[0]["text"]

    def translate_scored(self, text: str, alternatives: int = 1) -> List[dict]:
        """Best translations first, each with ``confidence`` (0-1).

        Confidence is the model's own average per-token probability: a guide
        to how sure the model is, not proof that the translation is right.
        """
        translator, tokenizer = self._ensure_loaded()
        value = (text or "").strip()
        if not value:
            raise ValueError("No text to translate")
        if len(value) > MAX_SOURCE_CHARS:
            raise TextTooLong(PUBLIC_COPY["long_text_error"])

        # Match the shipped CT2 service exactly: MarianTokenizer.encode() adds
        # the EOS token by default. Dropping it changes beam search output.
        token_ids = tokenizer.encode(value)
        if len(token_ids) > MAX_SOURCE_TOKENS:
            raise TextTooLong(PUBLIC_COPY["long_text_error"])

        source_tokens = tokenizer.convert_ids_to_tokens(token_ids)
        count = max(1, min(int(alternatives), 4))
        results = translator.translate_batch(
            [source_tokens],
            beam_size=4,
            num_hypotheses=count,
            return_scores=True,
            max_decoding_length=MAX_DECODING_LENGTH,
        )
        out: List[dict] = []
        seen = set()
        for tokens, score in zip(results[0].hypotheses, results[0].scores):
            decoded = tokenizer.decode(
                tokenizer.convert_tokens_to_ids(tokens), skip_special_tokens=True
            ).strip()
            key = decoded.casefold().strip(" .!?")
            if not decoded or key in seen:
                continue
            seen.add(key)
            out.append({"text": decoded, "confidence": round(min(1.0, math.exp(score)), 3)})
        return out or [{"text": "", "confidence": 0.0}]


# Keep one V2 model resident at a time.  The default CT2 path is managed by
# translator/service.py and is not touched here.
_ACTIVE_LOCK = threading.RLock()
_ACTIVE_KEY: Optional[str] = None
_ACTIVE_MODEL: Optional[CT2Model] = None


def get_model(spec: TranslationModelSpec) -> CT2Model:
    """Return a loaded model for ``spec``, unloading a different one first."""
    global _ACTIVE_KEY, _ACTIVE_MODEL
    with _ACTIVE_LOCK:
        key = f"{spec.id}|{spec.path}"
        if _ACTIVE_KEY != key:
            previous = _ACTIVE_MODEL
            _ACTIVE_MODEL = None
            _ACTIVE_KEY = None
            if previous is not None:
                previous.unload()
        if _ACTIVE_MODEL is None:
            _ACTIVE_MODEL = CT2Model(spec)
            _ACTIVE_KEY = key
        return _ACTIVE_MODEL


def translate_with_model_scored(spec: TranslationModelSpec, text: str, alternatives: int = 3) -> List[dict]:
    """Like translate_with_model, but returns scored hypotheses."""
    with _ACTIVE_LOCK:
        return get_model(spec).translate_scored(text, alternatives)


def translate_with_model(spec: TranslationModelSpec, text: str) -> str:
    """Translate with one resident V2 model, holding the lock for the whole call.

    Keeping the lock across get_model() *and* translate() prevents a concurrent
    request from swapping the single resident model mid-inference.  The default
    path never calls this function.
    """
    with _ACTIVE_LOCK:
        return get_model(spec).translate(text)


def reset_active_model() -> None:
    """Test/helper hook: unload the cached V2 model."""
    global _ACTIVE_KEY, _ACTIVE_MODEL
    with _ACTIVE_LOCK:
        if _ACTIVE_MODEL is not None:
            _ACTIVE_MODEL.unload()
        _ACTIVE_MODEL = None
        _ACTIVE_KEY = None
