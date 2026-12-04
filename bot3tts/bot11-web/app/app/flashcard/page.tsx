"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { AuthError, getJson, postJson } from "@/lib/api";
import { Button, Card, EmptyState, Loader } from "@/components/ui";

type Q = { success: boolean; prompt?: string; options?: string[]; correct_answer?: string; word?: string; direction?: string; error?: string };

export default function FlashcardPage() {
  const [q, setQ] = useState<Q | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true); setPicked(null); setError(null);
    try {
      const data = await getJson<Q>("/api/flashcard/question");
      if (!data.success) throw new Error(data.error || "No flashcard available.");
      setQ(data);
    } catch (e) { if (e instanceof AuthError) setSignedOut(true); else setError((e as Error).message || "Could not load flashcards."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function choose(option: string) {
    if (!q || picked || !q.correct_answer) return;
    setPicked(option);
    const correct = option.trim().toLowerCase() === q.correct_answer.trim().toLowerCase();
    setTotal((n) => n + 1);
    if (correct) setScore((n) => n + 1);
    try {
      await postJson("/api/flashcard/review", { word: q.word || q.prompt, quality: correct ? 4 : 1 });
    } catch { /* review save is best-effort */ }
  }

  return (
    <div className="min-h-dvh">
      <SiteNav active="games" />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Link href="/app/subjects/words" className="text-sm font-bold text-accent hover:underline">Vocabulary</Link>
        <h1 className="mt-2 text-3xl font-bold text-fg">Flashcards</h1>
        <p className="mt-1 text-muted">Pick the answer, then review the next card. Your reviews are saved for spaced practice.</p>

        {signedOut && <EmptyState className="mt-8" title="Sign in to use flashcards" body="Flashcards save your review progress." action={<Link href="/login" className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">Sign in</Link>} />}
        {!signedOut && loading && <div className="flex justify-center py-16"><Loader label="Loading card…" size="lg" inline={false} /></div>}
        {error && <Card className="mt-8 p-6 text-center text-muted">{error}</Card>}

        {q && !loading && !error && (
          <Card className="mt-8 p-6">
            <div className="flex items-center justify-between gap-3 text-sm text-muted">
              <span>{q.direction === "english_to_dangme" ? "English → Dangme" : "Dangme → English"}</span>
              <span className="font-semibold text-fg">{score}/{total}</span>
            </div>
            <p className="mt-6 text-center text-2xl font-bold text-fg">{q.prompt}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {(q.options ?? []).map((option) => {
                const isCorrect = picked && option.trim().toLowerCase() === q.correct_answer?.trim().toLowerCase();
                const isPickedWrong = picked === option && !isCorrect;
                return (
                  <button key={option} type="button" onClick={() => void choose(option)} disabled={!!picked}
                    className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${isCorrect ? "border-green-500 bg-green-500/10 text-fg" : isPickedWrong ? "border-red-400 bg-red-500/10 text-fg" : "border-line bg-surface text-fg hover:border-accent"}`}>
                    {option}
                  </button>
                );
              })}
            </div>
            {picked && (
              <div className="mt-6 flex items-center justify-between gap-3">
                <p className="text-sm text-muted">Answer: <span className="font-semibold text-fg">{q.correct_answer}</span></p>
                <Button onClick={() => void load()}>Next card</Button>
              </div>
            )}
          </Card>
        )}
      </main>
    </div>
  );
}
