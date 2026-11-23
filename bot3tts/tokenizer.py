"""
tokenizer.py — Tokenizer loading and management for Dangme NMT.

Strategy:
  • Use Helsinki-NLP/opus-mt-en-mul MarianTokenizer as base.
    This gives us multilingual subword vocabulary with good coverage
    of diacritics and special characters present in Dangme.
  • Fall back to training a custom SentencePiece BPE model if
    the pretrained tokenizer cannot be downloaded.
  • Save the tokenizer locally so training can resume offline.
"""

import os
import json
from typing import List, Optional, Tuple

import config
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)


def load_or_build_tokenizer(
    pairs_path: Optional[str] = None,
    force_rebuild: bool = False,
):
    """
    Load a MarianMT tokenizer from HuggingFace or from local cache.
    Falls back to custom SentencePiece if network unavailable.

    Args:
        pairs_path:    Path to cleaned_pairs.json (used if building custom SP).
        force_rebuild: Ignore cached tokenizer and rebuild.

    Returns:
        tokenizer object compatible with MarianMT.
    """
    local_path = config.TOKENIZER_DIR
    os.makedirs(local_path, exist_ok=True)

    # Check for previously saved tokenizer
    marker = os.path.join(local_path, "tokenizer_config.json")
    if os.path.exists(marker) and not force_rebuild:
        logger.info(f"Loading tokenizer from local cache: {local_path}")
        return _load_local_tokenizer(local_path)

    # Try HuggingFace
    try:
        tok = _load_hf_tokenizer(config.PRETRAINED_MODEL_NAME)
        tok.save_pretrained(local_path)
        logger.info(f"Tokenizer saved to: {local_path}")
        return tok
    except Exception as e:
        logger.warning(f"HuggingFace tokenizer download failed: {e}")
        logger.info("Falling back to custom SentencePiece tokenizer…")

    # Fall back to custom SP
    if pairs_path and os.path.exists(pairs_path):
        tok = _build_custom_sp_tokenizer(pairs_path, local_path)
        return tok

    raise RuntimeError(
        "Cannot load tokenizer: no network access and no pairs_path provided."
    )


def _load_hf_tokenizer(model_name: str):
    """Download and return a MarianTokenizer from HuggingFace Hub."""
    from transformers import MarianTokenizer
    logger.info(f"Downloading tokenizer: {model_name}")
    tok = MarianTokenizer.from_pretrained(model_name)
    logger.info(f"Tokenizer vocab size: {tok.vocab_size:,}")
    return tok


def _load_local_tokenizer(path: str):
    """Load a previously saved MarianTokenizer from disk."""
    from transformers import MarianTokenizer, AutoTokenizer
    try:
        tok = MarianTokenizer.from_pretrained(path)
    except Exception:
        tok = AutoTokenizer.from_pretrained(path)
    logger.info(f"Tokenizer loaded from disk | vocab={tok.vocab_size:,}")
    return tok


def _build_custom_sp_tokenizer(pairs_path: str, save_dir: str):
    """
    Train a SentencePiece BPE model on the Dangme+English corpus
    and wrap it in a HuggingFace-compatible tokenizer.

    This is the fallback when HuggingFace is not reachable.
    """
    import sentencepiece as spm
    from transformers import PreTrainedTokenizerFast
    from tokenizers import SentencePieceBPETokenizer

    logger.info("Building custom SentencePiece tokenizer from corpus…")

    # Collect all sentences
    with open(pairs_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    sentences: List[str] = []
    for split in ("train", "val", "test"):
        for item in data.get(split, []):
            sentences.append(item["en"])
            sentences.append(item["dag"])

    # Write to temp file for SP training
    corpus_path = os.path.join(save_dir, "corpus.txt")
    with open(corpus_path, "w", encoding="utf-8") as f:
        for s in sentences:
            f.write(s.strip() + "\n")

    # Train SP model
    sp_model_prefix = os.path.join(save_dir, "spm")
    spm.SentencePieceTrainer.train(
        input=corpus_path,
        model_prefix=sp_model_prefix,
        vocab_size=config.VOCAB_SIZE,
        character_coverage=config.CHARACTER_COVERAGE,
        model_type=config.SP_MODEL_TYPE,
        pad_id=0,
        unk_id=1,
        bos_id=2,
        eos_id=3,
        pad_piece="<pad>",
        unk_piece="<unk>",
        bos_piece="<s>",
        eos_piece="</s>",
        user_defined_symbols=[">>en<<", ">>dag<<"],
    )
    logger.info(f"SentencePiece model trained → {sp_model_prefix}.model")

    # Wrap in HuggingFace tokenizer
    hf_tok = SentencePieceBPETokenizer(
        vocab=f"{sp_model_prefix}.vocab",
        merges=None,  # SP BPE doesn't use separate merges file
    )

    # Save as PreTrainedTokenizerFast
    fast_tok = PreTrainedTokenizerFast(
        tokenizer_object=hf_tok,
        pad_token="<pad>",
        unk_token="<unk>",
        bos_token="<s>",
        eos_token="</s>",
    )
    fast_tok.save_pretrained(save_dir)

    # Also save the raw SP model path for reference
    with open(os.path.join(save_dir, "sp_model_path.txt"), "w") as f:
        f.write(f"{sp_model_prefix}.model\n")

    logger.info(f"Custom tokenizer saved → {save_dir}")
    return fast_tok


def describe_tokenizer(tokenizer) -> dict:
    """Return a summary dict about the tokenizer."""
    info = {
        "type":       type(tokenizer).__name__,
        "vocab_size": getattr(tokenizer, "vocab_size", "unknown"),
        "pad_token":  tokenizer.pad_token,
        "eos_token":  tokenizer.eos_token,
        "bos_token":  getattr(tokenizer, "bos_token", None),
    }
    logger.info(f"Tokenizer info: {info}")
    return info
