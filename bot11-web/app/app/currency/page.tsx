"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, type CurrencyQuestion, currencyCheck, currencyQuestion, recordSession } from "@/lib/api";

type Phase = "loading" | "playing" | "answered" | "signedout" | "error";
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function CurrencyGame() {
  const [level, setLevel] = useState(1);
  const [format, setFormat] = useState<"numerals" | "words">("numerals");
  const [q, setQ] = useState<CurrencyQuestion | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [levelUp, setLevelUp] = useState(false);

  const load = useCallback(async () => {
    setPhase("loading");
    setPicked(null);
    setLevelUp(false);
    try {
      const question = await currencyQuestion(level, format);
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
  }, [level, format]);

  useEffect(() => {
    load();
  }, [load]);

  async function choose(opt: string) {
    if (!q || phase !== "playing") return;
    setPicked(opt);
    const ok = opt.toLowerCase() === q.correct_answer.toLowerCase();
    setCorrect(ok);
    setPhase("answered");
    recordSession("currency", ok ? 10 : 0, 1, ok ? 1 : 0);
    try {
      const res = await currencyCheck(opt, q.correct_answer, level, format);
      setScore(res.score);
      setStreak(res.streak);
      setLevelUp(!!res.level_up);
    } catch {
      if (ok) setScore((s) => s + 10);
    }
  }

  return (
    <GameShell title="Dangme currency" subtitle="The historic cowrie-shell money system — convert and compare." emoji="">
      <div className="mb-5 flex flex-wrap gap-3">
        <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent">
          {LEVELS.map((l) => (
            <option key={l} value={l}>Level {l}</option>
          ))}
        </select>
        <div className="flex rounded-full border border-line bg-surface p-1">
          {(["numerals", "words"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFormat(f)} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition", format === f ? "bg-gradient-to-br from-clay-500 to-clay-700 text-white" : "text-muted hover:text-fg")}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {phase === "loading" && <Spinner label="Loading…" />}
      {phase === "signedout" && <SignInPrompt message="Sign in to play the currency game." />}
      {phase === "error" && <ErrorCard error={loadError} onRetry={load} title="Could not load a question" />}

      {(phase === "playing" || phase === "answered") && q && (
        <>
          <ScoreBar items={[{ label: "Score", value: score }, { label: "Streak", value: streak }]} />
          <Card className="p-5 sm:p-8">
            <p className="break-words text-center text-xl font-semibold text-accent sm:text-2xl">{q.question}</p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {q.options.map((opt) => {
                const isAnswer = opt.toLowerCase() === q.correct_answer.toLowerCase();
                const state =
                  phase === "answered"
                    ? isAnswer
                      ? "border-kente-500 bg-kente-500/10"
                      : picked === opt
                        ? "border-danger-500 bg-danger-500/10"
                        : "border-line opacity-50"
                    : "border-line bg-surface hover:border-accent";
                return (
                  <button key={opt} type="button" onClick={() => choose(opt)} disabled={phase !== "playing"} className={cn("dialect rounded-2xl border px-5 py-4 text-lg font-semibold text-fg transition", state)}>
                    {opt}
                  </button>
                );
              })}
            </div>

            {phase === "answered" && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className={cn("font-semibold", correct ? "text-kente-500" : "text-danger-500")}>
                  {correct ? "Correct!" : `Answer: ${q.correct_answer}`}
                  {levelUp ? " · Level up!" : ""}
                </p>
                <Button onClick={load}>Next</Button>
              </div>
            )}
          </Card>
        </>
      )}
    </GameShell>
  );
}
