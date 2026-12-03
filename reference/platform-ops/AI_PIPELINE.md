# AI_PIPELINE.md — models, evals, and the legacy baseline

Last updated: 2026-11-25

## Status

The new stack has **no AI pipeline yet**. The only working translation/TTS models are in the frozen
legacy app (`bot3tts/`), which stays running until parity.

## Legacy baseline (reference, not migrated)

| Component | Model | Notes |
|---|---|---|
| Translation | MarianMT, en2dag only (swapped 2026-11-24; backup `checkpoints/best_backup_20261124`) | local `checkpoints/best`; requires transformers 4.x; licences in `DATA_AND_MODEL_NOTICES.md` |
| Rules | `MODEL TRAINER.json` | 12,930 pairs loaded locally |
| TTS | legacy engines | see `bot3tts/` |

## Pending PO decisions

- `C8_LLM_PROVIDERS` — Groq/DeepSeek/OpenRouter keep or remove (default: remove; Anthropic + OpenAI only)
- `C9_TTS` — edge-tts/gTTS replace with Piper + ElevenLabs (default)
- `COMMERCIAL` and `BUDGET_MONTHLY_CEILING` — decide model hosting and GPU use

## Rules for adopting a model

1. Record model id, revision, checksum, license, and size in a model register.
2. License review before adoption; no model without a recorded license.
3. Pin the revision; never load floating weights.
4. Run promptfoo (or equivalent) evals per language on a held-out set before shipping.
5. Store embeddings with model id + version; HNSW index.
6. Redact PII before traces leave the system (Langfuse).
7. Set token budgets, caching, and rate limits per feature.
8. Never judge Dangme correctness without PO review.

## Next step

Wait for the PO's feature list and the decisions above. Then port translation first behind a
Celery task + `jobs` row, with the legacy output as a regression baseline.
