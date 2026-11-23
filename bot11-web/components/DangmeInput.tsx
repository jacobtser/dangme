"use client";

import { useRef, useState } from "react";
import type { ReactNode } from "react";
import DangmeKeyboard, { insertAtCaret } from "@/components/DangmeKeyboard";

export default function DangmeInput({
  value,
  onChange,
  placeholder,
  rows = 4,
  className,
  action,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  /** Optional control (for example a microphone button) shown with the keyboard. */
  action?: ReactNode;
}) {
  const [show, setShow] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || "Type in Dangme…"}
        className={
          className ||
          "w-full min-h-[120px] resize-y rounded-2xl border border-line bg-surface p-4 text-base leading-7 text-fg outline-none focus:border-accent"
        }
        rows={rows}
        lang="ada"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <DangmeKeyboard
          className="min-w-[12rem] flex-1"
          show={show}
          onToggle={() => setShow((open) => !open)}
          onInsert={(character) =>
            insertAtCaret(textareaRef.current, value, character, onChange)
          }
        />
        {action}
        <button
          type="button"
          onClick={() => onChange("")}
          className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg hover:border-accent"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
