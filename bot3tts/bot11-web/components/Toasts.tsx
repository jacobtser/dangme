"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TOAST_EVENT, type ToastPayload, type ToastTone } from "@/lib/feedback";
import { cn } from "@/components/ui";

type ToastItem = ToastPayload & { id: number };

const TONES: Record<ToastTone, { card: string; icon: string }> = {
  success: {
    card: "border-kente-500/35 bg-kente-500/10",
    icon: "bg-kente-500/15 text-kente-600 dark:text-kente-400",
  },
  info: {
    card: "border-info-500/30 bg-info-500/10",
    icon: "bg-info-500/15 text-info-500",
  },
  error: {
    card: "border-danger-500/35 bg-danger-500/10",
    icon: "bg-danger-500/15 text-danger-500",
  },
};

/**
 * Bottom-corner "ready" notifications. Mounted once in the root layout, so
 * every page can call `notify()` without pulling in its own state.
 */
export default function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  useEffect(() => {
    const onToast = (event: Event) => {
      const payload = (event as CustomEvent<ToastPayload>).detail;
      if (!payload?.title) return;

      const id = ++nextId.current;
      setItems((prev) => [...prev, { ...payload, id }].slice(-4));

      const timer = setTimeout(() => dismiss(id), payload.duration ?? 5000);
      timers.current.set(id, timer);
    };

    window.addEventListener(TOAST_EVENT, onToast);
    const pending = timers.current;
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    };
  }, [dismiss]);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-3 bottom-3 z-[200] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[370px]"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const tone = TONES[item.tone ?? "info"];
          return (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.97 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-[var(--shadow-float)] backdrop-blur-md",
                "bg-surface/95",
                tone.card,
              )}
              role={item.tone === "error" ? "alert" : "status"}
            >
              <span
                className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg",
                  tone.icon,
                )}
                aria-hidden
              >
                {item.icon ?? (item.tone === "error" ? "⚠️" : "✨")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-fg">{item.title}</p>
                {item.dangme && (
                  <p className="dialect mt-0.5 text-sm font-semibold text-accent">
                    {item.dangme}
                  </p>
                )}
                {item.body && (
                  <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-elevated hover:text-fg"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
