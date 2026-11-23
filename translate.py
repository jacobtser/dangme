"""
translate.py — Quickest way to translate a single sentence from the command line.

Usage:
    python translate.py "Hello, how are you?"
    python translate.py "e yaa" --direction dag2en
    python translate.py --interactive
"""

import argparse
import sys

import config
from inference import Translator
from logger import get_logger

logger = get_logger(__name__, config.LOG_FILE)


def main():
    parser = argparse.ArgumentParser(
        description="Dangme ⇄ English quick translator",
        formatter_class=argparse.RawTextHelpFormatter,
    )
    parser.add_argument(
        "text",
        nargs="?",
        help="Sentence to translate (wrap in quotes)",
    )
    parser.add_argument(
        "--direction",
        choices=["en2dag", "dag2en"],
        default="en2dag",
        help="en2dag = English → Dangme\ndag2en = Dangme → English\n(default: en2dag)",
    )
    parser.add_argument(
        "--interactive", "-i",
        action="store_true",
        help="Start an interactive translation session",
    )
    parser.add_argument(
        "--model-dir",
        default=None,
        help="Path to model directory (default: model/best)",
    )
    parser.add_argument(
        "--beams",
        type=int,
        default=4,
        help="Number of beams for beam search (default: 4)",
    )
    args = parser.parse_args()

    translator = Translator(model_dir=args.model_dir)

    # ── Single sentence ───────────────────────────────────────────────────────
    if args.text and not args.interactive:
        try:
            result = translator.translate(
                args.text,
                direction=args.direction,
                num_beams=args.beams,
            )
            print(f"\n  [{args.direction}]")
            print(f"  Input      : {result['text']}")
            print(f"  Translation: {result['translation']}")
            if result.get("confidence"):
                print(f"  Confidence : {result['confidence']:.4f}")
            print(f"  Latency    : {result['latency_ms']}ms\n")
        except FileNotFoundError as e:
            print(f"\n  ✗ {e}\n", file=sys.stderr)
            sys.exit(1)
        return

    # ── Interactive session ───────────────────────────────────────────────────
    try:
        translator.load()
    except FileNotFoundError as e:
        print(f"\n  ✗ {e}\n", file=sys.stderr)
        sys.exit(1)

    direction = args.direction
    print("\n╔══════════════════════════════════════════════════════╗")
    print("║        Dangme ⇄ English Interactive Translator       ║")
    print("╚══════════════════════════════════════════════════════╝")
    print("  Commands:")
    print("    /en2dag  — switch to English → Dangme")
    print("    /dag2en  — switch to Dangme  → English")
    print("    /flip    — toggle direction")
    print("    /quit    — exit")
    print(f"\n  Current direction: {direction}\n")

    while True:
        try:
            prompt = "  EN> " if direction == "en2dag" else "  DAG> "
            src = input(prompt).strip()
        except (KeyboardInterrupt, EOFError):
            print("\n  Goodbye!")
            break

        if not src:
            continue
        if src.lower() in ("/quit", "/exit", "/q", "quit", "exit"):
            print("  Goodbye!")
            break
        if src.lower() == "/en2dag":
            direction = "en2dag"
            print("  → Direction: English → Dangme\n")
            continue
        if src.lower() == "/dag2en":
            direction = "dag2en"
            print("  → Direction: Dangme → English\n")
            continue
        if src.lower() == "/flip":
            direction = "dag2en" if direction == "en2dag" else "en2dag"
            print(f"  → Direction: {direction}\n")
            continue

        try:
            result = translator.translate(src, direction=direction, num_beams=args.beams)
            print(f"       → {result['translation']}")
            if result.get("confidence"):
                print(f"          (confidence: {result['confidence']:.4f}, {result['latency_ms']}ms)")
            print()
        except Exception as e:
            print(f"  ✗ Error: {e}\n")


if __name__ == "__main__":
    main()
