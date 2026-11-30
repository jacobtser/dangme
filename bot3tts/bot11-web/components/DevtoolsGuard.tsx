"use client";

import { useEffect } from "react";

/**
 * Best-effort deterrent against casual source inspection.
 *
 * No web page can truly disable browser developer tools: the browser owns
 * them. This blocks the usual shortcuts, the context menu outside form fields
 * and links, and image dragging, and leaves a short console note. It is
 * deliberately gentle — copying lesson text, opening a link in a new tab and
 * using a screen reader all keep working.
 */
export default function DevtoolsGuard() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const inspect =
        event.key === "F12" ||
        (event.ctrlKey && event.shiftKey && ["i", "j", "c"].includes(key)) ||
        (event.metaKey && event.altKey && ["i", "j", "c"].includes(key)) ||
        ((event.ctrlKey || event.metaKey) && key === "u") ||
        ((event.ctrlKey || event.metaKey) && key === "s");
      if (inspect) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onContextMenu = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], a")) return;
      event.preventDefault();
    };

    const onDragStart = (event: DragEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "IMG") event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("dragstart", onDragStart);

    console.log(
      "%cKwēnɔ̄kĩ́",
      "color:#b45309;font-size:16px;font-weight:700;letter-spacing:0.04em",
    );
    console.log(
      "%cThis is a learning app. Please use the lessons rather than the source. " +
        "If a word or translation is wrong, send a correction inside the app — it helps every learner.",
      "color:#6b7280;line-height:1.6",
    );

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("dragstart", onDragStart);
    };
  }, []);

  return null;
}
