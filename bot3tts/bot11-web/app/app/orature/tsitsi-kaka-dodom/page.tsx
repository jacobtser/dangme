"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import SiteNav from "@/components/SiteNav";
import { useAudioPlayer } from "@/components/AudioPlayer";
import { Badge, EmptyState, LinkButton, Loader, cn } from "@/components/ui";
import {
  AuthError,
  currentUser,
  oratureStory,
  type OratureStoryDetail,
} from "@/lib/api";
import { tsitsiKakaDodomLesson } from "@/lib/orature-lesson";

const lesson = tsitsiKakaDodomLesson;

const TOC_GROUPS = [
  {
    label: "Before you read",
    items: [
      { id: "welcome", label: "Before you begin" },
      { id: "glance", label: "At a glance" },
      { id: "full-text", label: "Full text" },
    ],
  },
  {
    label: "Study the tale",
    items: [
      { id: "language-notes", label: "Language notes" },
      { id: "moral-lessons", label: "Moral lessons" },
      { id: "literary-devices", label: "Literary devices" },
      { id: "observations", label: "Observations" },
    ],
  },
  {
    label: "Make it yours",
    items: [
      { id: "vocabulary", label: "Vocabulary" },
      { id: "sentence-pattern", label: "Sentence pattern" },
      { id: "practice", label: "Practice" },
      { id: "discussion", label: "Discussion" },
      { id: "comments", label: "Comments" },
      { id: "check", label: "Check yourself" },
      { id: "remember", label: "Remember" },
    ],
  },
];

const SECTION_IDS = TOC_GROUPS.flatMap((group) => group.items.map((item) => item.id));

function mediaUrl(rel?: string): string | undefined {
  return rel ? `/orature/${rel}` : undefined;
}

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 border-t border-line/60 pt-10 first:border-0 first:pt-0"
    >
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-extrabold text-fg sm:text-3xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Quiet list marker. Lists here are read top to bottom, so no numbers. */
function NumberDot({ tone = "accent" }: { children?: ReactNode; tone?: "accent" | "gold" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mt-[0.6rem] h-1.5 w-1.5 shrink-0 self-start rounded-full",
        tone === "gold" ? "bg-gold-500" : "bg-accent",
      )}
    />
  );
}

function Toc({
  active,
  onNavigate,
}: {
  active: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Lesson contents" className="space-y-6">
      {TOC_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-subtle">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  onClick={onNavigate}
                  aria-current={active === item.id ? "location" : undefined}
                  className={cn(
                    "block rounded-xl px-3 py-2 text-sm transition-colors",
                    active === item.id
                      ? "bg-accent-soft font-semibold text-accent"
                      : "text-muted hover:bg-elevated hover:text-fg",
                  )}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function TsitsiKakaDodomPage() {
  const player = useAudioPlayer();
  const [phase, setPhase] = useState<"loading" | "ready" | "signedout">("loading");
  const [story, setStory] = useState<OratureStoryDetail | null>(null);
  const [storyError, setStoryError] = useState(false);
  const [active, setActive] = useState(SECTION_IDS[0]);
  const mobileTocRef = useRef<HTMLDetailsElement | null>(null);

  useEffect(() => {
    currentUser()
      .then(() => setPhase("ready"))
      .catch((e) => setPhase(e instanceof AuthError ? "signedout" : "ready"));
  }, []);

  useEffect(() => {
    if (phase !== "ready") return;
    setStoryError(false);
    oratureStory(lesson.id)
      .then((r) => setStory(r.story))
      .catch(() => setStoryError(true));
  }, [phase]);

  useEffect(() => {
    if (phase !== "ready") return;
    const onScroll = () => {
      const threshold = 130;
      let current = SECTION_IDS[0];
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= threshold) current = id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [phase]);

  const audioSrc = mediaUrl(story?.media.audio);

  return (
    <div className="min-h-dvh">
      <SiteNav active="orature" />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
        <Link
          href="/app/orature"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted transition-colors hover:text-accent"
        >
          <span aria-hidden>←</span> Back to the Orature collection
        </Link>

        <header className="relative mt-5 overflow-hidden rounded-3xl border border-gold-400/40 bg-gradient-to-br from-gold-100/80 via-surface to-surface p-6 shadow-[var(--shadow-soft)] sm:p-8 dark:from-gold-500/10 dark:via-surface dark:to-surface">
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-400 via-clay-500 to-kente-500"
          />
          <div
            aria-hidden
            className="dialect pointer-events-none absolute -right-8 -top-10 select-none text-[12rem] leading-none text-gold-500/10 sm:-right-4"
          >
            ɔ
          </div>
          <div className="relative">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
              {lesson.kicker}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone="neutral">8 parts</Badge>
              <Badge tone="neutral">Dangme &amp; English</Badge>
            </div>
            <h1 className="dialect mt-4 text-4xl font-semibold leading-tight text-fg sm:text-5xl">
              {lesson.title}
            </h1>
            <p className="mt-2 text-xl font-semibold text-accent sm:text-2xl">
              {lesson.englishTitle}
            </p>
            <p className="mt-1 text-sm font-semibold text-muted">{lesson.subtitle}</p>
            <p className="mt-5 max-w-3xl text-sm leading-7 text-muted sm:text-base">
              {lesson.welcome}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              <span>
                Told by <span className="font-semibold text-fg">{lesson.storyteller}</span>
              </span>
              <span className="hidden h-1 w-1 rounded-full bg-line-strong sm:block" aria-hidden />
              <span>Read the Dangme, then the English beneath it</span>
            </div>

            {audioSrc ? (
              <div className="mt-6 max-w-2xl rounded-2xl border border-line bg-surface/80 p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Listen to the story
                  </p>
                  <span className="text-xs text-muted">{lesson.storyteller}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      player.play({
                        src: audioSrc,
                        title: lesson.title,
                        subtitle: `Told by ${lesson.storyteller}`,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition hover:-translate-y-0.5"
                  >
                    <span aria-hidden>▶</span>
                    Listen in the player
                  </button>
                  {player.current?.src === audioSrc ? (
                    <button
                      type="button"
                      onClick={player.toggle}
                      className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition hover:border-accent hover:text-accent"
                    >
                      {player.playing ? "Pause" : "Resume"}
                    </button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-muted">
                  Keeps playing while you move through the app, and with the screen off
                  on supported phones.
                </p>
              </div>
            ) : phase === "ready" && !story && !storyError ? (
              <div className="mt-6 flex items-center gap-2 text-sm text-muted">
                <Loader size="sm" />
                <span>Loading the recording…</span>
              </div>
            ) : null}
          </div>
        </header>

        {phase === "loading" && (
          <div className="flex justify-center py-24">
            <Loader label="Opening the lesson…" size="lg" inline={false} />
          </div>
        )}

        {phase === "signedout" && (
          <div className="mt-10">
            <EmptyState
              icon="🔒"
              title="Sign in to study this lesson"
              body="Orature is part of the learning platform — sign in to read the full bilingual text and the study notes."
              action={
                <LinkButton href="/login" variant="primary">
                  Sign in
                </LinkButton>
              }
            />
          </div>
        )}

        {phase === "ready" && (
          <div className="mt-10 grid gap-10 xl:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="hidden self-start xl:block">
              <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-1">
                <p className="mb-3 px-3 text-xs font-bold uppercase tracking-[0.18em] text-fg">
                  Lesson contents
                </p>
                <Toc active={active} />
              </div>
            </aside>

            <div className="min-w-0">
              <details
                ref={mobileTocRef}
                className="mb-8 rounded-2xl border border-line bg-surface xl:hidden"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">
                  <span>On this page</span>
                  <span className="text-xs font-bold text-accent">Contents</span>
                </summary>
                <div className="border-t border-line p-3">
                  <Toc
                    active={active}
                    onNavigate={() => mobileTocRef.current?.removeAttribute("open")}
                  />
                </div>
              </details>

              <div className="max-w-3xl space-y-14">
                <Section id="welcome" eyebrow="Welcome" title="Before you begin">
                  <p className="text-sm leading-7 text-muted sm:text-base">
                    Four terms will make the lesson easier to follow, and five steps will take
                    you from the story to its language, its craft and its practice.
                  </p>

                  <h3 className="mt-6 text-lg font-bold text-fg">Four terms to know</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {lesson.terms.map((term) => (
                      <div
                        key={term.term}
                        className="rounded-2xl border border-line bg-surface p-4"
                      >
                        <p className="font-semibold text-accent">{term.term}</p>
                        <p className="mt-1.5 text-sm leading-7 text-muted">{term.body}</p>
                      </div>
                    ))}
                  </div>

                  <h3 className="mt-6 text-lg font-bold text-fg">
                    How to use this lesson
                  </h3>
                  <ol className="mt-3 space-y-2.5">
                    {lesson.howTo.map((step, i) => (
                      <li key={step} className="flex gap-3 text-sm leading-7 text-muted">
                        <NumberDot>{i + 1}</NumberDot>
                        <span className="pt-1">{step}</span>
                      </li>
                    ))}
                  </ol>
                </Section>

                <Section
                  id="glance"
                  eyebrow="The story at a glance"
                  title="Where the tale is going"
                >
                  <p className="text-sm leading-7 text-muted sm:text-base">
                    {lesson.glance.summary}
                  </p>
                  <p className="mt-6 text-xs font-bold uppercase tracking-wider text-subtle">
                    The tale moves in six steps
                  </p>
                  <ol className="mt-3 grid gap-3 sm:grid-cols-2">
                    {lesson.glance.steps.map((step, i) => (
                      <li
                        key={step.title}
                        className="rounded-2xl border border-line bg-surface p-4"
                      >
                        <div className="flex items-center gap-2.5">
                          <NumberDot tone="gold">{i + 1}</NumberDot>
                          <p className="font-semibold text-fg">{step.title}</p>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-muted">{step.body}</p>
                      </li>
                    ))}
                  </ol>
                </Section>

                <Section
                  id="full-text"
                  eyebrow="The full text"
                  title="Dangme and English, line by line"
                >
                  <p className="text-sm leading-7 text-muted sm:text-base">
                    {lesson.fullTextIntro}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
                      Dangme above
                    </span>
                    <span className="text-subtle" aria-hidden>
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-gold-400" aria-hidden />
                      English below
                    </span>
                  </div>

                  <nav
                    aria-label="Parts of the story"
                    className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]"
                  >
                    {lesson.parts.map((part) => (
                      <a
                        key={part.id}
                        href={`#${part.id}`}
                        className="shrink-0 whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
                      >
                        {part.number}. {part.title}
                      </a>
                    ))}
                  </nav>

                  <div className="mt-8 space-y-10">
                    {lesson.parts.map((part) => (
                      <article key={part.id} id={part.id} className="scroll-mt-24">
                        <div className="flex items-baseline gap-3 border-b border-line pb-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                            {part.number}
                          </span>
                          <h3 className="text-lg font-bold text-fg">{part.title}</h3>
                        </div>
                        <div className="divide-y divide-line/70">
                          {part.lines.map((line, i) => (
                            <div key={i} className="py-5">
                              <p
                                lang="ada"
                                className="dialect text-[16px] leading-8 text-fg sm:text-[17px]"
                              >
                                {line.dangme}
                              </p>
                              <p
                                lang="en"
                                className="mt-3 border-l-2 border-accent/30 pl-3 text-[15px] italic leading-7 text-muted"
                              >
                                {line.english}
                              </p>
                            </div>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                </Section>

                <Section
                  id="language-notes"
                  eyebrow="Language notes"
                  title="Why the English reads the way it does"
                >
                  <p className="text-sm leading-7 text-muted sm:text-base">
                    Dangme and English do not line up word for word. These notes show you the
                    choices behind the English, and each one is also a small lesson in Dangme.
                  </p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {lesson.languageNotes.map((note) => (
                      <div
                        key={note.term}
                        className="rounded-2xl border border-line bg-surface p-4"
                      >
                        <p
                          className={cn(
                            "font-semibold text-accent",
                            note.dangme && "dialect text-base",
                          )}
                        >
                          {note.term}
                        </p>
                        <p className="mt-1.5 text-sm leading-7 text-muted">{note.body}</p>
                      </div>
                    ))}
                  </div>
                </Section>

                <Section
                  id="moral-lessons"
                  eyebrow="Moral lessons"
                  title="What this tale teaches you"
                >
                  <ol className="mt-2 space-y-3">
                    {lesson.morals.map((moral, i) => (
                      <li
                        key={moral.title}
                        className="flex gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5"
                      >
                        <NumberDot tone="gold">{i + 1}</NumberDot>
                        <div>
                          <p className="font-semibold text-fg">{moral.title}</p>
                          <p className="mt-1 text-sm leading-7 text-muted">{moral.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Section>

                <Section
                  id="literary-devices"
                  eyebrow="Literary devices"
                  title="How the tale does its work"
                >
                  <p className="text-sm leading-7 text-muted sm:text-base">
                    Each device below says where you can find it in the text.
                  </p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {lesson.devices.map((device) => (
                      <div
                        key={device.name}
                        className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4"
                      >
                        <h3 className="font-semibold text-fg">{device.name}</h3>
                        <p className="mt-2 flex-1 text-sm leading-7 text-muted">
                          {device.body}
                        </p>
                        <p className="mt-3 border-t border-line/70 pt-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">
                          Find it in <span className="text-accent">{device.where}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </Section>

                <Section
                  id="observations"
                  eyebrow="Serious observations"
                  title="Reading beneath the story"
                >
                  <p className="text-sm leading-7 text-muted sm:text-base">
                    {lesson.observationsIntro}
                  </p>
                  <ol className="mt-6 space-y-3">
                    {lesson.observations.map((observation, i) => (
                      <li
                        key={observation.title}
                        className={cn(
                          "rounded-2xl border p-4 sm:p-5",
                          observation.reading
                            ? "border-gold-400/50 bg-gold-100/40 dark:bg-gold-500/10"
                            : "border-line bg-surface",
                        )}
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <NumberDot tone={observation.reading ? "gold" : "accent"}>
                            {i + 1}
                          </NumberDot>
                          <p className="font-semibold text-fg">{observation.title}</p>
                          {observation.reading && <Badge tone="gold">A reading</Badge>}
                        </div>
                        <p className="mt-2 text-sm leading-7 text-muted">{observation.body}</p>
                      </li>
                    ))}
                  </ol>
                </Section>

                <Section
                  id="vocabulary"
                  eyebrow="Key Dangme words"
                  title="A working vocabulary"
                >
                  <p className="text-sm leading-7 text-muted sm:text-base">
                    Meanings here are as the words are used in this story.
                  </p>
                  <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                    {lesson.vocabulary.map((item) => (
                      <div
                        key={item.words}
                        className="rounded-2xl border border-line bg-surface p-4"
                      >
                        <dt className="dialect text-base font-semibold text-fg">{item.words}</dt>
                        <dd className="mt-1 text-sm leading-6 text-muted">{item.meaning}</dd>
                      </div>
                    ))}
                  </dl>
                </Section>

                <Section
                  id="sentence-pattern"
                  eyebrow="A sentence pattern to practise"
                  title="If you live with…"
                >
                  <div className="rounded-3xl border border-gold-400/40 bg-gradient-to-br from-gold-100/70 via-surface to-surface p-5 dark:from-gold-500/10 dark:via-surface dark:to-surface sm:p-6">
                    <p className="dialect text-xl leading-9 text-fg sm:text-2xl">
                      {lesson.pattern.frame}
                    </p>
                    <p className="mt-2 text-base font-semibold text-accent">
                      {lesson.pattern.english}
                    </p>
                    <p className="mt-4 text-sm leading-7 text-muted">{lesson.pattern.body}</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {lesson.pattern.replacements.map((replacement) => (
                        <span
                          key={replacement.word}
                          className="inline-flex items-baseline gap-2 rounded-full border border-line bg-surface px-3 py-1.5"
                        >
                          <span className="dialect font-semibold text-fg">
                            {replacement.word}
                          </span>
                          <span className="text-xs text-muted">{replacement.meaning}</span>
                        </span>
                      ))}
                    </div>
                    <div className="mt-5 rounded-2xl border border-line bg-elevated/60 p-4">
                      <p className="dialect text-lg text-fg">{lesson.pattern.closing}</p>
                      <p className="mt-1 text-sm font-semibold text-muted">
                        {lesson.pattern.closingEnglish}
                      </p>
                    </div>
                  </div>
                </Section>

                <Section
                  id="practice"
                  eyebrow="Practice and performance"
                  title="Five practice steps"
                >
                  <ol className="mt-2 space-y-3">
                    {lesson.practice.map((step, i) => (
                      <li
                        key={step}
                        className="flex gap-4 rounded-2xl border border-line bg-surface p-4"
                      >
                        <NumberDot>{i + 1}</NumberDot>
                        <p className="pt-1 text-sm leading-7 text-muted">{step}</p>
                      </li>
                    ))}
                  </ol>
                </Section>

                <Section
                  id="discussion"
                  eyebrow="Discussion questions"
                  title="Talk it through"
                >
                  <ol className="mt-2 space-y-3">
                    {lesson.discussion.map((question, i) => (
                      <li
                        key={question}
                        className="flex gap-4 rounded-2xl border border-line bg-surface p-4"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                          ?
                        </span>
                        <p className="pt-1 text-sm leading-7 text-fg">{question}</p>
                      </li>
                    ))}
                  </ol>
                </Section>

                <Section
                  id="comments"
                  eyebrow="Community"
                  title="Comments & replies"
                >
                  <p className="mt-2 text-sm leading-7 text-muted">
                    Comments and replies have their own page, so they never cover the lesson.
                  </p>
                  <Link
                    href={`/app/orature/comments?story=${encodeURIComponent(lesson.id)}`}
                    className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition hover:border-accent hover:text-accent"
                  >
                    Open the comments <span aria-hidden>→</span>
                  </Link>
                </Section>

                <Section
                  id="check"
                  eyebrow="Check your understanding"
                  title="Quick questions"
                >
                  <div className="mt-2 space-y-3">
                    {lesson.comprehension.map((item, i) => (
                      <details
                        key={item.question}
                        className="group rounded-2xl border border-line bg-surface"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">
                          <span className="flex gap-3">
                            <span className="pt-0.5">{item.question}</span>
                          </span>
                          <span
                            aria-hidden
                            className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line text-accent transition-transform group-open:rotate-45"
                          >
                            +
                          </span>
                        </summary>
                        <div className="border-t border-line px-4 pb-4 pt-3 text-sm leading-7 text-muted">
                          {item.answer}
                        </div>
                      </details>
                    ))}
                  </div>
                </Section>

                <section id="remember" className="scroll-mt-24">
                  <div className="relative overflow-hidden rounded-3xl border border-gold-400/40 bg-gradient-to-br from-gold-100/80 via-surface to-surface p-6 shadow-[var(--shadow-soft)] dark:from-gold-500/10 dark:via-surface dark:to-surface sm:p-8">
                    <div
                      aria-hidden
                      className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-400 via-clay-500 to-kente-500"
                    />
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-600 dark:text-gold-300">
                      Remember
                    </p>
                    <p className="mt-3 max-w-2xl text-lg leading-8 text-fg">
                      {lesson.remember.body}
                    </p>
                    <p className="dialect mt-5 text-xl text-accent sm:text-2xl">
                      {lesson.remember.dangme}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-muted">
                      {lesson.remember.english}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <LinkButton href="/app/orature" variant="secondary">
                        Back to the collection
                      </LinkButton>
                      <LinkButton href="#full-text" variant="gold">
                        Read it again
                      </LinkButton>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}