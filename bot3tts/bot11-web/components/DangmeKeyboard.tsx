"use client";

import { cn } from "@/components/ui";

/**
 * Every Dangme vowel spelling: oral, nasalised, and the three tones
 * (low / high / mid) plus their nasal combinations. Keep this list in sync
 * with the spellings used by the app's translation corpus.
 */
export const DANGME_VOWELS = [
  { base: "A", variants: ["À", "Á", "Ā", "Ã", "Ã̀", "Ã́", "Ã̄"] },
  { base: "E", variants: ["È", "É", "Ē", "Ẽ", "Ẽ̀", "Ẽ́", "Ẽ̄"] },
  { base: "Ɛ", variants: ["Ɛ̀", "Ɛ́", "Ɛ̄", "Ɛ̃", "Ɛ̃̀", "Ɛ̃́", "Ɛ̃̄"] },
  { base: "I", variants: ["Ì", "Í", "Ī", "Ĩ", "Ĩ̀", "Ĩ́", "Ĩ̄"] },
  { base: "O", variants: ["Ò", "Ó", "Ō", "Õ", "Õ̀", "Ṍ", "Ȭ"] },
  { base: "Ɔ", variants: ["Ɔ̀", "Ɔ́", "Ɔ̄", "Ɔ̃", "Ɔ̃̀", "Ɔ̃́", "Ɔ̃̄"] },
  { base: "U", variants: ["Ù", "Ú", "Ū", "Ũ", "Ũ̀", "Ṹ", "Ũ̄"] },
];

/** Extra Dangme letters and currency marks that are hard to type. */
export const DANGME_SYMBOLS = ["Ɛ", "Ɔ", "Ɔ̃", "Ɛ̃", "₵"];

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Insert `character` at the caret (or replace the selection) and restore the
 * caret after React has re-rendered. Works at the start, middle and end.
 */
export function insertAtCaret(
  field: Field | null,
  value: string,
  character: string,
  onChange: (next: string) => void,
) {
  if (!field) {
    onChange(value + character);
    return;
  }
  const start = field.selectionStart ?? value.length;
  const end = field.selectionEnd ?? start;
  onChange(value.slice(0, start) + character + value.slice(end));
  requestAnimationFrame(() => {
    field.focus();
    const caret = start + character.length;
    try {
      field.setSelectionRange(caret, caret);
    } catch {
      /* some input types don't support selection ranges */
    }
  });
}

export default function DangmeKeyboard({
  onInsert,
  show,
  onToggle,
  alwaysOpen = false,
  className,
  label = "Dangme vowels / tones",
}: {
  onInsert: (character: string) => void;
  show?: boolean;
  onToggle?: () => void;
  alwaysOpen?: boolean;
  className?: string;
  label?: string;
}) {
  const open = alwaysOpen || Boolean(show);

  return (
    <div className={cn("min-w-0", className)}>
      {!alwaysOpen && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-accent hover:text-accent"
        >
          {open ? "Hide" : label}
        </button>
      )}

      {open && (
        <div className="mt-2 rounded-2xl border border-line bg-elevated/60 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-subtle">
              {label} — click to insert at the cursor
            </p>
            <div className="flex flex-wrap gap-1">
              {DANGME_SYMBOLS.map((symbol) => (
                <button
                  key={symbol}
                  type="button"
                  onClick={() => onInsert(symbol)}
                  aria-label={`Insert ${symbol}`}
                  className="dialect h-7 min-w-7 rounded-md border border-line bg-surface px-1.5 text-sm font-semibold text-fg transition-colors hover:border-accent hover:text-accent"
                >
                  {symbol}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            {DANGME_VOWELS.map((group) => (
              <div key={group.base} className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => onInsert(group.base)}
                  aria-label={`Insert ${group.base}`}
                  title={`Insert ${group.base}`}
                  className="dialect grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-accent/30 bg-accent-soft text-sm font-bold text-accent transition-colors hover:border-accent"
                >
                  {group.base}
                </button>
                {group.variants.map((variant) => (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => onInsert(variant)}
                    aria-label={`Insert ${variant}`}
                    title={`Insert ${variant}`}
                    className="dialect h-8 min-w-8 rounded-lg border border-line bg-surface px-1.5 text-sm font-semibold text-fg transition-all hover:-translate-y-0.5 hover:border-accent hover:text-accent"
                  >
                    {variant}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
