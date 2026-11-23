"""
evaluate.py — Standalone evaluation of a saved Dangme NMT model on the test set.

Usage:
    python evaluate.py
    python evaluate.py --model-dir model/best --direction en2dag
"""

import argparse
import json
import os
from typing import Dict, List

import config
from inference import Translator
from logger import get_logger, PROGRESS
from metrics import (
    compute_all_metrics,
    error_analysis,
    write_evaluation_report,
)

logger = get_logger(__name__, config.LOG_FILE)


def load_test_pairs(path: str) -> List[Dict]:
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data["test"]


def run_evaluation(
    model_dir: str = config.BEST_MODEL_DIR,
    direction: str = "en2dag",
    max_samples: int = 500,
) -> Dict:
    """
    Run full evaluation on the test set.

    Args:
        model_dir:   Path to trained model directory.
        direction:   "en2dag" or "dag2en".
        max_samples: Limit test samples (use None for all).

    Returns:
        Dict of evaluation metrics.
    """
    PROGRESS.print_section("DANGME NMT — EVALUATION")

    if not os.path.exists(config.CLEAN_DATA_FILE):
        raise FileNotFoundError(
            f"No data file found at {config.CLEAN_DATA_FILE}. "
            "Run preprocessing first: python preprocess.py"
        )

    pairs = load_test_pairs(config.CLEAN_DATA_FILE)
    if max_samples:
        pairs = pairs[:max_samples]

    logger.info(f"Evaluating on {len(pairs)} test pairs | direction={direction}")

    translator = Translator(model_dir=model_dir)
    translator.load()

    # Translate all test pairs
    sources  = [p["en"]  if direction == "en2dag" else p["dag"] for p in pairs]
    refs     = [p["dag"] if direction == "en2dag" else p["en"]  for p in pairs]

    logger.info("Generating translations…")
    hyps = []
    batch_size = config.INFERENCE_BATCH_SIZE

    for i in range(0, len(sources), batch_size):
        batch   = sources[i:i + batch_size]
        results = translator.translate(batch, direction=direction)
        if isinstance(results, dict):
            results = [results]
        hyps.extend(r["translation"] for r in results)
        if (i // batch_size) % 10 == 0:
            logger.info(f"  {min(i + batch_size, len(sources))}/{len(sources)} translated")

    # Compute metrics
    metrics = compute_all_metrics(hyps, refs, label="test")

    # Error analysis
    logger.info("Running error analysis…")
    failures = error_analysis(hyps, refs, sources, n_worst=20)

    # Example translations
    import random
    random.seed(42)
    sample_idx = random.sample(range(len(sources)), min(20, len(sources)))
    examples   = [
        {"src": sources[i], "ref": refs[i], "hyp": hyps[i]}
        for i in sample_idx
    ]

    # Write report
    report_path = os.path.join(config.REPORTS_DIR, "test_evaluation_report.txt")
    write_evaluation_report(metrics, examples, failures, report_path, label="Test Set")

    PROGRESS.print_eval_report(metrics)
    PROGRESS.print_examples(examples[:5])

    # Benchmark speed
    bench = translator.benchmark(n_sentences=20)
    logger.info(
        f"Speed: {bench['per_sentence_ms']:.0f}ms/sentence | "
        f"{bench['sentences_per_sec']:.1f} sent/sec"
    )

    return {**metrics, "benchmark": bench}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate Dangme NMT model")
    parser.add_argument("--model-dir", default=config.BEST_MODEL_DIR)
    parser.add_argument("--direction", choices=["en2dag", "dag2en"], default="en2dag")
    parser.add_argument("--max-samples", type=int, default=500)
    args = parser.parse_args()

    results = run_evaluation(args.model_dir, args.direction, args.max_samples)
    print("\nFinal Results:")
    for k, v in results.items():
        if k != "benchmark":
            print(f"  {k.upper():<15} {v:.4f}" if isinstance(v, float) else f"  {k}: {v}")
