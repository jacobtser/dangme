"use client";

import { cn } from "@/components/ui";
import { LEVEL_LABELS, MAX_LEVEL } from "@/lib/levels";

/**
 * The universal 1–5 level control. "Auto" keeps the saved level and lets a
 * strong round promote the learner; tapping a number pins that level.
 */
export default function LevelPicker({
  level,
  auto,
  onChange,
  disabled = false,
  loading = false,
  compact = false,
  className,
}: {
  level: number;
  auto: boolean;
  onChange: (level: number, auto: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2",
        className,
      )}
    >
      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-subtle">
        Level
      </span>
      <button
        type="button"
        onClick={() => onChange(level, true)}
        disabled={disabled || loading}
        aria-pressed={auto}
        title="Auto: strong rounds move you up a level"
        className={cn(
          "rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50",
          auto
            ? "border-accent bg-accent-soft text-accent"
            : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
        )}
      >
        Auto
      </button>
      <div className="flex items-center gap-1">
        {Array.from({ length: MAX_LEVEL }, (_, index) => index + 1).map((value) => {
          const active = !auto && value === level;
          return (
            <button
              key={value}
              type="button"
              onClick={() => onChange(value, false)}
              disabled={disabled || loading}
              aria-pressed={active}
              title={`Level ${value} — ${LEVEL_LABELS[value - 1]}`}
              className={cn(
                "grid h-7 w-7 place-items-center rounded-full border text-xs font-bold transition-all disabled:opacity-50",
                active
                  ? "border-transparent bg-gradient-to-br from-clay-500 to-clay-700 text-white shadow-[var(--shadow-soft)]"
                  : "border-line bg-surface text-muted hover:border-accent hover:text-accent",
                !active && auto && value <= level && "border-accent/40 text-accent",
              )}
            >
              {value}
            </button>
          );
        })}
      </div>
      {!compact && (
        <span className="text-[11px] text-muted">
          {auto ? `Auto · ${LEVEL_LABELS[level - 1]}` : LEVEL_LABELS[level - 1]}
        </span>
      )}
    </div>
  );
}
