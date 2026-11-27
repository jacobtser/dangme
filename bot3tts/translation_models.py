"""Optional, opt-in translation models for the legacy app.

The shipped model and the default request path are intentionally untouched.
Extra Marian checkpoints are discovered only through environment variables so
no model weights are added to the repository and no live model is swapped:

    DANGME_EN2DAG_MODEL=/path/to/en2dag/best
    DANGME_DAG2EN_MODEL=/path/to/dag2en/best

The loaders here are lazy: importing this module does not import torch or load
a model.  That matters on the low-memory Render plan.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from typing import Callable, Dict, List, Optional, Sequence, Tuple

DEFAULT_MODEL_ID = "default"

ENV_EN2DAG = "DANGME_EN2DAG_MODEL"
ENV_DAG2EN = "DANGME_DAG2EN_MODEL"

# The Marian checkpoints were trained with max_source_length=128.  Splitting at
# 120 source tokens leaves room for special tokens and prevents silent
# truncation of long input.
MODEL_SOURCE_MAX_TOKENS = 120
MODEL_TARGET_MAX_TOKENS = 160

_WEIGHT_FILES = (
    "model.safetensors",
    "pytorch_model.bin",
    "model.safetensors.index.json",
)


class UnknownTranslationModel(ValueError):
    """Raised when a request names a model that is not in the allow-list."""


@dataclass(frozen=True)
class TranslationModelSpec:
    id: str
    label: str
    direction: str
    from_language: str
    to_language: str
    env_var: str
    path: str
    needs_review: bool = True


def _clean_model_id(value: object) -> str:
    return str(value or DEFAULT_MODEL_ID).strip().lower().replace("_", "-")


def _valid_checkpoint(path: str) -> bool:
    if not path or not os.path.isfile(os.path.join(path, "config.json")):
        return False
    return any(os.path.isfile(os.path.join(path, name)) for name in _WEIGHT_FILES)


def available_specs() -> List[TranslationModelSpec]:
    """Return only opt-in local checkpoints that actually exist on this host."""
    definitions = (
        ("v2-en2dag", "V2 · English → Dangme (local)", "en2dag", "english", "dangme", ENV_EN2DAG),
        ("v2-dag2en", "V2 · Dangme → English (local)", "dag2en", "dangme", "english", ENV_DAG2EN),
    )
    specs: List[TranslationModelSpec] = []
    for model_id, label, direction, from_lang, to_lang, env_var in definitions:
        raw_path = os.getenv(env_var, "").strip()
        if not raw_path:
            continue
        path = os.path.abspath(os.path.expanduser(raw_path))
        if not _valid_checkpoint(path):
            continue
        specs.append(
            TranslationModelSpec(
                id=model_id,
                label=label,
                direction=direction,
                from_language=from_lang,
                to_language=to_lang,
                env_var=env_var,
                path=path,
            )
        )
    return specs


def public_models() -> List[dict]:
    """Client-safe model list. Local filesystem paths are not exposed."""
    models = [
        {
            "id": DEFAULT_MODEL_ID,
            "label": "Default (current)",
            "from_language": None,
            "to_language": None,
            "needs_review": False,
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
            }
        )
    return models


def resolve_spec(model_id: object) -> Optional[TranslationModelSpec]:
    """Resolve a model ID to an available spec.

    ``None`` means the unchanged default path.  Unknown IDs raise so the API
    can reject them rather than silently serving a different model.
    """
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


def split_text_for_model(
    text: str,
    token_len: Callable[[str], int],
    max_tokens: int = MODEL_SOURCE_MAX_TOKENS,
) -> List[str]:
    """Split text into pieces the model can encode without truncation.

    Sentence boundaries are preferred.  A block of several sentences gets one
    model call per sentence even if the whole block would fit, because Marian
    tends to compress long multi-sentence input.  ``token_len`` is injectable
    so this logic can be unit-tested without loading a tokenizer.
    """
    value = (text or "").strip()
    if not value:
        return []

    def pack(units: Sequence[str]) -> List[str]:
        output: List[str] = []
        current = ""
        for unit in units:
            candidate = f"{current} {unit}".strip() if current else str(unit).strip()
            if not candidate:
                continue
            if current and token_len(candidate) > max_tokens:
                output.append(current)
                current = str(unit).strip()
            else:
                current = candidate
        if current:
            output.append(current)
        return output

    units: List[str] = []
    start = 0
    for match in re.finditer(r"[.!?…]+[\"'”’)\]]*|\n+", value):
        end = match.end()
        while end < len(value) and value[end] in "\"')]”’":
            end += 1
        while end < len(value) and value[end].isspace():
            end += 1
        unit = value[start:end].strip()
        if unit:
            units.append(unit)
        start = end
    tail = value[start:].strip()
    if tail:
        units.append(tail)
    if not units:
        units = [value]
    if len(units) == 1 and token_len(value) <= max_tokens:
        return [value]

    packed = units if len(units) > 1 else pack(units)
    result: List[str] = []
    for piece in packed:
        if token_len(piece) <= max_tokens:
            result.append(piece)
            continue
        clauses = [c.strip() for c in re.split(r"(?<=[,;:])\s+|\s+—\s+", piece) if c.strip()]
        subpieces = pack(clauses) if len(clauses) > 1 else pack(piece.split())
        for sub in subpieces:
            if token_len(sub) <= max_tokens:
                result.append(sub)
            else:
                result.extend(pack(sub.split()))
    return [piece for piece in result if piece]


class OptionalNeuralModel:
    """Lazy wrapper around an opt-in local Marian checkpoint."""

    def __init__(self, spec: TranslationModelSpec):
        self.spec = spec
        self._translator = None

    def _ensure_loaded(self):
        if self._translator is None:
            from inference import Translator as NewTranslator

            translator = NewTranslator(
                model_dir=self.spec.path,
                device=os.getenv("DANGME_MODEL_DEVICE", "cpu"),
            )
            translator.load()
            self._translator = translator
        return self._translator

    def _token_len(self, text: str) -> int:
        translator = self._ensure_loaded()
        try:
            encoded = translator.tokenizer([text], add_special_tokens=False)["input_ids"][0]
            return len(encoded)
        except Exception:
            return len(text.split()) * 2

    def translate(self, text: str) -> Tuple[str, bool]:
        """Return ``(translation, was_split)`` for this model's direction."""
        translator = self._ensure_loaded()
        chunks = split_text_for_model(text, self._token_len)
        if not chunks:
            raise RuntimeError("No text to translate")

        pieces: List[str] = []
        for chunk in chunks:
            result = translator.translate(
                chunk,
                direction=self.spec.direction,
                num_beams=1,
                max_length=MODEL_TARGET_MAX_TOKENS,
            )
            translation = ""
            if isinstance(result, dict):
                translation = str(result.get("translation") or "").strip()
            if not translation:
                raise RuntimeError(f"{self.spec.id} returned no translation")
            pieces.append(translation)
        return " ".join(pieces), len(chunks) > 1


_MODELS: Dict[Tuple[str, str], OptionalNeuralModel] = {}


def get_model(spec: TranslationModelSpec) -> OptionalNeuralModel:
    key = (spec.id, spec.path)
    if key not in _MODELS:
        _MODELS[key] = OptionalNeuralModel(spec)
    return _MODELS[key]
