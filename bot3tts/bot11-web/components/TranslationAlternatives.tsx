"use client";

import { cn } from "@/components/ui";
import type { TranslateResult } from "@/lib/api";

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function Meter({ value }: { value: number }) {
  const tone = value >= 0.75 ? "bg-kente-500" : value >= 0.55 ? "bg-gold-500" : "bg-danger-500";
  return (
    <span className="inline-flex items-center gap-2" title="How sure the model is">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-elevated" aria-hidden>
        <span className={cn("block h-full rounded-full", tone)} style={{ width: percent(value) }} />
      </span>
      <span className="text-sm text-muted">{percent(value)}</span>
    </span>
  );
}

/**
 * Where a translation came from, how sure the model is, and the other ways
 * to say it. Dangme has more than one dialect, so one meaning can have
 * several right answers: corpus forms are all shown.
 */
export default function TranslationAlternatives({
  result,
  to,
}: {
  result: TranslateResult | null;
  to: string;
}) {
  if (!result) return null;
  const alternatives = result.alternatives ?? [];
  const fromCorpus = result.method === "corpus";
  const fellBack = result.model_fallback === "model-failed";

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        {fromCorpus ? (
          <span>From the Dangme corpus</span>
        ) : typeof result.confidence === "number" ? (
          <span className="inline-flex items-center gap-2">
            Model confidence <Meter value={result.confidence} />
          </span>
        ) : null}
        {fellBack ? (
          <span>Version 2 was busy, so Version 1 translated this.</span>
        ) : null}
      </div>

      {alternatives.length > 0 ? (
        <div>
          <p className="text-sm font-bold text-fg">
            {fromCorpus ? "Other recorded forms" : "Other possible translations"}
          </p>
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
            {alternatives.map((alt) => (
              <li key={`${alt.source}-${alt.text}`} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className={cn("min-w-0 text-fg", to === "dangme" && "dialect text-lg")}>{alt.text}</span>
                {typeof alt.confidence === "number" ? <Meter value={alt.confidence} /> : null}
              </li>
            ))}
          </ul>
          {!fromCorpus ? (
            <p className="mt-1 text-xs text-subtle">
              Confidence is the model&apos;s own estimate, not a guarantee. A Dangme speaker&apos;s correction always wins.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
