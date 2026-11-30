"use client";

import { useEffect, useMemo, useState } from "react";
import data from "@/lib/waiting-words.json";

type Word = { dangme: string; english: string };

/**
 * Something worth reading while a slow request finishes.
 *
 * Every Dangme word here comes from the reviewed picture library or the
 * word strip the owner chose for the home page; only the English jokes
 * around them are written for the app.
 */
const PROMPTS: ((w: Word) => string)[] = [
  (w) => `Big word, short wait. How does a Dangme speaker say “${w.english}”?`,
  (w) => `Our free server is stretching its legs. Meanwhile, “${w.english}” in Dangme is…`,
  (w) => `Here is one to impress your grandmother: “${w.english}”.`,
  (w) => `This page is taking the scenic route. Learn a word on the way: “${w.english}”.`,
  (w) => `Fun fact while you wait: the ${w.english} has its own Dangme name.`,
  (w) => `Loading… and learning. Can you guess the Dangme for “${w.english}”?`,
];

const SPECIAL = {
  prompt: "Do you know what a Dangme speaker says when a page loads this slowly? It means “for God's sake!”",
  answer: "Kóō!",
};

const ROTATE_MS = 5200;
const REVEAL_MS = 2200;

function shuffled<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  let state = seed || 1;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    state = (state * 16807) % 2147483647;
    const j = state % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function WaitingWords({ label }: { label?: string }) {
  const words = useMemo(() => shuffled((data as { words: Word[] }).words, Date.now() % 100000), []);
  const [index, setIndex] = useState(-1); // -1: the "kóō!" card first
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
    const reveal = window.setTimeout(() => setRevealed(true), REVEAL_MS);
    const next = window.setTimeout(() => setIndex((i) => i + 1), ROTATE_MS);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(next);
    };
  }, [index]);

  const word = index >= 0 ? words[index % words.length] : null;
  const prompt = word ? PROMPTS[index % PROMPTS.length](word) : SPECIAL.prompt;
  const answer = word ? word.dangme : SPECIAL.answer;

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-line bg-surface p-5 text-left" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-96.png" alt="" className="h-7 w-7 animate-pulse rounded-full" />
        <span>{label || "Loading…"}</span>
      </div>
      <button
        type="button"
        onClick={() => (revealed ? setIndex((i) => i + 1) : setRevealed(true))}
        className="mt-4 block w-full text-left"
        aria-label={revealed ? "Show another word" : "Show the Dangme word"}
      >
        <p className="text-fg">{prompt}</p>
        <p
          className={`dialect mt-3 min-h-[2.5rem] text-3xl text-accent transition-opacity duration-500 ${
            revealed ? "opacity-100" : "opacity-0"
          }`}
        >
          {answer}
        </p>
        <p className="mt-2 text-xs text-subtle">{revealed ? "Tap for another" : "Tap to reveal"}</p>
      </button>
    </div>
  );
}
