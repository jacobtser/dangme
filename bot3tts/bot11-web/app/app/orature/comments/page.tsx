import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import StoryDiscussion from "@/components/StoryDiscussion";

export const metadata = { title: "Story comments" };

/**
 * One page per story for comments and replies, so the discussion never sits
 * on top of the lesson, the reader or the audio player.
 */
export default async function StoryCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ story?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.story) ? params.story[0] : params.story;
  const storyId = (raw ?? "").trim().slice(0, 120);

  return (
    <div className="min-h-dvh">
      <SiteNav active="orature" />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
        <Link
          href="/app/orature"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted transition-colors hover:text-accent"
        >
          <span aria-hidden>←</span> Back to the stories
        </Link>
        <StoryDiscussion storyId={storyId} />
      </main>
    </div>
  );
}
