"use client";

import { useEffect, useMemo, useState } from "react";
import {
  translationModels,
  type TranslationModel,
  type TranslationModelsResponse,
} from "@/lib/api";
import { cn } from "@/components/ui";

type Props = {
  value: string;
  onChange: (value: string) => void;
  from: string;
  to: string;
  disabled?: boolean;
  className?: string;
};

let modelsRequest: Promise<TranslationModelsResponse | null> | null = null;
function loadModelsOnce() {
  if (!modelsRequest) {
    modelsRequest = translationModels()
      .then((response) => (response.success ? response : null))
      .catch(() => {
        modelsRequest = null;
        return null;
      });
  }
  return modelsRequest;
}

/** Version 2 when its checkpoint is installed for this direction, else Version 1. */
export function recommendedModelId(
  models: TranslationModel[],
  from: string,
  to: string,
): string {
  const match = models.find(
    (model) =>
      model.recommended &&
      model.from_language === from &&
      model.to_language === to,
  );
  return match?.id ?? "default";
}

/** Shared, server-supplied copy for the picker and result-level review notice. */
export function useTranslationModels() {
  const [data, setData] = useState<TranslationModelsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadModelsOnce().then((response) => {
      if (cancelled) return;
      if (response) setData(response);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, failed };
}

/** Shown beside a completed V2 result, not next to the next request's picker. */
export function TranslationReviewNotice({
  show,
  className,
}: {
  show: boolean;
  className?: string;
}) {
  const { data } = useTranslationModels();
  if (!show || !data) return null;
  return (
    <p className={cn("mt-2 text-[11px] leading-relaxed text-subtle", className)}>
      {data.copy.review_notice}
    </p>
  );
}

/**
 * Opt-in model picker for the legacy translator. "Default (current)" is always
 * first. Every visible string comes from the server so copy can be localised
 * later without another UI change.
 */
export default function TranslationModelSelect({
  value,
  onChange,
  from,
  to,
  disabled,
  className,
}: Props) {
  const { data, failed } = useTranslationModels();

  const usable = useMemo(
    () =>
      (data?.models ?? [])
        .filter(
          (model) =>
            model.id === "default" ||
            (model.from_language === from && model.to_language === to),
        )
        .sort(
          (a, b) => Number(Boolean(b.recommended)) - Number(Boolean(a.recommended)),
        ),
    [data, from, to],
  );

  useEffect(() => {
    if (!usable.length) return;
    if (!usable.some((model) => model.id === value)) {
      onChange(recommendedModelId(data?.models ?? [], from, to));
    }
  }, [usable, value, onChange, data, from, to]);

  // Keep the page visually unchanged when no extra checkpoint is configured.
  if (failed || !data || usable.length <= 1) return null;

  return (
    <div className={cn("px-4 pb-3 sm:px-5", className)}>
      <label
        htmlFor="translation-model"
        className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle"
      >
        {data.copy.selector_label}
      </label>
      <select
        id="translation-model"
        aria-label={data.copy.selector_label}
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
    </div>
  );
}
