"""
metrics.py — BLEU, chrF, and translation quality evaluation for Dangme NMT.

Uses:
  • sacrebleu for BLEU and chrF
  • evaluate (HuggingFace) as an optional wrapper
"""

import os
from typing import Dict, List, Optional, Tuple

import config
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)


def compute_bleu(hypotheses: List[str], references: List[str]) -> float:
    """
    Compute corpus-level BLEU score using sacrebleu.

    Args:
        hypotheses: List of model-generated translations.
        references: List of reference translations.

    Returns:
        BLEU score (0–100).
    """
    try:
        import sacrebleu
        result = sacrebleu.corpus_bleu(hypotheses, [references])
        return round(result.score, 4)
    except Exception as e:
        logger.warning(f"BLEU computation failed: {e}")
        return 0.0


def compute_chrf(hypotheses: List[str], references: List[str]) -> float:
    """
    Compute corpus-level chrF score using sacrebleu.
    chrF is often more reliable for morphologically rich languages.

    Args:
        hypotheses: Model outputs.
        references: Reference translations.

    Returns:
        chrF score (0–100).
    """
    try:
        import sacrebleu
        result = sacrebleu.corpus_chrf(hypotheses, [references])
        return round(result.score, 4)
    except Exception as e:
        logger.warning(f"chrF computation failed: {e}")
        return 0.0


def compute_all_metrics(
    hypotheses: List[str],
    references: List[str],
    label: str = "eval",
) -> Dict[str, float]:
    """
    Compute all configured metrics and return a results dict.

    Args:
        hypotheses: Model predictions.
        references: Ground-truth translations.
        label:      Descriptive label for logging.

    Returns:
        Dict with metric names and scores.
    """
    results: Dict[str, float] = {}

    if "bleu" in config.EVAL_METRICS:
        results["bleu"] = compute_bleu(hypotheses, references)

    if "chrf" in config.EVAL_METRICS:
        results["chrf"] = compute_chrf(hypotheses, references)

    logger.info(
        f"[{label}] " +
        " | ".join(f"{k.upper()}={v:.2f}" for k, v in results.items())
    )
    return results


def generate_translation_examples(
    model,
    tokenizer,
    pairs: List[Dict],
    n: int = config.TRANSLATION_EXAMPLES_N,
    direction: str = "en2dag",
    device: str = "cpu",
) -> List[Dict]:
    """
    Generate a small set of translation examples for human evaluation.

    Args:
        model:      Trained MarianMT model.
        tokenizer:  Corresponding tokenizer.
        pairs:      List of {"en": ..., "dag": ...} dicts.
        n:          Number of examples to generate.
        direction:  "en2dag" or "dag2en".
        device:     "cpu" or "cuda".

    Returns:
        List of dicts with keys: src, ref, hyp.
    """
    import torch
    import random

    model.eval()
    samples = random.sample(pairs, min(n, len(pairs)))
    examples = []

    with torch.no_grad():
        for item in samples:
            src = item["en"]  if direction == "en2dag" else item["dag"]
            ref = item["dag"] if direction == "en2dag" else item["en"]

            enc = tokenizer(
                src,
                return_tensors="pt",
                max_length=config.TRAINING_CONFIG.max_source_length,
                truncation=True,
            ).to(device)

            try:
                out = model.generate(
                    **enc,
                    num_beams=config.TRAINING_CONFIG.num_beams,
                    max_length=config.TRAINING_CONFIG.max_target_length,
                    length_penalty=config.TRAINING_CONFIG.length_penalty,
                    no_repeat_ngram_size=config.TRAINING_CONFIG.no_repeat_ngram_size,
                    early_stopping=True,
                )
                hyp = tokenizer.decode(out[0], skip_special_tokens=True)
            except Exception as e:
                hyp = f"[ERROR: {e}]"

            examples.append({"src": src, "ref": ref, "hyp": hyp})

    return examples


def error_analysis(
    hypotheses: List[str],
    references: List[str],
    sources: List[str],
    n_worst: int = 10,
) -> List[Dict]:
    """
    Identify the worst-performing translation pairs by sentence-level BLEU.

    Args:
        hypotheses: Model outputs.
        references: Reference translations.
        sources:    Source sentences (for display).
        n_worst:    How many failures to return.

    Returns:
        List of dicts sorted by lowest BLEU score.
    """
    try:
        import sacrebleu
    except ImportError:
        logger.warning("sacrebleu not available; skipping error analysis")
        return []

    scored = []
    for src, ref, hyp in zip(sources, references, hypotheses):
        sent_bleu = sacrebleu.sentence_bleu(hyp, [ref]).score
        scored.append({"src": src, "ref": ref, "hyp": hyp, "bleu": sent_bleu})

    scored.sort(key=lambda x: x["bleu"])
    return scored[:n_worst]


def write_evaluation_report(
    metrics: Dict[str, float],
    examples: List[Dict],
    failures: List[Dict],
    output_path: str,
    label: str = "evaluation",
) -> None:
    """Write a detailed evaluation report to disk."""
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(f"DANGME NMT — {label.upper()} REPORT\n")
        f.write("=" * 60 + "\n\n")

        f.write("METRICS\n")
        f.write("-" * 30 + "\n")
        for k, v in metrics.items():
            f.write(f"  {k.upper():<15} {v:.4f}\n")

        f.write("\n\nTRANSLATION EXAMPLES\n")
        f.write("-" * 30 + "\n")
        for i, ex in enumerate(examples, 1):
            f.write(f"\n[{i}]\n")
            f.write(f"  SRC : {ex['src']}\n")
            f.write(f"  REF : {ex['ref']}\n")
            f.write(f"  HYP : {ex['hyp']}\n")

        if failures:
            f.write("\n\nWORST TRANSLATIONS (Error Analysis)\n")
            f.write("-" * 30 + "\n")
            for i, ex in enumerate(failures, 1):
                f.write(f"\n[{i}] BLEU={ex['bleu']:.2f}\n")
                f.write(f"  SRC : {ex['src']}\n")
                f.write(f"  REF : {ex['ref']}\n")
                f.write(f"  HYP : {ex['hyp']}\n")

    logger.info(f"Evaluation report saved → {output_path}")
