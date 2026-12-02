"use client";

import Link from "next/link";
import { PlayerControls, useAudioPlayer, type AudioTrack } from "@/components/AudioPlayer";

/**
 * Listen + discuss controls for one orature story.
 *
 * Audio always goes through the app-wide player, so it keeps playing while
 * the learner moves to another module (and, on supported phones, with the
 * screen off). While this story plays, the full controls show here too:
 * previous/next story, back and forward 10 seconds, seek and speed.
 */
export default function StoryAudioControls({
  storyId,
  src,
  title,
  storyteller,
  queue,
}: {
  storyId: string;
  src?: string;
  title: string;
  storyteller?: string;
  /** Every story, in list order, for Previous and Next. */
  queue?: AudioTrack[];
}) {
  const player = useAudioPlayer();
  const isCurrent = Boolean(src) && player.current?.src === src;

  return (
    <div className="rounded-2xl border border-line bg-surface/80 p-4">
      {isCurrent ? (
        <PlayerControls />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {src ? (
            <button
              type="button"
              onClick={() =>
                player.play(
                  { src, title, subtitle: storyteller ? `Told by ${storyteller}` : undefined },
                  queue,
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-strong"
            >
              <span aria-hidden>▶</span>
              Listen
            </button>
          ) : (
            <span className="text-sm text-muted">The recording is not available yet.</span>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <p className="text-xs text-muted">
          {src ? "Keeps playing while you use other parts of the app. Headphones help with tone." : ""}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app/settings#audio"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-fg transition hover:border-accent hover:text-accent"
          >
            Tune sound
          </Link>
          <Link
            href={`/app/orature/comments?story=${encodeURIComponent(storyId)}`}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-fg transition hover:border-accent hover:text-accent"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
            Comments
          </Link>
        </div>
      </div>
    </div>
  );
}
