"""
config.py — Central configuration for the Dangme ⇄ English NMT system.

All hyperparameters, paths, and training options are defined here.
Edit this file to tune the model without touching training code.
"""

import os
from dataclasses import dataclass, field
from typing import Optional

# ─────────────────────────────────────────────
# Paths
# ─────────────────────────────────────────────
BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
DATA_DIR    = os.path.join(BASE_DIR, "data")
LOGS_DIR    = os.path.join(BASE_DIR, "logs")
REPORTS_DIR = os.path.join(BASE_DIR, "reports")
CHECKPOINTS_DIR = os.path.join(BASE_DIR, "checkpoints")
TOKENIZER_DIR   = os.path.join(BASE_DIR, "tokenizer")
MODEL_DIR       = os.path.join(BASE_DIR, "model")

RAW_DATA_FILE  = os.path.join(DATA_DIR, "MODEL_TRAINER.json")
CLEAN_DATA_FILE = os.path.join(DATA_DIR, "cleaned_pairs.json")
AUGMENTED_DATA_FILE = os.path.join(DATA_DIR, "augmented_pairs.json")

BEST_MODEL_DIR   = os.path.join(CHECKPOINTS_DIR, "best")
LATEST_CKPT_DIR  = os.path.join(CHECKPOINTS_DIR, "latest")

# ─────────────────────────────────────────────
# Model Architecture
# ─────────────────────────────────────────────
# Options: "marian", "mbart", "nllb", "custom_transformer"
# For CPU + low-resource Dangme: "marian" (Helsinki-NLP/opus-mt-en-mul)
# is the fastest and best-suited option with proven multilingual transfer.
MODEL_ARCH = "marian"

# Helsinki-NLP Marian multilingual model — supports 150+ languages,
# transfers cross-lingual knowledge to Dangme even without Dangme in pretraining.
PRETRAINED_MODEL_NAME = "Helsinki-NLP/opus-mt-en-mul"
PRETRAINED_MODEL_REVERSE = "Helsinki-NLP/opus-mt-mul-en"

# Special language tokens for MarianMT
# >>dan<< is the closest available token (Danish), we use >>mul<< for multilingual
# For best results we use a special Dangme prefix token added to the vocab.
DANGME_LANG_TOKEN = ">>dag<<"   # Dangme ISO 639-3 code

# ─────────────────────────────────────────────
# Tokenizer Settings
# ─────────────────────────────────────────────
TOKENIZER_TYPE      = "sentencepiece"   # sentencepiece | bpe
VOCAB_SIZE          = 8000              # Small vocab for low-resource language
CHARACTER_COVERAGE  = 0.9999           # High coverage to handle diacritics
SP_MODEL_TYPE       = "bpe"            # unigram | bpe | char | word
SHARED_VOCAB        = True             # Share vocab between src and tgt

# ─────────────────────────────────────────────
# Data Splits
# ─────────────────────────────────────────────
TRAIN_RATIO = 0.85
VAL_RATIO   = 0.10
TEST_RATIO  = 0.05
RANDOM_SEED = 42

# ─────────────────────────────────────────────
# Training Hyperparameters
# ─────────────────────────────────────────────
@dataclass
class TrainingConfig:
    # Batch & sequence
    batch_size: int          = 8         # Small for CPU + 8GB RAM
    grad_accum_steps: int    = 4         # Effective batch = 32
    max_source_length: int   = 128
    max_target_length: int   = 128

    # Epochs & stopping
    num_epochs: int          = 60
    early_stopping_patience: int = 8
    min_epochs: int          = 10        # Don't stop before this

    # Optimizer
    # NOTE on learning rate: 1e-4 is still comfortably inside the safe
    # fine-tuning range for MarianMT (commonly 5e-5–3e-4). It converges
    # noticeably faster than 5e-5 without risking catastrophic forgetting
    # of the pretrained weights. Translation "excellence" is protected
    # independently of this value because:
    #   • gradient clipping (max_grad_norm) prevents any LR-driven blow-ups
    #   • label_smoothing + dropout keep regularization unchanged
    #   • the CheckpointManager only ever exports the checkpoint with the
    #     best validation BLEU/loss seen so far — a faster/noisier LR
    #     schedule can never make the *saved* model worse, only slower
    #     schedules make finding that best epoch take longer.
    learning_rate: float     = 1e-4
    weight_decay: float      = 0.01
    adam_epsilon: float      = 1e-8
    max_grad_norm: float     = 1.0       # Gradient clipping

    # Scheduler
    # Shorter warmup (was 0.1) reaches peak LR sooner, which is the main
    # lever for "speeding up" learning rate without changing its ceiling.
    warmup_ratio: float      = 0.06      # 6% of steps for warmup
    lr_scheduler: str        = "cosine_with_restarts"  # linear | cosine | cosine_with_restarts

    # Regularization
    label_smoothing: float   = 0.1
    dropout: float           = 0.3       # Higher dropout for low-resource

    # Evaluation
    eval_every_n_steps: int  = 100
    save_every_n_epochs: int = 2
    save_every_n_steps: int  = 200      # mid-epoch safety checkpoint (crash/kill resilience)
    generate_examples_every: int = 200   # Steps between translation examples

    # Mixed precision (CPU only = False)
    fp16: bool               = False
    bf16: bool               = False

    # Beam search
    num_beams: int           = 4
    length_penalty: float    = 1.0
    no_repeat_ngram_size: int = 3

    # Data augmentation
    use_augmentation: bool   = True
    augment_factor: float    = 0.3       # 30% augmented samples added

    # Curriculum learning
    use_curriculum: bool     = True      # Start with shorter sentences

    # Checkpoint
    resume_from_checkpoint: Optional[str] = None

TRAINING_CONFIG = TrainingConfig()

# ─────────────────────────────────────────────
# Preprocessing Thresholds
# ─────────────────────────────────────────────
MIN_TOKENS      = 1
MAX_TOKENS      = 120
MAX_LENGTH_RATIO = 4.0    # Max src/tgt length ratio — filters misaligned pairs

# ─────────────────────────────────────────────
# Logging
# ─────────────────────────────────────────────
LOG_LEVEL = "INFO"
LOG_FILE  = os.path.join(LOGS_DIR, "training.log")
TENSORBOARD_DIR = os.path.join(LOGS_DIR, "tensorboard")

# ─────────────────────────────────────────────
# Evaluation
# ─────────────────────────────────────────────
EVAL_METRICS = ["bleu", "chrf"]
TRANSLATION_EXAMPLES_N = 5   # How many examples to show per eval

# ─────────────────────────────────────────────
# Inference
# ─────────────────────────────────────────────
INFERENCE_BATCH_SIZE = 4
MAX_INFERENCE_LENGTH = 200

# ─────────────────────────────────────────────
# Web Interface
# ─────────────────────────────────────────────
WEB_HOST = "127.0.0.1"
WEB_PORT = 5000
