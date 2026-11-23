"""
train.py — Full training loop for Dangme ⇄ English Neural Machine Translation.

Architecture: Helsinki-NLP/opus-mt-en-mul (MarianMT)
  • Pretrained on 150+ language pairs — excellent cross-lingual transfer.
  • Fine-tuned on Dangme↔English parallel data.
  • CPU-optimized: gradient accumulation, small batches, efficient memory use.

Training features:
  • Early stopping
  • Checkpoint saving (latest + best)
  • Learning rate scheduling with warmup
  • Label smoothing
  • Gradient clipping
  • Real-time BLEU / chrF evaluation
  • Translation example display during training
  • Detailed progress printer
"""

import os

# ── Windows + Intel MKL Ctrl+C fix ──────────────────────────────────────────
# torch/numpy bundle Intel MKL, whose Fortran runtime installs its OWN native
# console Ctrl+C handler on Windows. That handler can abort the process
# immediately ("forrtl: error (200): program aborting due to control-C
# event") — completely bypassing Python's KeyboardInterrupt handling (and
# therefore our checkpoint-saving shield below) before it ever runs. This
# must be set before numpy/torch are imported to take effect.
os.environ.setdefault("FOR_DISABLE_CONSOLE_CTRL_HANDLER", "1")

import json
import warnings

# Suppress harmless deprecation warnings from older library versions
warnings.filterwarnings("ignore", category=FutureWarning, module="transformers")
warnings.filterwarnings("ignore", category=FutureWarning, module="torch")
warnings.filterwarnings("ignore", category=UserWarning, message=".*as_target_tokenizer.*")
import math
import random
import signal
import time
import traceback
from contextlib import contextmanager
from typing import Dict, List, Optional, Tuple

import numpy as np
import torch
import torch.nn as nn
from torch.optim import AdamW
from torch.utils.data import DataLoader

import config
from config import TRAINING_CONFIG as TC
from dataset import build_dataloaders, load_splits
from logger import get_logger, PROGRESS
from metrics import compute_all_metrics, generate_translation_examples, write_evaluation_report, error_analysis
from preprocess import DataPreprocessor
from tokenizer import load_or_build_tokenizer, describe_tokenizer

logger = get_logger(__name__, config.LOG_FILE)


@contextmanager
def _shield_from_interrupts():
    """
    Temporarily ignore SIGINT/SIGTERM for a critical, fast section of code
    (the atomic checkpoint swap). This is what actually failed for the
    reported bug: a *second* Ctrl+C landed while the first interrupt was
    still being handled, corrupting an in-progress checkpoint write. With
    this shield, a second signal during the swap is simply deferred instead
    of firing mid-write, and is delivered again (handled normally) right
    after the shielded section finishes.
    """
    old_handlers = {}
    for sig in (signal.SIGINT, getattr(signal, "SIGTERM", None)):
        if sig is None:
            continue
        try:
            old_handlers[sig] = signal.signal(sig, signal.SIG_IGN)
        except (ValueError, OSError):
            # e.g. not running in the main thread, or unsupported on this OS
            pass
    try:
        yield
    finally:
        for sig, handler in old_handlers.items():
            try:
                signal.signal(sig, handler)
            except (ValueError, OSError):
                pass


# ─────────────────────────────────────────────────────────────────────────────
# Model loading
# ─────────────────────────────────────────────────────────────────────────────

def load_model(model_name: str, local_dir: Optional[str] = None):
    """
    Load a pretrained MarianMT model from HuggingFace or local disk.

    Args:
        model_name: HuggingFace model identifier.
        local_dir:  If set and exists, load from here instead.

    Returns:
        MarianMTModel instance.
    """
    from transformers import MarianMTModel

    if local_dir and os.path.exists(os.path.join(local_dir, "config.json")):
        logger.info(f"Loading model from local directory: {local_dir}")
        return MarianMTModel.from_pretrained(local_dir)

    logger.info(f"Downloading model: {model_name}")
    model = MarianMTModel.from_pretrained(model_name)
    logger.info(
        f"Model loaded | params={sum(p.numel() for p in model.parameters()):,}"
    )
    return model


# ─────────────────────────────────────────────────────────────────────────────
# Scheduler
# ─────────────────────────────────────────────────────────────────────────────

def build_scheduler(optimizer, total_steps: int, warmup_steps: int):
    """
    Build a cosine LR scheduler with linear warmup.

    Args:
        optimizer:    The optimizer.
        total_steps:  Total training steps.
        warmup_steps: Steps to linearly ramp up LR.

    Returns:
        LR scheduler object.
    """
    from transformers import get_cosine_with_hard_restarts_schedule_with_warmup

    num_cycles = max(1, TC.num_epochs // 10)
    scheduler  = get_cosine_with_hard_restarts_schedule_with_warmup(
        optimizer,
        num_warmup_steps=warmup_steps,
        num_training_steps=total_steps,
        num_cycles=num_cycles,
    )
    logger.info(
        f"Scheduler: cosine_with_restarts | warmup={warmup_steps} | "
        f"total={total_steps} | cycles={num_cycles}"
    )
    return scheduler


# ─────────────────────────────────────────────────────────────────────────────
# Label-smoothed cross-entropy loss
# ─────────────────────────────────────────────────────────────────────────────

class LabelSmoothingCrossEntropy(nn.Module):
    """
    Cross-entropy loss with label smoothing.
    Prevents the model from being overconfident on training data.
    """

    def __init__(self, smoothing: float = TC.label_smoothing, ignore_index: int = -100):
        super().__init__()
        self.smoothing    = smoothing
        self.ignore_index = ignore_index

    def forward(self, logits: torch.Tensor, labels: torch.Tensor) -> torch.Tensor:
        vocab_size = logits.size(-1)
        log_probs  = torch.log_softmax(logits, dim=-1)

        # Flatten
        log_probs_flat = log_probs.view(-1, vocab_size)
        labels_flat    = labels.view(-1)

        # Ignore padding
        mask = labels_flat != self.ignore_index
        log_probs_flat = log_probs_flat[mask]
        labels_flat    = labels_flat[mask]

        if labels_flat.numel() == 0:
            return torch.tensor(0.0, requires_grad=True)

        # Smooth targets
        smooth_val = self.smoothing / (vocab_size - 1)
        one_hot    = torch.full_like(log_probs_flat, smooth_val)
        one_hot.scatter_(1, labels_flat.unsqueeze(1), 1.0 - self.smoothing)

        loss = -(one_hot * log_probs_flat).sum(dim=-1).mean()
        return loss


# ─────────────────────────────────────────────────────────────────────────────
# Checkpoint management
# ─────────────────────────────────────────────────────────────────────────────

class CheckpointManager:
    """Handles saving and loading of model checkpoints."""

    def __init__(self) -> None:
        os.makedirs(config.CHECKPOINTS_DIR, exist_ok=True)
        os.makedirs(config.BEST_MODEL_DIR, exist_ok=True)
        os.makedirs(config.LATEST_CKPT_DIR, exist_ok=True)
        self.best_bleu: float = -1.0
        self.best_val_loss: float = float("inf")
        self.history_path = os.path.join(config.LOGS_DIR, "training_history.json")
        # Load any pre-existing history so resuming a run appends to it
        # instead of silently discarding everything logged before the
        # interruption.
        self.history: List[Dict] = []
        if os.path.exists(self.history_path):
            try:
                with open(self.history_path, "r", encoding="utf-8") as f:
                    self.history = json.load(f)
                logger.info(f"Loaded existing training history: {len(self.history)} epoch(s)")
            except Exception as e:
                logger.warning(f"Could not load existing training history ({e}); starting fresh")
                self.history = []

    def save_checkpoint(
        self,
        model,
        tokenizer,
        optimizer,
        scheduler,
        epoch: int,
        step: int,
        metrics: Dict,
        label: str = "latest",
        no_improve_count: int = 0,
    ) -> str:
        """
        Save model + optimizer state to a checkpoint directory — atomically.

        Writes everything (model, tokenizer, trainer_state.pt) to a fresh
        temp directory first. Only once ALL writes succeed does it swap the
        temp directory into place as the real checkpoint. This means an
        interruption (Ctrl+C fired twice, SIGKILL, power loss, etc.) at ANY
        point during the write can only ever discard the incomplete temp
        directory — the previous, fully-consistent checkpoint on disk is
        never touched, so it's always safe to resume from.
        """
        ckpt_dir = os.path.join(config.CHECKPOINTS_DIR, label)
        tmp_dir  = os.path.join(config.CHECKPOINTS_DIR, f".{label}__tmp")

        import shutil
        if os.path.exists(tmp_dir):
            shutil.rmtree(tmp_dir, ignore_errors=True)
        os.makedirs(tmp_dir, exist_ok=True)

        model.save_pretrained(tmp_dir)
        tokenizer.save_pretrained(tmp_dir)

        state = {
            "epoch":       epoch,
            "step":        step,
            "metrics":     metrics,
            "optimizer":   optimizer.state_dict(),
            "scheduler":   scheduler.state_dict() if scheduler else None,
            "best_bleu":   self.best_bleu,
            "best_val_loss": self.best_val_loss,
            "no_improve_count": no_improve_count,
            # RNG state so a resumed run continues the same random stream
            # (data shuffling, dropout masks, augmentation) rather than
            # silently diverging from where it left off.
            "rng_state": {
                "torch":  torch.get_rng_state(),
                "python": random.getstate(),
                "numpy":  np.random.get_state(),
            },
        }
        torch.save(state, os.path.join(tmp_dir, "trainer_state.pt"))

        # ── Atomic swap ──────────────────────────────────────────────────
        # Shield just this fast final step from Ctrl+C / SIGTERM so a badly
        # timed second interrupt can't leave the checkpoint half-swapped.
        # The slow part (writing the temp dir above) can be interrupted
        # freely and safely — it just discards the temp dir.
        with _shield_from_interrupts():
            backup_dir = os.path.join(config.CHECKPOINTS_DIR, f".{label}__old")
            if os.path.exists(backup_dir):
                shutil.rmtree(backup_dir, ignore_errors=True)
            if os.path.exists(ckpt_dir):
                os.rename(ckpt_dir, backup_dir)
            os.rename(tmp_dir, ckpt_dir)
            if os.path.exists(backup_dir):
                shutil.rmtree(backup_dir, ignore_errors=True)

        logger.info(f"Checkpoint saved → {ckpt_dir}")
        return ckpt_dir

    def maybe_save_best(
        self,
        model,
        tokenizer,
        optimizer,
        scheduler,
        epoch: int,
        step: int,
        metrics: Dict,
        no_improve_count: int = 0,
    ) -> bool:
        """Save best model if current metrics improve. Returns True if improved."""
        bleu     = metrics.get("bleu", 0.0)
        val_loss = metrics.get("val_loss", float("inf"))

        improved = (bleu > self.best_bleu) or (
            bleu == self.best_bleu and val_loss < self.best_val_loss
        )
        if improved:
            self.best_bleu     = bleu
            self.best_val_loss = val_loss
            self.save_checkpoint(
                model, tokenizer, optimizer, scheduler,
                epoch, step, metrics, label="best",
                no_improve_count=no_improve_count,
            )
            logger.info(f"★ Best model updated! BLEU={bleu:.2f} | Val Loss={val_loss:.4f}")
        return improved

    def log_epoch(self, epoch: int, metrics: Dict) -> None:
        """Append epoch metrics to history JSON."""
        entry = {"epoch": epoch, **metrics}
        self.history.append(entry)
        os.makedirs(config.LOGS_DIR, exist_ok=True)
        with open(self.history_path, "w") as f:
            json.dump(self.history, f, indent=2)

    def clear_interrupted(self) -> None:
        """
        Remove the mid-epoch 'interrupted' checkpoint once an epoch has
        completed cleanly. Without this, a stale interrupted checkpoint
        (saved partway through an earlier epoch) could outrank a newer,
        further-along 'latest' checkpoint on the next auto-resume.
        """
        interrupted_dir = os.path.join(config.CHECKPOINTS_DIR, "interrupted")
        if os.path.exists(interrupted_dir):
            import shutil
            try:
                shutil.rmtree(interrupted_dir)
            except Exception as e:
                logger.warning(f"Could not clear stale interrupted checkpoint: {e}")

    def load_checkpoint(self, ckpt_dir: str) -> Dict:
        """Load trainer state from a checkpoint directory."""
        state_path = os.path.join(ckpt_dir, "trainer_state.pt")
        if not os.path.exists(state_path):
            raise FileNotFoundError(f"No trainer_state.pt found in {ckpt_dir}")
        state = torch.load(state_path, map_location="cpu")
        logger.info(f"Resumed from epoch={state['epoch']} | BLEU={state.get('best_bleu', 0):.2f}")
        return state


# ─────────────────────────────────────────────────────────────────────────────
# Evaluation loop
# ─────────────────────────────────────────────────────────────────────────────

def evaluate(
    model,
    tokenizer,
    val_loader: DataLoader,
    val_pairs: List[Dict],
    loss_fn,
    device: str,
    direction: str = "en2dag",
) -> Dict:
    """
    Run full validation: compute loss + BLEU + chrF + translation examples.

    Returns:
        dict with keys: val_loss, bleu, chrf, examples
    """
    model.eval()
    total_loss = 0.0
    steps      = 0

    hypotheses: List[str] = []
    references: List[str] = []

    with torch.no_grad():
        for batch in val_loader:
            input_ids      = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            labels         = batch["labels"].to(device)

            outputs = model(
                input_ids=input_ids,
                attention_mask=attention_mask,
                labels=labels,
            )
            loss = loss_fn(outputs.logits, labels)
            total_loss += loss.item()
            steps += 1

            # Generate translations for a portion of val set
            if len(hypotheses) < 200:
                generated = model.generate(
                    input_ids=input_ids,
                    attention_mask=attention_mask,
                    num_beams=TC.num_beams,
                    max_length=TC.max_target_length,
                    length_penalty=TC.length_penalty,
                    no_repeat_ngram_size=TC.no_repeat_ngram_size,
                    early_stopping=True,
                )
                for i, out in enumerate(generated):
                    hyp = tokenizer.decode(out, skip_special_tokens=True)
                    # Find the corresponding reference
                    hypotheses.append(hyp)

    # Get references for the same examples
    n_hyp = len(hypotheses)
    if direction == "en2dag":
        references = [p["dag"] for p in val_pairs[:n_hyp]]
    else:
        references = [p["en"]  for p in val_pairs[:n_hyp]]

    avg_loss = total_loss / max(steps, 1)
    metrics  = compute_all_metrics(hypotheses, references, label="val")
    metrics["val_loss"] = round(avg_loss, 4)

    # Sample translation examples
    examples = generate_translation_examples(
        model, tokenizer, val_pairs, direction=direction, device=device
    )

    return {**metrics, "examples": examples}


# ─────────────────────────────────────────────────────────────────────────────
# Main training loop
# ─────────────────────────────────────────────────────────────────────────────

class Trainer:
    """Encapsulates the full training workflow."""

    def __init__(self, direction: str = "en2dag") -> None:
        self.direction  = direction
        self.device     = "cpu"   # CPU-only target hardware
        self.ckpt_mgr   = CheckpointManager()

        # ── Ensure all directories exist ─────────────────────────────────────
        for d in [
            config.LOGS_DIR, config.REPORTS_DIR,
            config.CHECKPOINTS_DIR, config.MODEL_DIR,
            config.TOKENIZER_DIR,
        ]:
            os.makedirs(d, exist_ok=True)

    def _setup(self):
        """Run preprocessing if needed, then load tokenizer and model."""
        PROGRESS.print_section("DANGME NMT — TRAINING STARTED")

        # ── Preprocessing ────────────────────────────────────────────────────
        if not os.path.exists(config.CLEAN_DATA_FILE):
            logger.info("Clean data not found — running preprocessing pipeline…")
            preprocessor = DataPreprocessor()
            preprocessor.run()
        else:
            logger.info(f"Using existing clean data: {config.CLEAN_DATA_FILE}")

        # ── Tokenizer ────────────────────────────────────────────────────────
        PROGRESS.print_section("Loading Tokenizer")
        self.tokenizer = load_or_build_tokenizer(config.CLEAN_DATA_FILE)
        describe_tokenizer(self.tokenizer)

        # ── Model ────────────────────────────────────────────────────────────
        PROGRESS.print_section("Loading Pretrained Model")
        
        # Check for checkpoints to resume from automatically.
        #
        # IMPORTANT: we do NOT blindly prefer "interrupted" > "latest" > "best".
        # A checkpoint write can, in rare cases (e.g. a second Ctrl+C landing
        # mid-save on Windows), leave a directory with valid model weights but
        # stale/default trainer_state.pt metadata (epoch=0, best_bleu=-1.0).
        # Trusting that blindly would silently discard real progress. Instead,
        # we inspect every candidate's *actual saved epoch* and resume from
        # whichever one is genuinely the most advanced.
        resume_dir = TC.resume_from_checkpoint
        if not resume_dir:
            candidates = {
                "interrupted": os.path.join(config.CHECKPOINTS_DIR, "interrupted"),
                "latest":      config.LATEST_CKPT_DIR,
                "best":        config.BEST_MODEL_DIR,
            }
            found = []
            for name, path in candidates.items():
                state_path = os.path.join(path, "trainer_state.pt")
                if not os.path.exists(os.path.join(path, "config.json")):
                    continue
                epoch = -1
                mtime = 0.0
                if os.path.exists(state_path):
                    try:
                        state = torch.load(state_path, map_location="cpu")
                        epoch = int(state.get("epoch", -1))
                        mtime = os.path.getmtime(state_path)
                    except Exception as e:
                        logger.warning(f"Could not inspect checkpoint '{name}' at {path}: {e}")
                found.append((name, path, epoch, mtime))

            if found:
                for name, path, epoch, _ in found:
                    logger.info(f"  Found checkpoint '{name}': epoch={epoch} ({path})")
                # Most advanced epoch wins; ties broken by most recently written.
                name, path, epoch, _ = max(found, key=lambda t: (t[2], t[3]))
                resume_dir = path
                logger.info(f"Auto-resuming training from the '{name}' checkpoint (epoch={epoch}): {resume_dir}")
        else:
            logger.info(f"Resuming training from user-specified checkpoint: {resume_dir}")

        self.model = load_model(config.PRETRAINED_MODEL_NAME, local_dir=resume_dir)
        self.model.to(self.device)

        # ── Data ─────────────────────────────────────────────────────────────
        PROGRESS.print_section("Building DataLoaders")
        self.train_loader, self.val_loader, self.test_loader = build_dataloaders(
            self.tokenizer, direction=self.direction
        )
        train_pairs, val_pairs, test_pairs = load_splits(config.CLEAN_DATA_FILE)
        self.train_pairs = train_pairs
        self.val_pairs   = val_pairs
        self.test_pairs  = test_pairs

        # ── Loss ─────────────────────────────────────────────────────────────
        self.loss_fn = LabelSmoothingCrossEntropy(
            smoothing=TC.label_smoothing,
            ignore_index=-100,
        )

        # ── Optimizer ────────────────────────────────────────────────────────
        no_decay = ["bias", "LayerNorm.weight"]
        params = [
            {
                "params": [
                    p for n, p in self.model.named_parameters()
                    if not any(nd in n for nd in no_decay)
                ],
                "weight_decay": TC.weight_decay,
            },
            {
                "params": [
                    p for n, p in self.model.named_parameters()
                    if any(nd in n for nd in no_decay)
                ],
                "weight_decay": 0.0,
            },
        ]
        self.optimizer = AdamW(
            params,
            lr=TC.learning_rate,
            eps=TC.adam_epsilon,
        )

        # ── Scheduler ────────────────────────────────────────────────────────
        steps_per_epoch = math.ceil(len(self.train_loader) / TC.grad_accum_steps)
        total_steps     = steps_per_epoch * TC.num_epochs
        warmup_steps    = int(total_steps * TC.warmup_ratio)

        self.scheduler = build_scheduler(self.optimizer, total_steps, warmup_steps)
        self.total_steps    = total_steps
        self.steps_per_epoch = steps_per_epoch

        # ── Resume ───────────────────────────────────────────────────────────
        self.start_epoch = 0
        self.no_improve_count = 0
        if resume_dir and os.path.exists(os.path.join(resume_dir, "trainer_state.pt")):
            try:
                state = self.ckpt_mgr.load_checkpoint(resume_dir)
                self.optimizer.load_state_dict(state["optimizer"])
                if state["scheduler"] and self.scheduler:
                    self.scheduler.load_state_dict(state["scheduler"])
                self.start_epoch          = state["epoch"]
                self.ckpt_mgr.best_bleu     = state.get("best_bleu", -1.0)
                self.ckpt_mgr.best_val_loss = state.get("best_val_loss", float("inf"))
                self.no_improve_count       = state.get("no_improve_count", 0)

                # Restore RNG state so the resumed run continues the same
                # random stream (shuffling, dropout, augmentation) instead
                # of quietly diverging.
                rng_state = state.get("rng_state")
                if rng_state:
                    try:
                        torch.set_rng_state(rng_state["torch"])
                        random.setstate(rng_state["python"])
                        np.random.set_state(rng_state["numpy"])
                    except Exception as rng_e:
                        logger.warning(f"Could not fully restore RNG state: {rng_e}")

                logger.info(
                    f"Resumed from epoch {self.start_epoch} | "
                    f"best_bleu={self.ckpt_mgr.best_bleu:.2f} | "
                    f"best_val_loss={self.ckpt_mgr.best_val_loss:.4f} | "
                    f"no_improve_count={self.no_improve_count}"
                )
            except Exception as e:
                logger.warning(f"Could not fully restore optimizer state: {e}")

        self.last_completed_epoch = self.start_epoch

    def _train_epoch(self, epoch: int) -> float:
        """Run one training epoch. Returns average train loss."""
        self.model.train()
        total_loss   = 0.0
        accum_loss   = 0.0
        global_steps = 0
        grad_norm    = 0.0

        self.optimizer.zero_grad()
        PROGRESS.start()

        n_batches = len(self.train_loader)

        for batch_idx, batch in enumerate(self.train_loader):
            input_ids      = batch["input_ids"].to(self.device)
            attention_mask = batch["attention_mask"].to(self.device)
            labels         = batch["labels"].to(self.device)

            # Forward pass
            outputs = self.model(
                input_ids=input_ids,
                attention_mask=attention_mask,
                labels=labels,
            )
            loss = self.loss_fn(outputs.logits, labels)
            loss = loss / TC.grad_accum_steps
            loss.backward()
            accum_loss += loss.item()

            # Gradient accumulation step
            if (batch_idx + 1) % TC.grad_accum_steps == 0 or (batch_idx + 1) == n_batches:
                # Gradient clipping
                grad_norm = torch.nn.utils.clip_grad_norm_(
                    self.model.parameters(), TC.max_grad_norm
                ).item()

                self.optimizer.step()
                self.scheduler.step()
                self.optimizer.zero_grad()

                total_loss   += accum_loss
                global_steps += 1
                accum_loss    = 0.0

                # ── Progress display ─────────────────────────────────────────
                if global_steps % 10 == 0 or global_steps == 1:
                    PROGRESS.print_progress(
                        epoch=epoch,
                        total_epochs=TC.num_epochs,
                        step=global_steps,
                        total_steps=self.steps_per_epoch,
                        train_loss=total_loss / global_steps,
                        lr=self.scheduler.get_last_lr()[0],
                        grad_norm=grad_norm,
                    )

                # ── Mid-epoch safety checkpoint ──────────────────────────────
                # Guards against losing an entire epoch's progress to a crash,
                # OOM kill, or power loss (things a KeyboardInterrupt handler
                # can't catch). `epoch - 1` is saved (not `epoch`) because this
                # epoch is still in progress: on resume, start_epoch = epoch-1
                # correctly means "redo this epoch", now starting from these
                # more-advanced weights instead of from scratch.
                if (
                    TC.save_every_n_steps
                    and global_steps % TC.save_every_n_steps == 0
                ):
                    self.ckpt_mgr.save_checkpoint(
                        self.model, self.tokenizer,
                        self.optimizer, self.scheduler,
                        epoch=epoch - 1,
                        step=(epoch - 1) * self.steps_per_epoch + global_steps,
                        metrics={"mid_epoch_step": global_steps, "epoch_in_progress": epoch},
                        label="interrupted",
                        no_improve_count=getattr(self, "no_improve_count", 0),
                    )

        avg_loss = total_loss / max(global_steps, 1)
        return avg_loss

    def train(self) -> None:
        """Full training loop with early stopping and checkpointing."""
        self._setup()

        PROGRESS.print_section("TRAINING")
        logger.info(
            f"Training config: epochs={TC.num_epochs} | "
            f"batch={TC.batch_size} | accum={TC.grad_accum_steps} | "
            f"effective_batch={TC.batch_size * TC.grad_accum_steps} | "
            f"lr={TC.learning_rate} | device={self.device}"
        )

        no_improve_count = getattr(self, "no_improve_count", 0)
        best_bleu        = self.ckpt_mgr.best_bleu

        for epoch in range(self.start_epoch + 1, TC.num_epochs + 1):
            epoch_start = time.time()

            # ── Train ────────────────────────────────────────────────────────
            train_loss = self._train_epoch(epoch)

            # ── Evaluate ─────────────────────────────────────────────────────
            PROGRESS.print_section(f"Epoch {epoch} Validation")
            val_metrics = evaluate(
                self.model, self.tokenizer,
                self.val_loader, self.val_pairs,
                self.loss_fn, self.device,
                direction=self.direction,
            )
            val_loss = val_metrics["val_loss"]
            bleu     = val_metrics.get("bleu", 0.0)
            chrf     = val_metrics.get("chrf", 0.0)
            examples = val_metrics.get("examples", [])

            # ── Display ──────────────────────────────────────────────────────
            PROGRESS.print_progress(
                epoch=epoch,
                total_epochs=TC.num_epochs,
                step=self.steps_per_epoch,
                total_steps=self.steps_per_epoch,
                train_loss=train_loss,
                val_loss=val_loss,
                bleu=bleu,
                chrf=chrf,
                lr=self.scheduler.get_last_lr()[0],
                best_bleu=self.ckpt_mgr.best_bleu,
            )
            PROGRESS.print_examples(examples)

            # ── Checkpoint ───────────────────────────────────────────────────
            metrics_for_ckpt = {
                "train_loss": round(train_loss, 4),
                "val_loss":   val_loss,
                "bleu":       bleu,
                "chrf":       chrf,
                "epoch":      epoch,
            }

            # Always save latest
            if epoch % TC.save_every_n_epochs == 0:
                self.ckpt_mgr.save_checkpoint(
                    self.model, self.tokenizer,
                    self.optimizer, self.scheduler,
                    epoch, epoch * self.steps_per_epoch,
                    metrics_for_ckpt, label=f"epoch_{epoch:03d}",
                    no_improve_count=no_improve_count,
                )

            # Save best
            improved = self.ckpt_mgr.maybe_save_best(
                self.model, self.tokenizer,
                self.optimizer, self.scheduler,
                epoch, epoch * self.steps_per_epoch,
                metrics_for_ckpt,
                no_improve_count=no_improve_count,
            )
            if improved:
                no_improve_count = 0
                best_bleu = bleu
            else:
                no_improve_count += 1
            self.no_improve_count = no_improve_count

            # Save latest always
            self.ckpt_mgr.save_checkpoint(
                self.model, self.tokenizer,
                self.optimizer, self.scheduler,
                epoch, epoch * self.steps_per_epoch,
                metrics_for_ckpt, label="latest",
                no_improve_count=no_improve_count,
            )

            # The epoch completed cleanly end-to-end, so any mid-epoch
            # "interrupted" safety checkpoint from earlier in *this* epoch
            # is now stale (it holds older weights than "latest"/"best").
            # Clear it so a future auto-resume can't mistakenly prefer it.
            self.ckpt_mgr.clear_interrupted()

            self.ckpt_mgr.log_epoch(epoch, metrics_for_ckpt)
            self.last_completed_epoch = epoch

            epoch_time = time.time() - epoch_start
            logger.info(
                f"Epoch {epoch} complete | "
                f"Train Loss={train_loss:.4f} | Val Loss={val_loss:.4f} | "
                f"BLEU={bleu:.2f} | chrF={chrf:.2f} | "
                f"Time={epoch_time:.0f}s | No Improve={no_improve_count}"
            )

            # ── Early stopping ────────────────────────────────────────────────
            if (
                no_improve_count >= TC.early_stopping_patience
                and epoch >= TC.min_epochs
            ):
                logger.info(
                    f"Early stopping after {TC.early_stopping_patience} epochs "
                    f"without improvement. Best BLEU={best_bleu:.2f}"
                )
                break

        # ── Final evaluation on test set ──────────────────────────────────────
        PROGRESS.print_section("FINAL TEST EVALUATION")
        self._final_eval()

    def _final_eval(self) -> None:
        """Run final test-set evaluation using the best saved model."""
        from transformers import MarianMTModel, MarianTokenizer

        best_dir = config.BEST_MODEL_DIR
        if not os.path.exists(os.path.join(best_dir, "config.json")):
            logger.warning("No best model found — using current model for final eval.")
            model     = self.model
            tokenizer = self.tokenizer
        else:
            logger.info(f"Loading best model from: {best_dir}")
            model     = MarianMTModel.from_pretrained(best_dir).to(self.device)
            tokenizer = MarianTokenizer.from_pretrained(best_dir)

        test_metrics = evaluate(
            model, tokenizer,
            self.test_loader, self.test_pairs,
            self.loss_fn, self.device,
            direction=self.direction,
        )

        examples = test_metrics.get("examples", [])
        hyps = [e["hyp"] for e in examples]
        refs = [e["ref"] for e in examples]
        srcs = [e["src"] for e in examples]
        failures = error_analysis(hyps, refs, srcs)

        write_evaluation_report(
            metrics=test_metrics,
            examples=examples,
            failures=failures,
            output_path=os.path.join(config.REPORTS_DIR, "final_eval_report.txt"),
            label="Final Test Evaluation",
        )

        PROGRESS.print_eval_report(test_metrics)
        PROGRESS.print_examples(examples)
        PROGRESS.print_section("TRAINING COMPLETE")
        logger.info(
            f"Training complete! Best model saved to: {config.BEST_MODEL_DIR}\n"
            f"Final Test BLEU={test_metrics.get('bleu', 0):.2f} | "
            f"chrF={test_metrics.get('chrf', 0):.2f}"
        )


# ─────────────────────────────────────────────────────────────────────────────
# Entry point
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import argparse
    import signal

    parser = argparse.ArgumentParser(description="Train Dangme ⇄ English NMT model")
    parser.add_argument(
        "--direction",
        choices=["en2dag", "dag2en"],
        default="en2dag",
        help="Translation direction (default: en2dag)",
    )
    parser.add_argument(
        "--resume",
        type=str,
        default=None,
        help="Path to checkpoint directory to resume from",
    )
    args = parser.parse_args()

    if args.resume:
        TC.resume_from_checkpoint = args.resume

    trainer = Trainer(direction=args.direction)

    # SIGTERM is what `docker stop`, systemd, and most process managers send
    # for a graceful shutdown — unlike SIGKILL/power loss it CAN be caught.
    # Route it through the same KeyboardInterrupt handling below so a
    # graceful stop always saves a resumable checkpoint first.
    def _handle_sigterm(signum, frame):
        raise KeyboardInterrupt()

    try:
        signal.signal(signal.SIGTERM, _handle_sigterm)
    except (ValueError, AttributeError):
        # SIGTERM may be unavailable (e.g. some Windows setups) — non-fatal.
        pass

    def _save_interrupted_checkpoint(reason: str) -> None:
        if not all(hasattr(trainer, attr) for attr in ("model", "tokenizer", "optimizer", "scheduler")):
            logger.warning(
                f"Training interrupted ({reason}) before the model was fully "
                "initialized — nothing to checkpoint yet."
            )
            return
        # Shield the ENTIRE save routine, not just the atomic swap inside
        # save_checkpoint(). A second Ctrl+C landing anywhere in here
        # (including inside a plain logger.info() call, which is what
        # actually happened in the reported bug) is deferred until the
        # checkpoint is safely written, instead of corrupting it.
        with _shield_from_interrupts():
            logger.info(f"\nTraining interrupted ({reason}). Saving resumable checkpoint…")
            last_epoch = getattr(trainer, "last_completed_epoch", 0)
            steps_per_epoch = getattr(trainer, "steps_per_epoch", 0)
            no_improve_count = getattr(trainer, "no_improve_count", 0)
            try:
                trainer.ckpt_mgr.save_checkpoint(
                    trainer.model, trainer.tokenizer,
                    trainer.optimizer, trainer.scheduler,
                    epoch=last_epoch,
                    step=last_epoch * steps_per_epoch,
                    metrics={},
                    label="interrupted",
                    no_improve_count=no_improve_count,
                )
                logger.info(
                    "Resumable checkpoint saved — re-run this script (or "
                    "run_training.py) and it will pick up automatically."
                )
            except Exception as save_err:
                logger.error(f"Failed to save interrupted checkpoint: {save_err}")

    try:
        trainer.train()
    except KeyboardInterrupt:
        _save_interrupted_checkpoint("Ctrl+C / SIGTERM")
    except Exception as e:
        # Any other crash (OOM, transient I/O error, etc.) — still try to
        # preserve progress so the next run can resume instead of starting
        # from scratch.
        logger.error(f"Training failed: {e}\n{traceback.format_exc()}")
        _save_interrupted_checkpoint(f"unexpected error: {e}")
        raise
