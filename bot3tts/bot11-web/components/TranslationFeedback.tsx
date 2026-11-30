"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, cn } from "@/components/ui";
import {
  errorMessage,
  translationFeedback,
  translationVariants,
  type TranslationVariant,
} from "@/lib/api";
import { notify } from "@/lib/feedback";

const DIALECTS = [
  { value: "", label: "Not sure / standard" },
  { value: "Ada", label: "Ada" },
  { value: "Ningo", label: "Ningo" },
  { value: "Prampram", label: "Prampram" },
  { value: "Other", label: "Another dialect" },
];

const REASONS = [
  { value: "", label: "What is wrong? (optional)" },
  { value: "wrong", label: "The meaning is wrong" },
  { value: "unnatural", label: "It sounds unnatural" },
  { value: "spelling", label: "Spelling or tone mark" },
  { value: "dialect", label: "It is a different dialect" },
  { value: "other", label: "Something else" },
];

const field =
  "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition focus:border-accent";

type Props = {
  sourceText: string;
  result: string;
  from: string;
  to: string;
  model: string;
  className?: string;
};

/**
 * "Other ways to say it" plus a correction form.
 *
 * Every submission is stored through `/api/translate/feedback` so the parallel
 * corpus can be improved later. Alternatives already known from the dictionary
 * or approved community feedback are shown before the learner types anything.
 */
export default function TranslationFeedback({
  sourceText,
  result,
  from,
  to,
  model,
  className,
}: Props) {
  const [variants, setVariants] = useState<TranslationVariant[]>([]);
  const [open, setOpen] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const [dialect, setDialect] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSaved(false);
    setOpen(false);
    setSuggestion("");
    setReason("");
    setNote("");
    setError(null);
  }, [result]);

  useEffect(() => {
    let alive = true;
    const text = sourceText.trim();
    if (!text || !result) {
      setVariants([]);
      return;
    }
    translationVariants(text, from, to)
      .then((response) => {
        if (!alive) return;
        const known = (response.variants ?? []).filter(
          (variant) => variant.text.trim() && variant.text.trim() !== result.trim(),
        );
        setVariants(known);
      })
      .catch(() => {
        if (alive) setVariants([]);
      });
    return () => {
      alive = false;
    };
  }, [sourceText, result, from, to]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!suggestion.trim() && !reason) {
      setError("Add your translation or choose what is wrong.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await translationFeedback({
        source_text: sourceText.trim(),
        machine_translation: result,
        suggested_translation: suggestion.trim(),
        source_language: from,
        target_language: to,
        model,
        dialect,
        reason,
        note: note.trim(),
      });
      if (!response.success) throw new Error(response.error || "Could not save that.");
      setSaved(true);
      setOpen(false);
      setSuggestion("");
      setReason("");
      setNote("");
      notify({
        tone: "success",
        icon: "📝",
        title: "Thank you — your correction is saved",
        body: "It will be reviewed and used to improve the translator.",
        duration: 5200,
      });
    } catch (err) {
      setError(errorMessage(err, "Could not save that right now."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={cn("mt-4 border-t border-line pt-4", className)}>
      {variants.length > 0 && (
        <div className="mb-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-subtle">
            Other ways to say it
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {variants.map((variant) => (
              <li key={`${variant.text}-${variant.source}-${variant.dialect ?? ""}`}>
                <button
                  type="button"
                  onClick={() => {
                    setSuggestion(variant.text);
                    setOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-fg transition hover:border-accent hover:text-accent"
                >
                  <span className={to === "dangme" ? "dialect" : undefined}>{variant.text}</span>
                  {variant.dialect ? (
                    <Badge tone="neutral">{variant.dialect}</Badge>
                  ) : (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-subtle">
                      {variant.source === "community" ? "Community" : "Dictionary"}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {saved ? (
        <p className="text-xs font-semibold text-accent">
          Saved. Your correction will help improve Version 2.
        </p>
      ) : open ? (
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label
              htmlFor="feedback-suggestion"
              className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle"
            >
              Your translation
            </label>
            <textarea
              id="feedback-suggestion"
              value={suggestion}
              onChange={(event) => setSuggestion(event.target.value)}
              rows={2}
              placeholder={to === "dangme" ? "Write the Dã́ngme you expected…" : "Write the English you expected…"}
              className={cn(field, "resize-y", to === "dangme" && "dialect")}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="feedback-dialect"
                className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle"
              >
                Dialect
              </label>
              <select
                id="feedback-dialect"
                value={dialect}
                onChange={(event) => setDialect(event.target.value)}
                className={field}
              >
                {DIALECTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="feedback-reason"
                className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle"
              >
                Reason
              </label>
              <select
                id="feedback-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={field}
              >
                {REASONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label
              htmlFor="feedback-note"
              className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle"
            >
              Note for the reviewers (optional)
            </label>
            <input
              id="feedback-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="For example: this is how we say it in Ningo."
              className={field}
            />
          </div>
          {error ? <p className="text-xs font-semibold text-danger-500">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving…" : "Save correction"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-xs font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition hover:decoration-accent"
          >
            Suggest a better translation
          </button>
          <span className="text-[11px] text-subtle">
            Your correction is saved and used to improve the model.
          </span>
        </div>
      )}
    </div>
  );
}
