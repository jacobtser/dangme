"use client";

/**
 * Mounts the audio runtime and shows the one-time headset/tuning tip.
 *
 * The tip appears the first time any sound plays in the app (TTS, orature,
 * games). It never blocks playback, and it can be dismissed for the session or
 * turned off for good. The equaliser link lives in Settings.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { AUDIO_PLAY_EVENT, installAudioRuntime } from "@/lib/audio-eq";
import { readPreferences, updatePreferences } from "@/lib/preferences";

const SESSION_KEY = "kwenoki.audioPromptShown";

export default function AudioRuntime() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    installAudioRuntime();

    if (readPreferences().audioPromptSeen) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === "1") return;
    } catch {
      // Storage blocked: still show once per page load.
    }

    let shown = false;
    const show = () => {
      if (shown) return;
      // Once per page: dismissing must not reopen it on the next sound.
      shown = true;
      window.removeEventListener(AUDIO_PLAY_EVENT, show);
      setOpen(true);
      try {
        window.sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // ignore
      }
    };

    // The runtime announces every play, including detached `new Audio()`
    // elements (TTS, the shared story player) whose events never reach document.
    window.addEventListener(AUDIO_PLAY_EVENT, show);
    return () => window.removeEventListener(AUDIO_PLAY_EVENT, show);
  }, []);

  function dismiss(forever: boolean) {
    setOpen(false);
    if (forever) updatePreferences({ audioPromptSeen: true });
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-labelledby="audio-tip-title"
      className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-md rounded-3xl border border-line bg-surface p-5 shadow-[0_24px_80px_rgba(0,0,0,0.28)] sm:left-auto sm:right-5 sm:bottom-5"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-xl"
        >
          🎧
        </span>
        <div className="min-w-0">
          <p id="audio-tip-title" className="font-bold text-fg">
            Listen with a headset
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Dangme tones are easier to hear on headphones. You can also tune the
            sound to your device — the equaliser works for speech, orature and
            every game.
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/app/settings#audio"
          onClick={() => dismiss(true)}
          className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          Tune my sound
        </Link>
        <button
          type="button"
          onClick={() => dismiss(false)}
          className="inline-flex items-center rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={() => dismiss(true)}
          className="ml-auto text-xs font-semibold text-subtle transition-colors hover:text-fg"
        >
          Don&apos;t show again
        </button>
      </div>
    </div>
  );
}
