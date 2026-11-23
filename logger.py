"""
logger.py — Centralized logging with rich terminal output and file logging.
"""

import logging
import os
import sys
import time
from datetime import datetime
from typing import Optional

# ── ensure log directory exists ──────────────────────────────────────────────
def _ensure_dir(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def get_logger(name: str, log_file: Optional[str] = None, level: str = "INFO") -> logging.Logger:
    """
    Create or retrieve a named logger with console + optional file handlers.

    Args:
        name:     Logger name (usually __name__).
        log_file: Path to write log file. If None, file logging is skipped.
        level:    Logging level string ("DEBUG", "INFO", "WARNING", "ERROR").

    Returns:
        Configured logging.Logger instance.
    """
    logger = logging.getLogger(name)

    if logger.handlers:          # Avoid duplicate handlers on repeated calls
        return logger

    logger.setLevel(getattr(logging, level.upper(), logging.INFO))

    fmt = logging.Formatter(
        fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    # ── Console handler ──────────────────────────────────────────────────────
    ch = logging.StreamHandler(sys.stdout)
    ch.setFormatter(fmt)
    logger.addHandler(ch)

    # ── File handler ─────────────────────────────────────────────────────────
    if log_file:
        _ensure_dir(os.path.dirname(log_file))
        fh = logging.FileHandler(log_file, encoding="utf-8")
        fh.setFormatter(fmt)
        logger.addHandler(fh)

    return logger


# ─────────────────────────────────────────────────────────────────────────────
# Training Progress Printer
# ─────────────────────────────────────────────────────────────────────────────

class TrainingProgressPrinter:
    """
    Renders a rich ASCII progress display to the terminal during training.

    Example output:
    ═══════════════════════════════════════════════════════════════
    Epoch 3 / 60
    ───────────────────────────────────────────────────────────────
    Progress  ████████████░░░░░░░░  60%   (480/800 steps)
    Train Loss       1.8432
    Val Loss         2.0147
    BLEU             12.34
    chrF             28.91
    LR               3.2e-05
    Grad Norm        0.9821
    ETA              01h 12m 33s
    ───────────────────────────────────────────────────────────────
    """

    BAR_WIDTH = 20

    def __init__(self) -> None:
        self._start_time: Optional[float] = None

    def start(self) -> None:
        self._start_time = time.time()

    def _bar(self, fraction: float) -> str:
        filled = int(self.BAR_WIDTH * fraction)
        empty  = self.BAR_WIDTH - filled
        return "█" * filled + "░" * empty

    def _eta(self, fraction: float) -> str:
        if fraction <= 0 or self._start_time is None:
            return "calculating…"
        elapsed = time.time() - self._start_time
        total   = elapsed / fraction
        remain  = total - elapsed
        h = int(remain // 3600)
        m = int((remain % 3600) // 60)
        s = int(remain % 60)
        return f"{h:02d}h {m:02d}m {s:02d}s"

    def print_progress(
        self,
        epoch: int,
        total_epochs: int,
        step: int,
        total_steps: int,
        train_loss: float,
        val_loss: Optional[float] = None,
        bleu: Optional[float] = None,
        chrf: Optional[float] = None,
        lr: Optional[float] = None,
        grad_norm: Optional[float] = None,
        best_bleu: Optional[float] = None,
        checkpoint_saved: bool = False,
        best_updated: bool = False,
    ) -> None:
        fraction = step / total_steps if total_steps > 0 else 0.0
        pct      = int(fraction * 100)
        bar      = self._bar(fraction)
        eta      = self._eta(fraction)

        sep   = "═" * 62
        line  = "─" * 62

        lines = [
            "",
            sep,
            f"  Epoch {epoch} / {total_epochs}",
            line,
            f"  Progress   {bar}  {pct:3d}%   ({step}/{total_steps} steps)",
            f"  Train Loss     {train_loss:.4f}",
        ]
        if val_loss  is not None: lines.append(f"  Val Loss       {val_loss:.4f}")
        if bleu      is not None: lines.append(f"  BLEU           {bleu:.2f}")
        if chrf      is not None: lines.append(f"  chrF           {chrf:.2f}")
        if best_bleu is not None: lines.append(f"  Best BLEU      {best_bleu:.2f}")
        if lr        is not None: lines.append(f"  LR             {lr:.2e}")
        if grad_norm is not None: lines.append(f"  Grad Norm      {grad_norm:.4f}")
        lines.append(f"  ETA            {eta}")
        if checkpoint_saved: lines.append("  ✔  Checkpoint saved")
        if best_updated:     lines.append("  ★  Best model updated!")
        lines.append(line)

        print("\n".join(lines), flush=True)

    def print_examples(self, examples: list[dict]) -> None:
        """Print a few translation examples during training."""
        if not examples:
            return
        print("\n  ── Translation Examples ─────────────────────────────────")
        for i, ex in enumerate(examples, 1):
            print(f"  [{i}] SRC : {ex.get('src', '')}")
            print(f"      REF : {ex.get('ref', '')}")
            print(f"      HYP : {ex.get('hyp', '')}")
            print()

    def print_section(self, title: str) -> None:
        width = 62
        pad   = max(0, width - len(title) - 4)
        left  = pad // 2
        right = pad - left
        print(f"\n{'═' * width}")
        print(f"{'═' * (left + 2)}  {title}  {'═' * (right + 2)}")
        print(f"{'═' * width}\n")

    def print_eval_report(self, metrics: dict) -> None:
        print("\n  ── Evaluation Results ───────────────────────────────────")
        for k, v in metrics.items():
            if isinstance(v, float):
                print(f"  {k:<20} {v:.4f}")
            else:
                print(f"  {k:<20} {v}")
        print()


PROGRESS = TrainingProgressPrinter()
