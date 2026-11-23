# -*- coding: utf-8 -*-
import torch
import sys
import io
import __main__
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from translator.neural import NeuralTranslator, Vocabulary, Transformer

__main__.Vocabulary = Vocabulary
__main__.Transformer = Transformer

print("=" * 70)
print("NEURAL MODEL VOCABULARY ANALYSIS")
print("=" * 70)

# Load the checkpoint
model_path = 'models_professional/best_translator.pt'
checkpoint = torch.load(model_path, map_location='cpu', weights_only=False)

src_tokenizer = checkpoint.get('src_tokenizer') or checkpoint.get('src_vocab')
tgt_tokenizer = checkpoint.get('tgt_tokenizer') or checkpoint.get('tgt_vocab')

print(f"\n[SOURCE VOCABULARY (Dangme)]")
print(f"Total words in vocab: {src_tokenizer.vocab_size}")
print(f"Sample words (first 30):")

# Show first 30 words (after special tokens)
words_list = sorted(src_tokenizer.word2idx.items(), key=lambda x: x[1])[:30]
for word, idx in words_list:
    print(f"  {idx}: '{word}'")

print(f"\n... (skipping middle entries) ...")

# Show last 10 words
print(f"\nLast 10 entries:")
words_list = sorted(src_tokenizer.word2idx.items(), key=lambda x: x[1])[-10:]
for word, idx in words_list:
    print(f"  {idx}: '{word}'")

print(f"\n\n[TARGET VOCABULARY (English)]")
print(f"Total words in vocab: {tgt_tokenizer.vocab_size}")
print(f"Sample words (first 30):")

# Show first 30 words (after special tokens)
words_list = sorted(tgt_tokenizer.word2idx.items(), key=lambda x: x[1])[:30]
for word, idx in words_list:
    print(f"  {idx}: '{word}'")

print(f"\n... (skipping middle entries) ...")

# Show last 10 words
print(f"\nLast 10 entries:")
words_list = sorted(tgt_tokenizer.word2idx.items(), key=lambda x: x[1])[-10:]
for word, idx in words_list:
    print(f"  {idx}: '{word}'")

# Check if some common words are in vocab
print("\n\n[CHECKING FOR SPECIFIC WORDS]")
test_words = ["e", "a", "i", "kofi", "wuo", "sro", "lokeke", "the", "is", "a"]
print("Checking if words exist in source tokenizer:")
for word in test_words:
    in_vocab = word in src_tokenizer.word2idx
    idx = src_tokenizer.word2idx.get(word, "NOT FOUND")
    print(f"  '{word}': {in_vocab} (index: {idx})")

print("\n" + "=" * 70)
