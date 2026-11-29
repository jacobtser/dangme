"use client";

import Link from "next/link";
import { Reveal } from "@/components/motion";
import { Badge, IconTile } from "@/components/ui";

const FEATURES = [
  { title: "Translation", description: "Translate between English and Dangme", emoji: "🌍" },
  { title: "Text to speech", description: "Hear words and sentences spoken in Dangme", emoji: "🔊" },
  { title: "Games", description: "Vocabulary, currency, pictures and more, with scores for each round", emoji: "🎮" },
  { title: "Study paths", description: "Phonetics, numbers, everyday words and the historic currency system", emoji: "📚" },
];

export default function AboutPage() {
  return (
    <div className="min-h-dvh">
      <Reveal>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:pt-24">
          <div className="text-center">
            <Badge tone="success" className="mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-kente-500" /> Dangme language and heritage
            </Badge>
            <h1 className="text-4xl font-extrabold leading-[1.04] text-fg">
              About Dangme Kwēnɔ̄kĩ́
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              Translate, listen and study Dã́ngme.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-soft)]">
                <IconTile size="lg">{f.emoji}</IconTile>
                <h3 className="mt-2 text-lg font-bold text-fg">{f.title}</h3>
                <p className="mt-1 text-sm text-muted">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </Reveal>

      <footer className="border-t border-line mt-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-subtle sm:flex-row sm:px-6">
          <p>© Nikola {new Date().getFullYear()} </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/login" className="transition-colors hover:text-accent">Sign in</Link>
            <Link href="/translate" className="transition-colors hover:text-accent">Translator</Link>
            <Link href="/leaderboard" className="transition-colors hover:text-accent">Leaderboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}