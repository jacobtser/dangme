"""
utils.py — Shared utility functions for the Dangme NMT project.
"""

import json
import os
import random
import time
from typing import Any, Dict, List, Optional

import numpy as np
import torch

import config
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)


def set_seed(seed: int = config.RANDOM_SEED) -> None:
    """Set all random seeds for reproducibility."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    os.environ["PYTHONHASHSEED"] = str(seed)
    logger.info(f"Random seed set to {seed}")


def ensure_dirs() -> None:
    """Create all required project directories."""
    dirs = [
        config.DATA_DIR,
        config.LOGS_DIR,
        config.REPORTS_DIR,
        config.CHECKPOINTS_DIR,
        config.TOKENIZER_DIR,
        config.MODEL_DIR,
        config.BEST_MODEL_DIR,
        config.LATEST_CKPT_DIR,
    ]
    for d in dirs:
        os.makedirs(d, exist_ok=True)
    logger.info("Project directories verified ✔")


def count_parameters(model) -> Dict[str, int]:
    """Return total and trainable parameter counts."""
    total     = sum(p.numel() for p in model.parameters())
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    return {"total": total, "trainable": trainable, "frozen": total - trainable}


def memory_stats() -> Dict[str, str]:
    """Return current CPU memory usage."""
    try:
        import psutil
        proc = psutil.Process(os.getpid())
        mem  = proc.memory_info()
        vm   = psutil.virtual_memory()
        return {
            "process_rss_mb": f"{mem.rss / 1e6:.1f}",
            "system_total_gb": f"{vm.total / 1e9:.1f}",
            "system_used_pct": f"{vm.percent}%",
            "system_avail_gb": f"{vm.available / 1e9:.1f}",
        }
    except ImportError:
        return {"note": "psutil not installed — install for memory stats"}


def build_word_file_map(audio_dir: str = None) -> dict:
    """Build a map of word -> audio filename from the audio directory."""
    if audio_dir is None:
        audio_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static", "audio_files")
    word_map = {}
    if os.path.exists(audio_dir):
        for f in os.listdir(audio_dir):
            if f.endswith('.wav'):
                word = os.path.splitext(f)[0].lower()
                word_map[word] = f
    return word_map

# Pre-built central word-to-file map for TTS
valid_word_file_map = build_word_file_map()

def load_json(path: str) -> Any:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(obj: Any, path: str, indent: int = 2) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=indent)


def format_time(seconds: float) -> str:
    """Format seconds into human-readable string."""
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    if h > 0:
        return f"{h}h {m:02d}m {s:02d}s"
    if m > 0:
        return f"{m}m {s:02d}s"
    return f"{s}s"


class Timer:
    """Simple context-manager timer."""

    def __init__(self, label: str = "") -> None:
        self.label = label
        self._start: float = 0.0

    def __enter__(self):
        self._start = time.time()
        return self

    def __exit__(self, *_):
        elapsed = time.time() - self._start
        logger.info(f"[{self.label}] elapsed: {format_time(elapsed)}")
        self.elapsed = elapsed

    @property
    def seconds(self) -> float:
        return time.time() - self._start


def print_config_summary() -> None:
    """Print a human-readable summary of the training configuration."""
    tc = config.TRAINING_CONFIG
    print("\n" + "=" * 55)
    print("  DANGME NMT — CONFIGURATION SUMMARY")
    print("=" * 55)
    print(f"  Model arch        {config.MODEL_ARCH}")
    print(f"  Pretrained model  {config.PRETRAINED_MODEL_NAME}")
    print(f"  Direction         en ↔ dag")
    print(f"  Tokenizer         {config.TOKENIZER_TYPE} (vocab={config.VOCAB_SIZE})")
    print(f"  Batch size        {tc.batch_size} × accum {tc.grad_accum_steps} = {tc.batch_size * tc.grad_accum_steps} eff.")
    print(f"  Epochs            {tc.num_epochs} (early stop patience={tc.early_stopping_patience})")
    print(f"  Learning rate     {tc.learning_rate}  (warmup={tc.warmup_ratio:.0%})")
    print(f"  Label smoothing   {tc.label_smoothing}")
    print(f"  Dropout           {tc.dropout}")
    print(f"  Beam search       {tc.num_beams} beams")
    print(f"  Curriculum LR     {tc.use_curriculum}")
    print(f"  Augmentation      {tc.use_augmentation} ({tc.augment_factor:.0%})")
    print(f"  Device            CPU")
    print("=" * 55 + "\n")
