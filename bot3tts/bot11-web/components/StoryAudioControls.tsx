"use client";

import Link from "next/link";
import { useAudioPlayer } from "@/components/AudioPlayer";

/**
 * Listen + discuss controls for one orature story.
 *
 * Audio always goes through the app-wide player, so it keeps playing while
 * the learner moves to another module (and, on supported phones, with the
 * screen off). There is no native <audio controls> element here on purpose:
 * that element offers a "Download" menu, and story audio stays in the app.
 */
export default function StoryAudioControls({
  storyId,
  src,
  title,
  storyteller,
}: {
  storyId: string;
  src?: string;
  title: string;
  storyteller?: string;
}) {
  const player = useAudioPlayer();
  const isCurrent = Boolean(src) && player.current?.src === src;

  return (
    <div className="rounded-2xl border border-line bg-surface/80 p-4">
      <div className="flex flex-wrap items-center gap-2">
        {src ? (
          isCurrent ? (
            <button
              type="button"
              onClick={player.toggle}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition hover:-translate-y-0.5"
            >
              <span aria-hidden>{player.playing ? "❚❚" : "▶"}</span>
              {player.playing ? "Pause" : "Resume"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                player.play({
                  src,
                  title,
                  subtitle: storyteller ? `Told by ${storyteller}` : undefined,
                })
              }
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition hover:-translate-y-0.5"
            >
              <span aria-hidden>▶</span>
              Listen
            </button>
          )
        ) : (
          <span className="text-sm text-muted">The recording is not available yet.</span>
        )}

        <Link
          href={`/app/orature/comments?story=${encodeURIComponent(storyId)}`}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition hover:border-accent hover:text-accent"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          </svg>
          Comments
        </Link>
      </div>
      {src ? (
        <p className="mt-2 text-xs text-muted">
          The story keeps playing while you use other parts of the app.
        </p>
      ) : null}
    </div>
  );
}
