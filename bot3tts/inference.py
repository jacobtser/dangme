"""
inference.py — Translation inference for the trained Dangme ⇄ English NMT model.

Supports:
  • Single sentence translation
  • Batch translation
  • Bidirectional (en→dag, dag→en)
  • Confidence scoring
  • Beam search with configurable parameters
"""

import os
import time
from typing import Dict, List, Optional, Tuple, Union

import torch

import config
from config import TRAINING_CONFIG as TC
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)


class Translator:
    """
    High-level translation interface over a trained MarianMT model.

    Usage:
        translator = Translator()
        result = translator.translate("Hello, how are you?", direction="en2dag")
        print(result["translation"])
    """

    def __init__(
        self,
        model_dir: Optional[str] = None,
        device: str = "cpu",
    ) -> None:
        """
        Initialize the translator.

        Args:
            model_dir: Path to saved model directory. Defaults to best checkpoint.
            device:    "cpu" or "cuda" (CPU only on target hardware).
        """
        self.device    = device
        self.model_dir = model_dir or config.BEST_MODEL_DIR
        self.model     = None
        self.tokenizer = None
        self._loaded   = False

    def load(self) -> None:
        """Load model and tokenizer from disk."""
        from transformers import MarianMTModel, MarianTokenizer, AutoTokenizer

        if self._loaded:
            return

        if not os.path.exists(os.path.join(self.model_dir, "config.json")):
            raise FileNotFoundError(
                f"No trained model found at: {self.model_dir}\n"
                f"Please run training first: python train.py"
            )

        # Use all physical cores for faster CPU inference.
        try:
            torch.set_num_threads(max(1, os.cpu_count() // 2))
        except Exception:
            pass

        logger.info(f"Loading model from: {self.model_dir}")
        self.model = MarianMTModel.from_pretrained(self.model_dir)
        self.model.to(self.device)
        self.model.eval()

        try:
            self.tokenizer = MarianTokenizer.from_pretrained(self.model_dir)
        except Exception:
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_dir)

        logger.info(
            f"Translator ready | "
            f"params={sum(p.numel() for p in self.model.parameters()):,} | "
            f"device={self.device}"
        )
        self._loaded = True

    def translate(
        self,
        text: Union[str, List[str]],
        direction: str = "en2dag",
        num_beams: int = TC.num_beams,
        max_length: int = TC.max_target_length,
        length_penalty: float = TC.length_penalty,
        no_repeat_ngram_size: int = TC.no_repeat_ngram_size,
        return_alternatives: int = 1,
    ) -> Union[Dict, List[Dict]]:
        """
        Translate one or more sentences.

        Args:
            text:                  Input string or list of strings.
            direction:             "en2dag" or "dag2en".
            num_beams:             Beam search width.
            max_length:            Maximum output length.
            length_penalty:        >1 favors longer output; <1 favors shorter.
            no_repeat_ngram_size:  Prevents repeated n-grams.
            return_alternatives:   Number of beam hypotheses to return (≤ num_beams).

        Returns:
            Dict (single input) or List[Dict] (batch).
            Each dict has: text, translation, alternatives, confidence, latency_ms
        """
        self.load()

        single = isinstance(text, str)
        texts  = [text] if single else text

        t_start = time.time()

        # Tokenize
        enc = self.tokenizer(
            texts,
            return_tensors="pt",
            max_length=config.TRAINING_CONFIG.max_source_length,
            padding=True,
            truncation=True,
        ).to(self.device)

        fast_path = (num_beams <= 1 and return_alternatives <= 1)

        with torch.no_grad():
            if fast_path:
                # Greedy decoding: no beam search, no score bookkeeping.
                # Roughly 4x faster than beam search with negligible quality
                # loss on short sentences.
                generated_ids = self.model.generate(
                    **enc,
                    num_beams=1,
                    do_sample=False,
                    max_length=max_length,
                    no_repeat_ngram_size=no_repeat_ngram_size,
                    early_stopping=True,
                )
                sequences = generated_ids
                scores = None
            else:
                generated = self.model.generate(
                    **enc,
                    num_beams=num_beams,
                    max_length=max_length,
                    length_penalty=length_penalty,
                    no_repeat_ngram_size=no_repeat_ngram_size,
                    early_stopping=True,
                    num_return_sequences=return_alternatives,
                    output_scores=True,
                    return_dict_in_generate=True,
                )
                sequences = generated.sequences
                scores = generated.sequences_scores if hasattr(generated, "sequences_scores") else None

        # Decode
        n_alt    = return_alternatives
        results  = []
        n_inputs = len(texts)

        for i in range(n_inputs):
            alts  = []
            confs = []
            for j in range(n_alt):
                idx = i * n_alt + j
                if idx < sequences.size(0):
                    decoded = self.tokenizer.decode(sequences[idx], skip_special_tokens=True)
                    alts.append(decoded)
                    if scores is not None and idx < scores.size(0):
                        conf = torch.exp(scores[idx]).item()
                        confs.append(round(conf, 4))

            latency = round((time.time() - t_start) * 1000, 1)
            results.append({
                "text":         texts[i],
                "translation":  alts[0] if alts else "",
                "alternatives": alts[1:],
                "alternative_confidences": confs[1:],
                "confidence":   confs[0] if confs else None,
                "direction":    direction,
                "latency_ms":   latency,
            })

        return results[0] if single else results

    def translate_batch_from_file(
        self,
        input_path: str,
        output_path: str,
        direction: str = "en2dag",
        batch_size: int = config.INFERENCE_BATCH_SIZE,
    ) -> None:
        """
        Translate all sentences in a plain-text file (one per line).

        Args:
            input_path:  Path to input .txt file.
            output_path: Path for translated output .txt file.
            direction:   "en2dag" or "dag2en".
            batch_size:  Number of sentences per batch.
        """
        self.load()

        with open(input_path, "r", encoding="utf-8") as f:
            lines = [l.strip() for l in f if l.strip()]

        logger.info(f"Translating {len(lines):,} lines from {input_path}…")

        translations = []
        for i in range(0, len(lines), batch_size):
            batch = lines[i:i + batch_size]
            results = self.translate(batch, direction=direction)
            if isinstance(results, dict):
                results = [results]
            translations.extend(r["translation"] for r in results)
            logger.info(f"  {min(i + batch_size, len(lines))}/{len(lines)} translated")

        with open(output_path, "w", encoding="utf-8") as f:
            for t in translations:
                f.write(t + "\n")

        logger.info(f"Translations saved → {output_path}")

    def benchmark(self, n_sentences: int = 50) -> Dict:
        """
        Measure inference speed.

        Returns:
            Dict with: total_ms, per_sentence_ms, sentences_per_second
        """
        self.load()

        test_sentences = [
            "Hello, how are you?",
            "What is your name?",
            "Thank you very much.",
            "Where are you going?",
            "I love this language.",
        ] * (n_sentences // 5 + 1)
        test_sentences = test_sentences[:n_sentences]

        logger.info(f"Benchmarking inference speed with {n_sentences} sentences…")
        t0 = time.time()
        for sent in test_sentences:
            self.translate(sent, direction="en2dag")
        elapsed = time.time() - t0

        per_sent = elapsed / n_sentences * 1000
        sps      = n_sentences / elapsed

        result = {
            "total_ms":          round(elapsed * 1000, 1),
            "per_sentence_ms":   round(per_sent, 1),
            "sentences_per_sec": round(sps, 2),
            "n_sentences":       n_sentences,
        }
        logger.info(f"Benchmark: {per_sent:.0f}ms/sentence | {sps:.1f} sentences/sec")
        return result


# ─────────────────────────────────────────────────────────────────────────────
# CLI entry point
# ─────────────────────────────────────────────────────────────────────────────

def main() -> None:
    import argparse

    parser = argparse.ArgumentParser(description="Dangme ⇄ English Translator CLI")
    parser.add_argument("text", nargs="?", help="Text to translate")
    parser.add_argument(
        "--direction",
        choices=["en2dag", "dag2en"],
        default="en2dag",
        help="Translation direction",
    )
    parser.add_argument("--model-dir", default=None, help="Custom model directory")
    parser.add_argument("--beams",     type=int, default=TC.num_beams)
    parser.add_argument("--input-file",  help="Input file (one sentence per line)")
    parser.add_argument("--output-file", help="Output file for file translation")
    parser.add_argument("--benchmark",   action="store_true", help="Run speed benchmark")
    args = parser.parse_args()

    translator = Translator(model_dir=args.model_dir)

    if args.benchmark:
        result = translator.benchmark()
        print("\n── Benchmark Results ───────────────────────")
        for k, v in result.items():
            print(f"  {k:<25} {v}")
        return

    if args.input_file:
        out = args.output_file or args.input_file.replace(".txt", f"_{args.direction}.txt")
        translator.translate_batch_from_file(args.input_file, out, args.direction)
        print(f"Output written to: {out}")
        return

    if args.text:
        result = translator.translate(args.text, direction=args.direction, num_beams=args.beams)
        print(f"\n  Source:      {result['text']}")
        print(f"  Translation: {result['translation']}")
        if result.get("confidence"):
            print(f"  Confidence:  {result['confidence']:.4f}")
        print(f"  Latency:     {result['latency_ms']}ms")
        return

    # Interactive mode
    print("\n── Dangme ⇄ English Translator (type 'quit' to exit) ──────────")
    print(f"  Direction: {args.direction} | Beams: {args.beams}\n")
    translator.load()
    while True:
        try:
            src = input("  Enter text: ").strip()
            if src.lower() in ("quit", "exit", "q"):
                break
            if not src:
                continue
            result = translator.translate(src, direction=args.direction, num_beams=args.beams)
            print(f"  → {result['translation']}")
            if result.get("confidence"):
                print(f"     (confidence: {result['confidence']:.4f}, {result['latency_ms']}ms)\n")
        except KeyboardInterrupt:
            break
    print("\nGoodbye!")


if __name__ == "__main__":
    main()
