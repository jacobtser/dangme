"""
dataset.py — PyTorch Dataset classes for Dangme ⇄ English translation.

Supports:
  • MarianMT tokenizer-compatible encoding
  • Direction tokens (en→dag, dag→en)
  • Dynamic padding within batches
  • Efficient CPU memory use
"""

import json
import os
from typing import Dict, List, Optional, Tuple

import torch
from torch.utils.data import DataLoader, Dataset

import config
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)


class TranslationDataset(Dataset):
    """
    PyTorch Dataset that holds (source, target) sentence pairs and
    tokenizes them on-the-fly using a HuggingFace tokenizer.

    Args:
        pairs:      List of {"en": str, "dag": str} dicts.
        tokenizer:  HuggingFace tokenizer (MarianTokenizer or similar).
        direction:  "en2dag" or "dag2en".
        max_source_length: Max tokens for source sequence.
        max_target_length: Max tokens for target sequence.
    """

    def __init__(
        self,
        pairs: List[Dict[str, str]],
        tokenizer,
        direction: str = "en2dag",
        max_source_length: int = config.TRAINING_CONFIG.max_source_length,
        max_target_length: int  = config.TRAINING_CONFIG.max_target_length,
    ) -> None:
        self.pairs             = pairs
        self.tokenizer         = tokenizer
        self.direction         = direction
        self.max_source_length = max_source_length
        self.max_target_length = max_target_length

        if direction not in ("en2dag", "dag2en"):
            raise ValueError(f"direction must be 'en2dag' or 'dag2en', got: {direction!r}")

        logger.info(
            f"TranslationDataset: {len(pairs):,} pairs | direction={direction} | "
            f"max_src={max_source_length} | max_tgt={max_target_length}"
        )

    def __len__(self) -> int:
        return len(self.pairs)

    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        item = self.pairs[idx]
        en   = item["en"]
        dag  = item["dag"]

        if self.direction == "en2dag":
            source = en
            target = dag
        else:
            source = dag
            target = en

        # Tokenize source
        source_enc = self.tokenizer(
            source,
            max_length=self.max_source_length,
            padding="max_length",
            truncation=True,
            return_tensors="pt",
        )

        # Tokenize target (labels) — use text_target= (modern API, no deprecation warning)
        try:
            target_enc = self.tokenizer(
                text_target=target,
                max_length=self.max_target_length,
                padding="max_length",
                truncation=True,
                return_tensors="pt",
            )
        except TypeError:
            target_enc = self.tokenizer(
                target,
                max_length=self.max_target_length,
                padding="max_length",
                truncation=True,
                return_tensors="pt",
            )

        # Replace padding token id with -100 so it's ignored in loss
        labels = target_enc["input_ids"].squeeze(0).clone()
        labels[labels == self.tokenizer.pad_token_id] = -100

        return {
            "input_ids":      source_enc["input_ids"].squeeze(0),
            "attention_mask": source_enc["attention_mask"].squeeze(0),
            "labels":         labels,
        }


class TranslationDatasetSimple(Dataset):
    """
    Simplified dataset that stores pre-tokenized tensors in memory.
    Faster for small datasets (< 50k pairs) — avoids repeated tokenization.
    """

    def __init__(
        self,
        pairs: List[Dict[str, str]],
        tokenizer,
        direction: str = "en2dag",
        max_source_length: int = config.TRAINING_CONFIG.max_source_length,
        max_target_length: int  = config.TRAINING_CONFIG.max_target_length,
    ) -> None:
        self.direction  = direction
        self.tokenizer  = tokenizer
        self.samples    = []

        logger.info(f"Pre-tokenizing {len(pairs):,} pairs for direction={direction}…")

        src_texts: List[str] = []
        tgt_texts: List[str] = []

        for item in pairs:
            if direction == "en2dag":
                src_texts.append(item["en"])
                tgt_texts.append(item["dag"])
            else:
                src_texts.append(item["dag"])
                tgt_texts.append(item["en"])

        # Batch tokenize source
        src_enc = tokenizer(
            src_texts,
            max_length=max_source_length,
            padding="max_length",
            truncation=True,
            return_tensors="pt",
        )

        # Batch tokenize target
        # Use text_target= (modern API) — avoids the deprecated as_target_tokenizer warning
        try:
            tgt_enc = tokenizer(
                text_target=tgt_texts,
                max_length=max_target_length,
                padding="max_length",
                truncation=True,
                return_tensors="pt",
            )
        except TypeError:
            # Older transformers versions that don't support text_target=
            tgt_enc = tokenizer(
                tgt_texts,
                max_length=max_target_length,
                padding="max_length",
                truncation=True,
                return_tensors="pt",
            )

        labels = tgt_enc["input_ids"].clone()
        labels[labels == tokenizer.pad_token_id] = -100

        self.input_ids      = src_enc["input_ids"]
        self.attention_mask = src_enc["attention_mask"]
        self.labels         = labels

        logger.info("Pre-tokenization complete ✔")

    def __len__(self) -> int:
        return self.input_ids.size(0)

    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        return {
            "input_ids":      self.input_ids[idx],
            "attention_mask": self.attention_mask[idx],
            "labels":         self.labels[idx],
        }


def load_splits(path: str) -> Tuple[List, List, List]:
    """Load train/val/test splits from the cleaned JSON file."""
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data["train"], data["val"], data["test"]


def build_dataloaders(
    tokenizer,
    direction: str = "en2dag",
    batch_size: int = config.TRAINING_CONFIG.batch_size,
) -> Tuple[DataLoader, DataLoader, DataLoader]:
    """
    Build train / val / test DataLoaders from the cleaned data file.

    Returns:
        (train_loader, val_loader, test_loader)
    """
    train_pairs, val_pairs, test_pairs = load_splits(config.CLEAN_DATA_FILE)

    train_ds = TranslationDatasetSimple(train_pairs, tokenizer, direction)
    val_ds   = TranslationDatasetSimple(val_pairs,   tokenizer, direction)
    test_ds  = TranslationDatasetSimple(test_pairs,  tokenizer, direction)

    train_loader = DataLoader(
        train_ds,
        batch_size=batch_size,
        shuffle=True,
        num_workers=0,    # CPU, no multiprocessing to save RAM
        pin_memory=False,
    )
    val_loader = DataLoader(
        val_ds,
        batch_size=batch_size * 2,
        shuffle=False,
        num_workers=0,
    )
    test_loader = DataLoader(
        test_ds,
        batch_size=batch_size * 2,
        shuffle=False,
        num_workers=0,
    )

    logger.info(
        f"DataLoaders ready | "
        f"Train={len(train_ds):,} | Val={len(val_ds):,} | Test={len(test_ds):,} | "
        f"Batch={batch_size}"
    )
    return train_loader, val_loader, test_loader
