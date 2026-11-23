"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import { Badge, Card, EmptyState, LinkButton, Loader, cn } from "@/components/ui";
import {
  AuthError,
  currentUser,
  oratureStories,
  oratureStory,
  type OratureStory,
  type OratureStoryDetail,
} from "@/lib/api";
import {
  TSITSI_LESSON_ID,
  TSITSI_LESSON_PATH,
  tsitsiKakaDodomLesson,
} from "@/lib/orature-lesson";

function mediaUrl(rel?: string): string | undefined {
  return rel ? `/orature/${rel}` : undefined;
}

/** Diacritic-insensitive search, so "tsitsi" finds "Tsítsí". */
function searchKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function OraturePage() {
  const router = useRouter();
  const [phase, setPhase] = useState<"loading" | "ready" | "signedout">("loading");
  const [stories, setStories] = useState<OratureStory[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<OratureStoryDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const readerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    currentUser()
      .then(() => setPhase("ready"))
      .catch((e) => setPhase(e instanceof AuthError ? "signedout" : "ready"));
  }, []);

  useEffect(() => {
    if (phase !== "ready") return;
    oratureStories()
      .then((r) => {
        setStories(r.stories ?? []);
        setError(null);
      })
      .catch((e) =>
        setError(e instanceof AuthError ? "Please sign in." : "Could not load the stories."),
      );
  }, [phase]);

  const openStory = useCallback(
    async (id: string) => {
      if (id === TSITSI_LESSON_ID) {
        router.push(TSITSI_LESSON_PATH);
        return;
      }
      setSelected(id);
      setDetail(null);
      setDetailLoading(true);
      try {
        const r = await oratureStory(id);
        setDetail(r.story);
      } catch {
        setDetail(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [router],
  );

  // On phones the story rail sits above the reader. Once the chosen story has
  // loaded (and the tapped card has finished its focus scroll), bring the
  // reader under the sticky header instead of leaving it below the fold.
  useEffect(() => {
    if (!selected || !detail) return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    const timer = window.setTimeout(() => {
      const node = readerRef.current;
      if (!node) return;
      const top = window.scrollY + node.getBoundingClientRect().top - 66;
      window.scrollTo({ top, behavior: "smooth" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selected, detail]);

  const filtered = useMemo(() => {
    const list = stories ?? [];
    const q = searchKey(query.trim());
    return list.filter((s) => {
      if (!q) return true;
      const isLesson = s.id === TSITSI_LESSON_ID;
      const haystack = [
        s.title,
        s.title_dangme ?? "",
        ...(isLesson
          ? [tsitsiKakaDodomLesson.title, tsitsiKakaDodomLesson.englishTitle]
          : []),
      ];
      return haystack.some((value) => searchKey(value).includes(q));
    });
  }, [stories, query]);

  return (
    <div className="min-h-dvh">
      <SiteNav active="orature" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-accent">Orature</p>
            <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">
              Stories of <span className="dialect text-accent">Kenney Nyanya</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
              Dangme folk tales and songs of an old master storyteller — serious, moral
              lessons carried in sound. The first full bilingual lesson is ready to study;
              more transcripts are on the way.
            </p>
          </div>
          <Badge tone="gold">Folklore collection</Badge>
        </div>

        {phase === "loading" && (
          <div className="flex justify-center py-24">
            <Loader label="Opening the story collection…" size="lg" inline={false} />
          </div>
        )}

        {phase === "signedout" && (
          <div className="mt-10">
            <EmptyState
              icon="🔒"
              title="Sign in to listen"
              body="Orature is part of the learning platform — sign in to open the story collection and study the featured lesson."
              action={
                <LinkButton href="/login" variant="primary">
                  Sign in
                </LinkButton>
              }
            />
          </div>
        )}

        {phase === "ready" && (
          <>
            {/* Featured lesson — the one complete bilingual lesson in the collection. */}
            <section className="relative mt-8 overflow-hidden rounded-3xl border border-gold-400/40 bg-gradient-to-br from-gold-100/70 via-surface to-surface p-6 shadow-[var(--shadow-soft)] sm:p-8 dark:from-gold-500/10 dark:via-surface dark:to-surface">
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-400 via-clay-500 to-kente-500"
              />
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="gold">Featured lesson</Badge>
                    <Badge tone="neutral">8 parts</Badge>
                    <Badge tone="neutral">Bilingual</Badge>
                  </div>
                  <h2 className="dialect mt-3 text-3xl font-semibold text-fg sm:text-4xl">
                    {tsitsiKakaDodomLesson.title}
                  </h2>
                  <p className="mt-1 text-lg font-semibold text-accent">
                    {tsitsiKakaDodomLesson.englishTitle}
                  </p>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
                    Read the tale line by line in Dangme and English, then explore its language
                    notes, moral lessons, literary devices and the observations beneath the story.
                  </p>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    Told by {tsitsiKakaDodomLesson.storyteller}
                  </p>
                </div>
                <LinkButton
                  href={TSITSI_LESSON_PATH}
                  variant="gold"
                  size="lg"
                  className="justify-self-start lg:justify-self-end"
                >
                  Open the full lesson <span aria-hidden>→</span>
                </LinkButton>
              </div>
            </section>

            {/* Filters */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <input
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stories…"
                aria-label="Search stories"
                className="w-full max-w-xs rounded-full border border-line bg-surface px-4 py-2.5 text-fg outline-none transition-colors focus:border-accent"
              />
            </div>

            {error && <p className="mt-6 text-sm text-red-500">{error}</p>}

            {/* Body */}
            <div className="mt-8 grid gap-6 lg:grid-cols-[340px_1fr]">
              {/* Story list — a swipeable rail on phones, a sidebar on desktop. */}
              <aside
                aria-label="Story collection"
                className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] lg:mx-0 lg:block lg:space-y-3 lg:overflow-visible lg:px-0 lg:pb-0"
              >
                {stories === null && !error && (
                  <Card className="min-w-[15rem] p-6 lg:min-w-0">
                    <Loader label="Loading the collection…" inline={false} />
                  </Card>
                )}
                {stories && filtered.length === 0 && (
                  <div className="min-w-[15rem] lg:min-w-0">
                    <EmptyState icon="🔍" title="Nothing matches" body="Try another word." />
                  </div>
                )}
                {filtered.map((s) => {
                  const isLesson = s.id === TSITSI_LESSON_ID;
                  const isOpen = s.id === selected;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => openStory(s.id)}
                      className={cn(
                        "w-full min-w-[15rem] shrink-0 snap-start rounded-2xl border border-line bg-surface p-4 text-left shadow-[var(--shadow-soft)] transition-all hover:border-line-strong lg:min-w-0 lg:shrink",
                        isOpen && "border-accent bg-elevated ring-2 ring-accent/25",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-elevated text-lg">
                          🎧
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "dialect font-bold text-fg",
                              isLesson ? "leading-snug" : "truncate",
                            )}
                          >
                            {isLesson ? tsitsiKakaDodomLesson.title : s.title}
                          </p>
                          {isLesson ? (
                            <p className="truncate text-sm text-accent">
                              {tsitsiKakaDodomLesson.englishTitle}
                            </p>
                          ) : s.title_dangme && s.title_dangme !== s.title ? (
                            <p className="dialect truncate text-sm text-accent">
                              {s.title_dangme}
                            </p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {isLesson ? (
                              <Badge tone="gold">Full lesson</Badge>
                            ) : (
                              <Badge tone="neutral">Transcript soon</Badge>
                            )}
                          </div>
                        </div>
                        {isLesson && (
                          <span aria-hidden className="ml-auto pt-1 text-accent">
                            →
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </aside>

              {/* Reader */}
              <section ref={readerRef} className="min-w-0 scroll-mt-24">
                {!selected && (
                  <Card className="p-6 text-center sm:p-10">
                    <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-elevated text-3xl">
                      📖
                    </span>
                    <p className="font-bold text-fg">Choose a story</p>
                    <p className="mt-1 text-sm text-muted">
                      Pick a title to listen. The featured lesson opens as a full reading page.
                    </p>
                  </Card>
                )}

                {selected && detailLoading && (
                  <Card className="flex items-center justify-center p-12 sm:p-16">
                    <Loader label="Loading the story…" size="lg" inline={false} />
                  </Card>
                )}

                {selected && !detailLoading && detail && (
                  <Card className="overflow-hidden">
                    <div className="border-b border-line bg-elevated/60 p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="dialect break-words text-2xl font-extrabold text-fg">
                            {detail.title}
                          </h2>
                          {detail.title_dangme && detail.title_dangme !== detail.title && (
                            <p className="dialect mt-0.5 text-lg text-accent">
                              {detail.title_dangme}
                            </p>
                          )}
                          <p className="mt-1 text-sm text-muted">
                            Told by{" "}
                            <span className="font-semibold text-fg">{detail.storyteller}</span>
                          </p>
                          {detail.tags?.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {detail.tags.map((tag) => (
                                <Badge key={tag} tone="neutral">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 p-4 sm:p-6">
                      {detail.media.audio ? (
                        <audio
                          controls
                          preload="metadata"
                          className="w-full"
                          src={mediaUrl(detail.media.audio)}
                          aria-label={`${detail.title} story audio`}
                        />
                      ) : (
                        <p className="text-sm text-muted">Audio coming soon.</p>
                      )}

                      <div className="rounded-2xl border border-gold-400/40 bg-gold-100/60 p-5 dark:bg-gold-500/10">
                        <div className="flex items-start gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gold-400/40 bg-surface text-lg">
                            📝
                          </span>
                          <div>
                            <div className="flex flex-col gap-2">
                              <p className="text-xs font-bold uppercase tracking-wider text-gold-600 dark:text-gold-300">
                                {String(detail.transcripts.dangme.status) === "available" ? "Dangme transcript" : String(detail.transcripts.english.status) === "available" ? "English translation" : "Transcript in preparation"}
                              </p>
                              {detail.transcripts.dangme.text
                                ? <p className="font-mono text-xs text-muted break-all">{detail.transcripts.dangme.text}</p>
                                : null}
                              {detail.transcripts.english.text
                                ? <p className="font-mono text-xs text-muted break-all">{detail.transcripts.english.text}</p>
                                : null}
                              <Badge tone="gold">{detail.transcripts.dangme.status}
                                {detail.transcripts.english.status !== "pending"
                                  ? `/ ${detail.transcripts.english.status}`
                                  : ""}</Badge>
                            </div>
                            <p className="mt-1 text-sm leading-7 text-fg">
                              We are still working on the transcriptions and transaltions of this, kindly listen to{" "}
                              <span className="font-semibold">{detail.storyteller}</span> tell it.
                            </p>
                            <p className="mt-2 text-xs text-muted">
                              New lessons are published one story at a time.
                            </p>
                          </div>
                        </div>
                      </div>

                      {detail.moral ? (
                        <div className="rounded-2xl border border-gold-400/40 bg-gold-100/60 p-4 dark:bg-gold-500/10">
                          <p className="text-xs font-bold uppercase tracking-wider text-gold-600 dark:text-gold-300">
                            Moral of the story
                          </p>
                          <p className="mt-1 text-fg">{detail.moral}</p>
                        </div>
                      ) : null}
                    </div>
                  </Card>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}