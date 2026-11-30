"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import TodayBanner from "@/components/TodayBanner";
import { Reveal } from "@/components/motion";
import { LinkButton } from "@/components/ui";
import { timeGreeting, type Greeting } from "@/lib/greetings";

const FEATURES = [
  {
    title: "Translation",
    href: "/translate",
    icon: "M3 5h12M9 3v2m3.5 6L9 21l-3.5-9M5 12h8m6-7v2m0 8v2m-2-6l2 2 2-2",
  },
  {
    title: "Text to speech",
    href: "/translate/voice",
    icon: "M11 5 6 9H3v6h3l5 4V5zm4 3a5 5 0 0 1 0 8",
  },
  {
    title: "Games",
    href: "/app",
    icon: "M6 12h4m-2-2v4m7-1h.01M17 9h.01M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  },
  {
    title: "Study",
    href: "/app/study",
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
  { dg: "àgɛ̀wúlòló", en: "date palm" },
];

export default function Home() {
  const [greeting, setGreeting] = useState<Greeting | null>(null);

  useEffect(() => {
    setGreeting(timeGreeting(new Date()));
  }, []);

  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main>
        <section className="relative overflow-x-clip px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-12">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(70%_55%_at_50%_0%,color-mix(in_oklab,var(--accent)_12%,transparent),transparent_72%)]"
          />
          <div className="mx-auto max-w-4xl">
            <Reveal>
              <h1 className="max-w-3xl text-[clamp(2.6rem,11vw,5.5rem)] leading-[0.94] tracking-[-0.04em] text-fg">
                <span className="dialect block font-normal">{greeting?.dangme ?? "Í ngã́ã́ mo"}</span>
                <span className="mt-3 block text-[clamp(1.2rem,4.5vw,2.2rem)] font-medium leading-[1.2] tracking-[-0.02em] text-muted">
                  {greeting?.english ?? "Good morning"}
                </span>
              </h1>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <LinkButton href="/login?register=1" size="lg" className="w-full sm:w-auto">
                  Start learning free
                </LinkButton>
                <LinkButton href="/translate" size="lg" variant="secondary" className="w-full sm:w-auto">
                  Try a translation
                </LinkButton>
                <LinkButton
                  href="/translate/voice"
                  size="lg"
                  variant="ghost"
                  className="w-full justify-start px-2 sm:w-auto sm:justify-center sm:px-6"
                >
                  <svg
                    className="h-4 w-4 text-accent"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <path d="M12 19v3" />
                  </svg>
                  Speak to translate
                </LinkButton>
              </div>

              <div className="mt-6">
                <TodayBanner variant="compact" />
              </div>
            </Reveal>
          </div>
        </section>

        <section className="border-y border-line bg-surface/40">
          <div className="mx-auto flex max-w-6xl gap-x-8 gap-y-3 overflow-x-auto px-4 py-5 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-6">
            {WORDS.map((w) => (
              <span key={w.dg} className="flex shrink-0 items-baseline gap-2">
                <span className="dialect text-lg text-accent sm:text-xl">{w.dg}</span>
                <span className="text-sm text-subtle">{w.en}</span>
              </span>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <Link
                key={f.title}
                href={f.href}
                className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors duration-200 hover:border-line-strong hover:bg-elevated"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-elevated text-accent transition-colors duration-200 group-hover:bg-clay-500 group-hover:text-white">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={f.icon} />
                  </svg>
                </span>
                <span className="font-semibold text-fg">{f.title}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-clay-600 via-clay-700 to-clay-900 px-6 py-10 text-center text-white shadow-[var(--shadow-float)] sm:px-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold-500/20 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-16 -left-10 h-56 w-56 rounded-full bg-kente-500/20 blur-3xl" aria-hidden />
            <div className="relative flex flex-wrap justify-center gap-3">
              <Link href="/login?register=1" className="rounded-full bg-white px-7 py-3.5 font-semibold text-clay-700 shadow-lg transition hover:-translate-y-0.5">
                Create free account
              </Link>
              <Link href="/translate" className="rounded-full border border-white/40 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10">
                Try the translator
              </Link>
            </div>
          </div>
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
