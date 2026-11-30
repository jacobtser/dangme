"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import TodayBanner from "@/components/TodayBanner";
import HolidayCalendar from "@/components/HolidayCalendar";
import { Reveal, Stagger, StaggerItem, MotionCard } from "@/components/motion";
import { Badge, IconTile, LinkButton, SectionTitle } from "@/components/ui";

const FEATURES = [
  {
    title: "Translation",
    body: "Translate between English and Dangme.",
    icon: "M3 5h12M9 3v2m3.5 6L9 21l-3.5-9M5 12h8m6-7v2m0 8v2m-2-6l2 2 2-2",
  },
  {
    title: "Text to speech",
    body: "Hear words and sentences in Dangme with tone-aware pronunciation.",
    icon: "M11 5 6 9H3v6h3l5 4V5zm4 3a5 5 0 0 1 0 8",
  },
  {
    title: "Games",
    body: "Vocabulary, currency, pictures, spelling and more, with scores for each round.",
    icon: "M6 12h4m-2-2v4m7-1h.01M17 9h.01M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  },
  {
    title: "Study paths",
    body: "Phonetics, numbers, everyday words and the historic Dangme currency system.",
    icon: "M12 6.5 4 4v13l8 2.5 8-2.5V4l-8 2.5zM12 6.5V19",
  },
];

const WORDS = [
  { dg: "jajélɔ̄", en: "flibbertigibbet" },
  { dg: "òdùgbùm", en: "hildegardia seeds" },
  { dg: "kóō!", en: "for God sake!" },
  { dg: "dòódòó tsìlē", en: "water lily" },
  { dg: "obusumakete", en: "panther chameleon" },
  { dg: "adodongmatsĩ́", en: "thread-waisted wasp" },
  { dg: "mũɔ̃mṹĩ́", en: "okro" },
  { dg: "tītā", en: "mandible" },
  { dg: "sɔ̃̄tɛ́", en: "anvil" },
  { dg: "òpléú", en: "squirrel" },
  { dg: "àgɛ̀wúlòló", en: "date palm" }

];

export default function Home() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main>
        {!ready && (
          <section className="mx-auto max-w-4xl px-4 pt-10 text-center">
            <img src="/logo-512.png" alt="Dangme Klã́mã́ logo" className="animate-logo-reveal mx-auto h-auto w-full max-w-xs md:max-w-sm drop-shadow-xl" />
          </section>
        )}

        {/* ---------------------------------------------------------- Hero -- */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:pt-24">
          <Reveal>
            <Badge tone="success" className="mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-kente-500" /> A living Dangme language platform
            </Badge>
            <h1 className="text-4xl font-extrabold leading-[1.04] text-fg sm:text-5xl md:text-[3.4rem]">
              Learn Dangme the way it&rsquo;s
              <span className="text-gradient"> actually spoken</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              Translate, listen and play with Dangme text and speech. Free for
              every learner.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <LinkButton href="/login?register=1" size="lg">
                Start learning free
              </LinkButton>
              <LinkButton href="/translate" size="lg" variant="secondary">
                Try a translation
              </LinkButton>
              <LinkButton href="/translate/voice" size="lg" variant="secondary">
                🎙️ Speak to translate
              </LinkButton>
            </div>
            <p className="mt-4 text-sm text-subtle">
              Free for learners and classrooms.
            </p>
            <div className="mt-6">
              <TodayBanner variant="compact" />
            </div>
          </Reveal>

          <Reveal delay={0.1} className="relative">
            <div className="rounded-[1.9rem] border border-line bg-surface p-2 shadow-[var(--shadow-card)]">
              <div className="rounded-[1.5rem] bg-gradient-to-br from-clay-500 via-clay-600 to-clay-800 p-6 text-white">
                <div className="mb-4 flex items-center justify-between text-xs font-medium text-white/80">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-white/80" /> Live translator
                  </span>
                  <span>EN → Dangme</span>
                </div>
                <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/60">English</p>
                  <p className="mt-1 text-lg font-semibold">Good evening, how are you?</p>
                </div>
                <div className="mt-3 rounded-2xl bg-white p-4 text-ink-900">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Dangme</p>
                  <p className="dialect mt-1 text-2xl text-clay-700">Í táá mo ámā, kɛ o ngɛ́ kɛɛ̄?</p>
                </div>
                <button className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/25">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5 6 9H3v6h3l5 4V5z" />
                    <path d="M16 9a4 4 0 0 1 0 6" />
                  </svg>
                  Hear it spoken
                </button>
              </div>
            </div>

          </Reveal>
        </section>

        {/* -------------------------------------------------- Dialect strip -- */}
        <section className="border-y border-line bg-surface/50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-4 px-4 py-6 text-center sm:px-6">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-subtle">
              A language of the Dangme people
            </span>
            {WORDS.map((w) => (
              <span key={w.dg} className="flex items-baseline gap-2">
                <span className="dialect text-xl text-accent">{w.dg}</span>
                <span className="text-sm text-subtle">{w.en}</span>
              </span>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------ Calendar -- */}
        <section
          id="calendar"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 md:py-20"
        >
          <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
            <Reveal>
              <SectionTitle
                eyebrow="Time & seasons"
                title="Know the day, the month and the holiday"
                body="Dangme names every day and month. The calendar marks Ghana's public holidays and wider observances, and each date is shown in both languages."
              />
              <div className="mt-5 flex flex-wrap gap-2">
                <LinkButton href="/app/quiz/time" variant="secondary">
                  Play Time &amp; Seasons
                </LinkButton>
                <LinkButton href="/app/study" variant="secondary">
                  Study calendar words
                </LinkButton>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-subtle">
                Tap a gold day to read its greeting in English and Dã́ngme. The
                “Coming up” list jumps straight to the next holiday.
              </p>
            </Reveal>
            <Reveal delay={0.1}>
              <HolidayCalendar />
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------ Features -- */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <Reveal>
            <SectionTitle
              eyebrow="Learn Dangme"
              title="Translation, speech and practice"
              body="Translate, listen and practise Dangme in one place."
            />
          </Reveal>
          <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <StaggerItem key={f.title} className="h-full">
                <MotionCard className="group h-full rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)] transition-colors duration-300 hover:border-line-strong">
                  <IconTile className="text-accent transition-colors duration-300 group-hover:bg-clay-500 group-hover:text-white">
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={f.icon} />
                    </svg>
                  </IconTile>
                  <h3 className="mt-4 text-lg font-bold text-fg">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
                </MotionCard>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* ---------------------------------------------------------- CTA --- */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-clay-600 via-clay-700 to-clay-900 px-8 py-12 text-center text-white shadow-[var(--shadow-float)] md:px-16 md:py-16">
              <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold-500/20 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-kente-500/20 blur-3xl" />
              <div className="relative">
                <h2 className="mx-auto max-w-2xl text-3xl font-extrabold md:text-4xl">
                  Start speaking Dã́ngme today!
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-white/80">
                  Create a free account and translate your first sentence.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <Link href="/login?register=1" className="rounded-full bg-white px-7 py-3.5 font-semibold text-clay-700 shadow-lg transition hover:-translate-y-0.5">
                    Create free account
                  </Link>
                  <Link href="/translate" className="rounded-full border border-white/40 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10">
                    Try the translator
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-subtle sm:flex-row sm:px-6">
          <p>© Nikola {new Date().getFullYear()}</p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/translate" className="transition-colors hover:text-accent">Translate</Link>
            <Link href="/app" className="transition-colors hover:text-accent">Games</Link>
            <Link href="/connect" className="transition-colors hover:text-accent">Phone</Link>
            <Link href="/ideas" className="transition-colors hover:text-accent">Ideas</Link>
            <Link href="/terms" className="transition-colors hover:text-accent">Terms</Link>
            <Link href="/login" className="transition-colors hover:text-accent">Sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
