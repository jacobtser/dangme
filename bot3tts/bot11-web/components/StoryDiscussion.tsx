"use client";

import { useEffect, useState } from "react";
import { useAudioPlayer } from "@/components/AudioPlayer";
import StoryComments from "@/components/StoryComments";
import { EmptyState, LinkButton } from "@/components/ui";
import { oratureStory, type OratureStoryDetail } from "@/lib/api";

export default function StoryDiscussion({ storyId }: { storyId: string }) {
  const player = useAudioPlayer();
  const [story, setStory] = useState<OratureStoryDetail | null>(null);

  useEffect(() => {
    if (!storyId) return;
    let alive = true;
    oratureStory(storyId)
      .then((r) => {
        if (alive) setStory(r.story);
      })
      .catch(() => {
        if (alive) setStory(null);
      });
    return () => {
      alive = false;
    };
  }, [storyId]);

  if (!storyId) {
    return (
      <div className="mt-10">
        <EmptyState
          icon="💬"
          title="Choose a story first"
          body="Open a story in Orature, then tap Comments to join its discussion."
          action={
            <LinkButton href="/app/orature" variant="primary">
              Go to Orature
            </LinkButton>
          }
        />
      </div>
    );
  }

  const src = story?.media.audio ? `/orature/${story.media.audio}` : undefined;
  const isCurrent = Boolean(src) && player.current?.src === src;

  return (
    <>
      <header className="mt-5 border-b border-line pb-5">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Comments</p>
        <h1 className="dialect mt-1 break-words text-2xl font-extrabold text-fg sm:text-3xl">
          {story?.title ?? "Story discussion"}
        </h1>
        {story?.storyteller ? (
          <p className="mt-1 text-sm text-muted">Told by {story.storyteller}</p>
        ) : null}
        {src ? (
          <button
            type="button"
            onClick={() =>
              isCurrent
                ? player.toggle()
                : player.play({
                    src,
                    title: story?.title ?? "Story",
                    subtitle: story?.storyteller ? `Told by ${story.storyteller}` : undefined,
                  })
            }
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition hover:border-accent hover:text-accent"
          >
            <span aria-hidden>{isCurrent && player.playing ? "❚❚" : "▶"}</span>
            {isCurrent ? (player.playing ? "Pause" : "Resume") : "Listen while you read"}
          </button>
        ) : null}
        <p className="mt-3 text-sm text-muted">
          Share what you heard, ask about a word, or answer someone. Keep it kind and on the story.
        </p>
      </header>
      <StoryComments storyId={storyId} />
    </>
  );
}
