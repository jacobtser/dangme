"use client";

import { useRef, useState } from "react";
import { cn } from "@/components/ui";

// Primary Dangme vowels and their tone-marked variants
const DANGME_VOWELS = [
  { base: "a", label: "a", tone: "low" },
  { base: "e", label: "e", tone: "low" },
  { base: "ɛ", label: "ɛ", tone: "low" },
  { base: "i", label: "i", tone: "low" },
  { base: "o", label: "o", tone: "low" },
  { base: "ɔ", label: "ɔ", tone: "low" },
  { base: "u", label: "u", tone: "low" },
  // Tone-marked vowels (high tone)
  { base: "á", label: "á", tone: "high" },
  { base: "é", label: "é", tone: "high" },
  { base: "ɛ́", label: "ɛ́", tone: "high" },
  { base: "í", label: "í", tone: "high" },
  { base: "ó", label: "ó", tone: "high" },
  { base: "ɔ́", label: "ɔ́", tone: "high" },
  { base: "ú", label: "ú", tone: "high" },
  // Nasalized vowels
  { base: "ã", label: "ã", tone: "nasal" },
  { base: "ẽ", label: "ẽ", tone: "nasal" },
  { base: "ɛ̃", label: "ɛ̃", tone: "nasal" },
  { base: "ĩ", label: "ĩ", tone: "nasal" },
  { base: "õ", label: "õ", tone: "nasal" },
  { base: "ɔ̃", label: "ɔ̃", tone: "nasal" },
  { base: "ũ", label: "ũ", tone: "nasal" },
  // Tone nasalized vowels (high tone + nasal)
  { base: "ã́", label: "ã́", tone: "high-nasal" },
  { base: "ẽ́", label: "ẽ́", tone: "high-nasal" },
  { base: "ɛ́̃", label: "ɛ̃́", tone: "high-nasal" },
  { base: "ĩ́", label: "ĩ́", tone: "high-nasal" },
  { base: "ɔ́̃", label: "ɔ̃́", tone: "high-nasal" },
  { base: "ṹ", label: "ṹ", tone: "high-nasal" },
  { base: "ṍ", label: "ṍ", tone: "high-nasal" },
];

// Tone-less diacritic vowels used in the TTS system
const TTS_VOWELS = ["ɛ", "ɔ", "ɛ̃", "ɔ̃", "ĩ", "ẽ", "ũ", "ã", "õ"];

interface VowelButtonsProps {
  onInsert: (vowel: string) => void;
  targetElement: HTMLElement | null;
  className?: string;
  compact?: boolean;
}

export default function VowelButtons({
  onInsert,
  targetElement,
  className,
  compact = false,
}: VowelButtonsProps) {
  const [showAll, setShowAll] = useState(false);
  const [uppercase, setUppercase] = useState(false);

  // Insert vowel at the cursor position of the target element
  const handleInsert = (vowel: string) => {
    const text = uppercase ? vowel.toUpperCase() : vowel;
    onInsert(text);
    // Also directly insert at cursor if the element supports it
    if (targetElement && (targetElement.tagName === "INPUT" || targetElement.tagName === "TEXTAREA")) {
      insertAtCursor(targetElement, text);
    }
  };

  const visibleVowels = showAll ? DANGME_VOWELS : DANGME_VOWELS.map((v) => ({ ...v }));

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1 rounded-lg bg-surface p-2 border border-line",
        compact ? "gap-0.5 p-1" : "gap-1.5 p-2",
        className,
      )}
    >
      {visibleVowels.map((v, i) => {
        const display = uppercase ? v.base.toUpperCase() : v.label;
        return (
        <button
          key={i}
          type="button"
          onClick={() => handleInsert(v.base)}
          className={cn(
            "rounded-md border border-line bg-elevated font-mono text-lg transition-all hover:bg-accent/20 hover:scale-110",
            compact ? "h-7 w-7 min-w-[28px] px-0.5 py-0" : "h-9 w-9 min-w-[36px] px-1 py-1",
          )}
          title={`Insert ${display} (${v.tone} tone)`}
          aria-label={`Insert ${display}`}
        >
          {display}
        </button>
        );
      })}
      <button
        type="button"
        onClick={() => setUppercase(!uppercase)}
        aria-pressed={uppercase}
        title={uppercase ? "Switch to lowercase" : "Switch to uppercase"}
        className={cn(
          "rounded-md border border-line bg-elevated text-xs font-bold text-muted transition-all hover:bg-accent/20",
          uppercase ? "border-accent text-accent" : "",
          compact ? "h-7 px-1.5" : "h-9 px-2.5",
        )}
      >
        {uppercase ? "aA" : "Aa"}
      </button>
      <button
        type="button"
        onClick={() => setShowAll(!showAll)}
        className={cn(
          "rounded-md border border-line bg-elevated text-xs text-muted transition-all hover:bg-accent/20",
          compact ? "h-7 px-1.5" : "h-9 px-2.5",
        )}
      >
        {showAll ? "▲" : "▼"}
      </button>
    </div>
  );
}

// Insert text at cursor position in input/textarea element (works at beginning, middle, end)
export function insertAtCursor(element: HTMLElement, text: string) {
  if (!element || !(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) return;

  const el = element as HTMLInputElement | HTMLTextAreaElement;
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  const before = el.value.substring(0, start);
  const after = el.value.substring(end);
  el.value = before + text + after;
  const newPos = start + text.length;
  el.selectionStart = newPos;
  el.selectionEnd = newPos;
  el.focus();
}
