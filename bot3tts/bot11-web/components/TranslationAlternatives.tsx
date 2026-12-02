"use client";

/**
 * Where a translation came from, how sure the model is, and the other ways to
 * say it.
 *
 * Dangme is spoken across seven areas, so the same meaning can have several
 * right forms. The model's confidence still decides which result is shown as
 * best; the learner's preferred dialect is a separate label they can attach to
 * any form that sounds like home. Those labels are kept on this device and are
 * never presented as model certainty.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/components/ui";
import type { TranslateResult } from "@/lib/api";
import { dialectById, dialectLabel } from "@/lib/dialects";
import { PREFERENCES_EVENT, readPreferences } from "@/lib/preferences";

const DIALECT_TAG_STORE = "kwenoki.dialect.tags.v1";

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

function tagKey(to: string, text: string) {
  return `${to}:${text.trim().toLowerCase()}`;
}

/** Stored tags, or `null` when storage cannot be read (blocked, private mode). */
function readStoredTags(): Record<string, string> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DIALECT_TAG_STORE);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return null;
  }
}

function readTags(): Record<string, string> {
  return readStoredTags() ?? {};
}

function writeTags(tags: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DIALECT_TAG_STORE, JSON.stringify(tags));
  } catch {
    // Storage blocked: the tag still shows for this page.
  }
}

export default function TranslationAlternatives({
  result,
  to,
}: {
  result: TranslateResult | null;
  to: string;
}) {
  const [dialect, setDialect] = useState("");
  const [tags, setTags] = useState<Record<string, string>>({});

  useEffect(() => {
    setDialect(readPreferences().dialect);
    setTags(readTags());
    const sync = () => {
      setDialect(readPreferences().dialect);
      // Another tab may have tagged something: always start from storage.
      setTags(readTags());
    };
    window.addEventListener(PREFERENCES_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PREFERENCES_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (!result) return null;
  const alternatives = result.alternatives ?? [];
  const fromCorpus = result.method === "corpus";
  const fellBack = result.model_fallback === "model-failed";
  const preferred = dialectById(dialect);
  const best = result.translated_text || "";

  function toggleTag(text: string) {
    if (!best || !preferred) return;
    const key = tagKey(to, text);
    // Merge with what is stored now (another tab may have tagged something);
    // fall back to this page's tags when storage is unavailable. Compute and
    // write once, outside the state updater, so Strict Mode cannot undo it.
    const next = { ...(readStoredTags() ?? tags) };
    if (next[key] === preferred.id) delete next[key];
    else next[key] = preferred.id;
    writeTags(next);
    setTags(next);
  }

  // Plain render helpers (not nested components) so the button keeps its
  // identity, and keyboard focus, when a tag is toggled.
  function tagControl(text: string) {
    if (!preferred || !text) return null;
    const tagged = tags[tagKey(to, text)] === preferred.id;
    return (
      <button
        type="button"
        onClick={() => toggleTag(text)}
        aria-pressed={tagged}
        title={
          tagged
            ? `Remove the ${preferred.label} label`
            : `This sounds like ${preferred.label} to me`
        }
        className={cn(
          "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
          tagged
            ? "border-accent bg-accent/10 text-accent"
            : "border-line bg-surface text-subtle hover:border-line-strong hover:text-fg",
        )}
      >
        {tagged ? `${preferred.label} ✓` : `Tag ${preferred.label}`}
      </button>
    );
  }

  function tagBadge(text: string) {
    const tagged = tags[tagKey(to, text)];
    if (!tagged) return null;
    const label = dialectLabel(tagged);
    if (!label) return null;
    return (
      <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent">
        {label}
      </span>
    );
  }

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
        {preferred ? (
          <span className="inline-flex items-center gap-2 text-xs">
            Your dialect:
            <span className="rounded-full bg-elevated px-2 py-0.5 font-bold text-fg">
              {preferred.label}
            </span>
          </span>
        ) : (
          <Link href="/app/settings" className="text-xs font-semibold text-accent hover:underline">
            Choose your dialect to tag forms
          </Link>
        )}
      </div>

      {best ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-elevated/40 px-3 py-2">
          <span className="text-xs font-bold text-muted">Best result:</span>
          <span className={cn("min-w-0 flex-1 text-fg", to === "dangme" && "dialect text-lg")}>
            {best}
          </span>
          {tagBadge(best)}
          {tagControl(best)}
        </div>
      ) : null}

      {alternatives.length > 0 ? (
        <div>
          <p className="text-sm font-bold text-fg">
            {fromCorpus ? "Other recorded forms" : "Other possible translations"}
          </p>
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
            {alternatives.map((alt) => (
              <li
                key={`${alt.source}-${alt.text}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <span className={cn("min-w-0 flex-1 text-fg", to === "dangme" && "dialect text-lg")}>
                  {alt.text}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  {tagBadge(alt.text)}
                  {typeof alt.confidence === "number" ? <Meter value={alt.confidence} /> : null}
                  {tagControl(alt.text)}
                </span>
              </li>
            ))}
          </ul>
          {!fromCorpus ? (
            <p className="mt-1 text-xs text-subtle">
              Confidence is the model&apos;s own estimate, not a guarantee. A Dangme speaker&apos;s
              correction always wins. Dialect labels are your own notes; they do not change the
              best result.
            </p>
          ) : null}
        </div>
      ) : null}

      {preferred && best ? (
        <p className="text-xs text-subtle">
          The best result stays the model&apos;s highest-scoring answer. Tagging only marks the
          wording you recognise as {preferred.label}.
        </p>
      ) : null}
    </div>
  );
}
