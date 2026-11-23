"use client";

import Link from "next/link";
import { Reveal } from "@/components/motion";
import { Badge, IconTile } from "@/components/ui";

const FEATURES = [
  { title: "Neural translation", description: "Translate between English and Dangme with a purpose-trained model", emoji: "🌍" },
  { title: "Text to speech", description: "Hear every word and sentence spoken in real Dangme", emoji: "🔊" },
  { title: "Playful games", description: "Vocabulary, currency, pictures and more — each round feeds your score", emoji: "🎮" },
  { title: "Study paths", description: "Phonetics, numbers, everyday words and historic currency system", emoji: "📚" },
];

export default function AboutPage() {
  return (
    <div className="min-h-dvh">
      <Reveal>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:pt-24">
          <div className="text-center">
            <Badge tone="success" className="mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-kente-500" /> A living Dangme language & Heritage platform
            </Badge>
            <h1 className="text-4xl font-extrabold leading-[1.04] text-fg">
              About Dangme Kwēnɔ̄kĩ́
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              A language-learning platform for the Dã́ngme people.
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