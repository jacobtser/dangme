"use client";

import { useCallback, useEffect, useState } from "react";
import { AuthError, pronounce, recordSession, type VocabQuestion, vocabCheck, vocabQuestion } from "@/lib/api";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, Card, EmptyState, ErrorCard, Loader, cn } from "@/components/ui";
import { Reveal } from "@/components/motion";

type Phase = "loading" | "playing" | "answered" | "signedout" | "error";

export default function VocabGame() {
  const [q, setQ] = useState<VocabQuestion | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [round, setRound] = useState(0);
  const difficulty = "medium";

  const next = useCallback(async () => {
    setPhase("loading");
    setPicked(null);
    try {
      const question = await vocabQuestion(difficulty);
      if (!question.success) throw new Error(question.error || "No question");
      setQ(question);
      setPhase("playing");
    } catch (e) {
      if (e instanceof AuthError) {
        setPhase("signedout");
      } else {
        setLoadError(e);
        setPhase("error");
      }
    }
  }, []);

  useEffect(() => {
    next();
  }, [next]);

  async function choose(option: string) {
    if (phase !== "playing" || !q) return;
    setPicked(option);
    const isRight = option.toLowerCase() === q.correct_answer.toLowerCase();
    setCorrect(isRight);
    setPhase("answered");
    if (isRight) {
      setScore((s) => s + 20);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
    }
    setRound((r) => r + 1);
    recordSession("vocab", isRight ? 20 : 0, 1, isRight ? 1 : 0);
    try {
      await vocabCheck(option, q.correct_answer, q.dangme, difficulty);
    } catch {
      /* scoring is best-effort */
    }
  }

  async function hear() {
    if (!q) return;
    try {
      const url = await pronounce(q.dangme);
      await new Audio(url).play();
    } catch {
      /* no audio for this word */
    }
  }

  return (
    <GameShell title="Vocabulary Quiz" subtitle="Match the Dangme word to its English meaning." emoji="📚">
      <ScoreBar
        items={[
          { label: "Round", value: round },
          { label: "Streak", value: streak },
          { label: "Score", value: score },
        ]}
      />

      <Card className="p-5 sm:p-8">
        {phase === "loading" && (
          <div className="flex justify-center py-16">
            <Loader label="Loading a word…" size="lg" inline={false} />
          </div>
        )}

        {phase === "signedout" && (
          <EmptyState icon="🔒" title="Sign in to play" body="The vocabulary game works best signed in." />
        )}

        {phase === "error" && <ErrorCard error={loadError} onRetry={next} title="Could not load a question" />}

        {(phase === "playing" || phase === "answered") && q && (
          <>
            <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-subtle">
              What does this mean in English?
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <p className="dialect break-words text-2xl font-semibold text-accent sm:text-4xl">{q.dangme}</p>
              <button
                type="button"
                onClick={hear}
                aria-label="Listen"
                className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg>
              </button>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {q.options.map((opt) => {
                const isPicked = picked === opt;
                const isCorrectOpt = opt.toLowerCase() === q.correct_answer.toLowerCase();
                let cls = "border-line bg-surface hover:border-accent hover:bg-accent-soft/50";
                if (phase === "answered") {
                  if (isCorrectOpt) cls = "border-kente-500 bg-kente-500/10 text-fg";
                  else if (isPicked) cls = "border-danger-500 bg-danger-500/10";
                  else cls = "border-line bg-surface opacity-50";
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => choose(opt)}
                    disabled={phase === "answered"}
                    className={cn(
                      "rounded-2xl border px-5 py-4 text-left font-semibold text-fg transition-all duration-300",
                      cls,
                    )}
                  >
                    {opt}
                    {phase === "answered" && isCorrectOpt && <span className="float-right text-kente-500">✓</span>}
                    {phase === "answered" && isPicked && !correct && <span className="float-right text-danger-500">✕</span>}
                  </button>
                );
              })}
            </div>

            {phase === "answered" && (
              <Reveal className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className={cn("font-semibold", correct ? "text-kente-500" : "text-danger-500")}>
                  {correct ? "Correct! +20" : `Not quite — it means “${q.correct_answer}”`}
                </p>
                <Button onClick={next}>Next word</Button>
              </Reveal>
            )}
          </>
        )}
      </Card>
    </GameShell>
  );
}
