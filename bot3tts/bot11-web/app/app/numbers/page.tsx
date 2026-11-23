"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import LevelPicker from "@/components/LevelPicker";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, type NumberQuestion, numberCheck, numberQuestion, pronounce, recordSession } from "@/lib/api";
import { useGameSession } from "@/lib/levels";

type Phase = "loading" | "playing" | "answered" | "signedout" | "error";

const MODES: { key: string; label: string; audio: boolean }[] = [
  { key: "visual_english_to_dangme", label: "English → Dangme (visual)", audio: false },
  { key: "visual_dangme_to_english", label: "Dangme → English (visual)", audio: false },
  { key: "dangme_to_english_visual", label: "Dangme audio → English", audio: true },
  { key: "dangme_to_english_tts", label: "Dangme audio → English (tap options)", audio: true },
  { key: "dangme_to_dangme_visual", label: "Dangme audio → Dangme", audio: true },
  { key: "english_to_dangme_visual", label: "English audio → Dangme", audio: true },
  { key: "english_to_dangme_tts", label: "English audio → Dangme (tap options)", audio: true },
];
const LEVELS = [1, 2, 3, 4, 5];

export default function NumbersGame() {
  const [mode, setMode] = useState("visual_english_to_dangme");
  const [level, setLevel] = useState(1);
  const [q, setQ] = useState<NumberQuestion | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  const load = useCallback(async () => {
    setPhase("loading");
    setPicked(null);
    try {
      const question = await numberQuestion(mode, level);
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
  }, [mode, level]);

  useEffect(() => {
    load();
  }, [load]);

  async function choose(opt: string) {
    if (!q || phase !== "playing") return;
    setPicked(opt);
    const ok = opt.toLowerCase() === q.correct_answer.toLowerCase();
    setCorrect(ok);
    setPhase("answered");
    recordSession("number", ok ? 10 : 0, 1, ok ? 1 : 0);
    try {
      const res = await numberCheck(opt, q.correct_answer, q.level, q.multiplier, q.mode);
      setScore(res.score);
      setStreak(res.streak);
    } catch {
      /* offline scoring fallback */
      if (ok) {
        setScore((s) => s + 10);
        setStreak((s) => s + 1);
      } else setStreak(0);
    }
  }

  async function playPrompt() {
    if (!q) return;
    try {
      // The backend routes numbers (figures *and* written English number
      // words) through the dedicated number-WAV engine, so `17` and
      // `seventeen` both play the recorded number files.
      const url = await pronounce(q.prompt_audio_text || q.prompt_display || q.english || String(q.number));
      new Audio(url).play();
    } catch {
      /* pronunciation is best-effort */
    }
  }

  const isAudio = MODES.find((m) => m.key === mode)?.audio;

  return (
    <GameShell title="Numbers" subtitle="Learn Dangme numbers — visual and audio modes." emoji="🔢">
      <div className="mb-5 flex flex-wrap gap-3">
        <select value={mode} onChange={(e) => setMode(e.target.value)} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent">
          {MODES.map((m) => (
            <option key={m.key} value={m.key}>{m.label}</option>
          ))}
        </select>
        <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent">
          {LEVELS.map((l) => (
            <option key={l} value={l}>Level {l}</option>
          ))}
        </select>
        <Link
          href="/app/numbers/race"
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-accent transition-colors hover:border-accent"
        >
          ⚡ Matching race
        </Link>
      </div>

      {phase === "loading" && <Spinner label="Loading…" />}
      {phase === "signedout" && <SignInPrompt message="Sign in to play the numbers game." />}
      {phase === "error" && <ErrorCard error={loadError} onRetry={load} title="Could not load a question" />}

      {(phase === "playing" || phase === "answered") && q && (
        <>
          <ScoreBar items={[{ label: "Score", value: score }, { label: "Streak", value: streak }]} />
          <Card className="p-5 text-center sm:p-8">
            {q.instructions && <p className="text-xs font-bold uppercase tracking-widest text-subtle">{q.instructions}</p>}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              <p className={cn("break-words text-2xl font-semibold text-accent sm:text-4xl", isAudio ? "font-display" : "dialect")}>{q.prompt_display}</p>
              {q.prompt_audio_lang && (
                <button type="button" onClick={playPrompt} aria-label="Listen" className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg>
                </button>
              )}
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {q.options.map((opt) => {
                const state =
                  phase === "answered"
                    ? opt === picked
                      ? correct
                        ? "border-kente-500/50 bg-kente-500/10"
                        : "border-danger-500 bg-danger-500/10"
                      : opt.toLowerCase() === q.correct_answer.toLowerCase()
                        ? "border-kente-500 bg-kente-500/10"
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
