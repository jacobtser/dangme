"""
run_training.py — Master entry point. Runs the complete Dangme NMT pipeline:

    1. Verify environment
    2. Preprocess data
    3. Train model
    4. Evaluate
    5. Print final summary

Usage:
    python run_training.py
    python run_training.py --direction dag2en
    python run_training.py --skip-preprocess   (if data already cleaned)
    python run_training.py --eval-only         (evaluate saved model)
"""

import argparse
import os
import sys
import time

# ── Make sure we can import project modules ────────────────────────────────
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config
from logger import get_logger, PROGRESS
from utils import ensure_dirs, print_config_summary, set_seed, memory_stats

logger = get_logger(__name__, config.LOG_FILE)


def check_environment() -> bool:
    """Verify that required packages are installed."""
    PROGRESS.print_section("ENVIRONMENT CHECK")
    ok = True
    required = [
        ("torch",          "PyTorch"),
        ("transformers",   "HuggingFace Transformers"),
        ("sentencepiece",  "SentencePiece"),
        ("sacrebleu",      "SacreBLEU"),
        ("numpy",          "NumPy"),
        ("pandas",         "Pandas"),
    ]
    for pkg, name in required:
        try:
            mod = __import__(pkg)
            ver = getattr(mod, "__version__", "?")
            print(f"  ✔  {name:<30} {ver}")
        except ImportError:
            print(f"  ✗  {name:<30} NOT FOUND")
            ok = False

    # Check data file
    if os.path.exists(config.RAW_DATA_FILE):
        size = os.path.getsize(config.RAW_DATA_FILE) / 1e6
        print(f"  ✔  Training data                  {size:.1f} MB  ({config.RAW_DATA_FILE})")
    else:
        print(f"  ✗  Training data NOT FOUND at {config.RAW_DATA_FILE}")
        ok = False

    # Memory
    mem = memory_stats()
    if "system_avail_gb" in mem:
        avail = float(mem["system_avail_gb"])
        color = "✔" if avail >= 3 else "⚠"
        print(f"  {color}  Available RAM                 {avail:.1f} GB")

    print()
    return ok


def run_preprocess() -> None:
    """Run data preprocessing pipeline."""
    PROGRESS.print_section("DATA PREPROCESSING")
    from preprocess import DataPreprocessor
    proc = DataPreprocessor()
    train, val, test = proc.run()
    print(f"\n  Preprocessing complete:")
    print(f"    Train : {len(train):,} pairs")
    print(f"    Val   : {len(val):,} pairs")
    print(f"    Test  : {len(test):,} pairs\n")


def run_train(direction: str = "en2dag") -> None:
    """Run full training loop."""
    from train import Trainer
    trainer = Trainer(direction=direction)
    trainer.train()


def run_eval(direction: str = "en2dag") -> None:
    """Run evaluation on the test set."""
    from evaluate import run_evaluation
    run_evaluation(direction=direction)


def main():
    parser = argparse.ArgumentParser(
        description="Dangme ⇄ English NMT — Full Training Pipeline",
        formatter_class=argparse.RawTextHelpFormatter,
    )
    parser.add_argument(
        "--direction",
        choices=["en2dag", "dag2en"],
        default="en2dag",
        help="Translation direction (default: en2dag)",
    )
    parser.add_argument(
        "--skip-preprocess",
        action="store_true",
        help="Skip preprocessing if cleaned data already exists",
    )
    parser.add_argument(
        "--eval-only",
        action="store_true",
        help="Only run evaluation on a saved model (skip training)",
    )
    parser.add_argument(
        "--preprocess-only",
        action="store_true",
        help="Only run preprocessing, then stop",
    )
    args = parser.parse_args()

    t_start = time.time()
    set_seed()
    ensure_dirs()
    print_config_summary()

    # ── Environment check ──────────────────────────────────────────────────
    if not check_environment():
        print("\n  ✗ Environment check failed. Install missing packages:")
        print("    pip install -r requirements.txt\n")
        sys.exit(1)

    # ── Preprocessing ──────────────────────────────────────────────────────
    needs_preprocess = not os.path.exists(config.CLEAN_DATA_FILE)
    if not args.skip_preprocess and not args.eval_only:
        if needs_preprocess or not args.skip_preprocess:
            run_preprocess()
    else:
        if needs_preprocess:
            print("  ✗ No cleaned data found. Run without --skip-preprocess first.")
            sys.exit(1)
        logger.info("Skipping preprocessing (using existing cleaned data)")

    if args.preprocess_only:
        print("\n  Preprocessing only — done.\n")
        return

    # ── Training ───────────────────────────────────────────────────────────
    if not args.eval_only:
        run_train(direction=args.direction)
    else:
        logger.info("--eval-only: skipping training")

    # ── Final evaluation ───────────────────────────────────────────────────
    run_eval(direction=args.direction)

    elapsed = time.time() - t_start
    h = int(elapsed // 3600)
    m = int((elapsed % 3600) // 60)
    s = int(elapsed % 60)

    PROGRESS.print_section("PIPELINE COMPLETE")
    print(f"  Total time : {h}h {m:02d}m {s:02d}s")
    print(f"  Best model : {config.BEST_MODEL_DIR}")
    print(f"  Reports    : {config.REPORTS_DIR}")
    print(f"  Logs       : {config.LOGS_DIR}")
    print()
    print("  Next steps:")
    print("    Translate  : python translate.py \"Hello, how are you?\"")
    print("    Web UI     : python web_app.py")
    print("    Evaluate   : python evaluate.py")
    print()


if __name__ == "__main__":
    main()
