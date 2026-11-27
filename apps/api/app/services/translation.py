"""CT2-based English->Dangme translation for the new stack.

Uses the int8 CTranslate2 checkpoint shipped in app/assets/best-ct2-int8.
Dangme output is model-generated; correctness must be reviewed by humans.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

MODEL_DIR = Path(__file__).resolve().parents[1] / "assets" / "best-ct2-int8"


class CT2TranslationService:
    def __init__(self, model_dir: Path = MODEL_DIR) -> None:
        self.model_dir = model_dir
        self._translator: Any = None
        self._src_sp: Any = None
        self._tgt_sp: Any = None

    @property
    def available(self) -> bool:
        return (self.model_dir / "model.bin").exists()

    def _load(self) -> None:
        if self._translator is not None:
            return
        import ctranslate2
        import sentencepiece as spm

        self._translator = ctranslate2.Translator(str(self.model_dir), compute_type="int8")
        self._src_sp = spm.SentencePieceProcessor(model_file=str(self.model_dir / "source.spm"))
        self._tgt_sp = spm.SentencePieceProcessor(model_file=str(self.model_dir / "target.spm"))

    def translate(self, text: str, direction: str = "en2dag") -> dict[str, str | None]:
        clean = (text or "").strip()
        if not clean:
            return {"translation": "", "provider": "none", "model_id": None}
        if direction != "en2dag":
            return {"translation": clean, "provider": "unsupported", "model_id": None}
        if not self.available:
            return {"translation": clean, "provider": "unavailable", "model_id": None}
        self._load()
        assert self._translator is not None
        assert self._src_sp is not None
        assert self._tgt_sp is not None
        pieces = self._src_sp.encode(clean, out_type=str) + ["</s>"]
        result = self._translator.translate_batch([pieces], beam_size=4, max_decoding_length=128)
        tokens = result[0].hypotheses[0]
        translation = self._tgt_sp.decode(tokens)
        return {
            "translation": translation,
            "provider": "ctranslate2",
            "model_id": str(self.model_dir),
        }


_service: CT2TranslationService | None = None


def get_translation_service() -> CT2TranslationService:
    global _service
    if _service is None:
        _service = CT2TranslationService()
    return _service
