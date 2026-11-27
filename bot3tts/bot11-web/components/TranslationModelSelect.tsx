"use client";

import { useEffect, useMemo, useState } from "react";
import { translationModels, type TranslationModel } from "@/lib/api";
import { cn } from "@/components/ui";

type Props = {
  value: string;
  onChange: (value: string) => void;
  from: string;
  to: string;
  disabled?: boolean;
  className?: string;
};

/**
 * Opt-in model picker for the legacy translator. "Default (current)" is always
 * first and is what every existing caller gets when no model is sent.
 */
export default function TranslationModelSelect({
  value,
  onChange,
  from,
  to,
  disabled,
  className,
}: Props) {
  const [models, setModels] = useState<TranslationModel[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    translationModels()
      .then((res) => {
        if (!cancelled && res.success) setModels(res.models ?? []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const usable = useMemo(
    () =>
      models.filter(
        (model) =>
          model.id === "default" ||
          (model.from_language === from && model.to_language === to),
      ),
    [models, from, to],
  );

  useEffect(() => {
    if (!usable.length) return;
    if (!usable.some((model) => model.id === value)) onChange("default");
  }, [usable, value, onChange]);

  // Keep the page visually unchanged when no extra checkpoint is configured.
  if (failed || usable.length <= 1) return null;

  const needsReview = usable.some((model) => model.id === value && model.needs_review);

  return (
    <div className={cn("px-4 pb-3 sm:px-5", className)}>
      <label
        htmlFor="translation-model"
        className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle"
      >
        Translation model
      </label>
      <select
        id="translation-model"
        aria-label="Translation model"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold text-fg outline-none transition focus:border-accent"
      >
        {usable.map((model) => (
          <option key={model.id} value={model.id}>
            {model.label}
          </option>
        ))}
      </select>
      {needsReview ? (
        <p className="mt-1 text-[11px] leading-relaxed text-subtle">
          This local V2 checkpoint is experimental. Its output is marked for review.
        </p>
      ) : null}
    </div>
  );
}
