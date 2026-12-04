"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getJson } from "@/lib/api";
import { Card } from "@/components/ui";

type VocabQ = { success?: boolean; english?: string; dangme?: string; correct_answer?: string; options?: string[] };

export default function DailyWordCard() {
  const [word, setWord] = useState<{ english: string; dangme: string } | null>(null);

  useEffect(() => {
    // deterministic daily pick via a stable endpoint; falls back silently
    getJson<VocabQ>("/api/vocab-game/question?difficulty=easy")
      .then((d) => {
        const english = d.english || d.correct_answer || "";
        const dangme = d.dangme || (Array.isArray(d.options) ? d.options[0] : "") || "";
        if (english && dangme) setWord({ english, dangme });
      })
      .catch(() => {});
  }, []);

  return (
    <Card className="p-5">
      <p className="text-xs font-bold uppercase tracking-wide text-subtle">Quick practice</p>
      <h2 className="mt-2 text-lg font-bold text-fg">Try a word</h2>
      {word ? (
        <p className="mt-2 text-muted"><span className="font-semibold text-fg">{word.dangme}</span> <span className="text-subtle">—</span> {word.english}</p>
      ) : (
        <p className="mt-2 text-muted">A fresh word is waiting in the vocabulary game.</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/app/vocab" className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-fg hover:border-accent hover:text-accent">Vocabulary</Link>
        <Link href="/app/flashcard" className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-fg hover:border-accent hover:text-accent">Flashcards</Link>
        <Link href="/app/progress" className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-fg hover:border-accent hover:text-accent">My progress</Link>
      </div>
    </Card>
  );
}
