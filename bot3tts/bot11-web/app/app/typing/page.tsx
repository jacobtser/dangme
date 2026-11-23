"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import DangmeInput from "@/components/DangmeInput";
import { Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import { AuthError, pronounce, recordSession, typingQuestion, type TypingQuestion } from "@/lib/api";

const ROUND_SECONDS = 60;

export default function TypingGamePage() {
  const [difficulty, setDifficulty] = useState("medium");
  const [data, setData] = useState<TypingQuestion | null>(null);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [seconds, setSeconds] = useState(ROUND_SECONDS);
  const [running, setRunning] = useState(false);
  const [ended, setEnded] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [signedOut, setSignedOut] = useState(false);
  const finishRef = useRef(false);

  const load = useCallback(async (level = difficulty) => {
    setLoading(true);
    setError(null);
    setMessage(null);
    setTyped("");
    setIndex(0);
    setScore(0);
    setCorrectCount(0);
    setAttempts(0);
    setSeconds(ROUND_SECONDS);
    setRunning(false);
    setEnded(false);
    finishRef.current = false;
    try {
      const result = await typingQuestion(level);
      if (!result.success) throw new Error(result.error || "Could not load words.");
      setData(result);
    } catch (e) {
      if (e instanceof AuthError) setSignedOut(true);
      else setError(e);
    } finally {
      setLoading(false);
    }
  }, [difficulty]);

  useEffect(() => {
    void load(difficulty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty]);

  const finish = useCallback(
    (finalScore = score, finalCorrect = correctCount, finalAttempts = attempts) => {
      if (finishRef.current) return;
      finishRef.current = true;
      setRunning(false);
      setEnded(true);
      recordSession("typing", finalScore, Math.max(finalAttempts, data?.total_words || 1), finalCorrect);
    },
    [attempts, correctCount, data?.total_words, score],
  );

  useEffect(() => {
    if (!running) return;
    if (seconds <= 0) {
      finish();
      return;
    }
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [finish, running, seconds]);

  function start() {
    if (!data || data.words.length === 0) return;
    setRunning(true);
    setEnded(false);
    setMessage(null);
  }

  function checkWord() {
    if (!running || !data) return;
    const current = data.words[index % data.words.length];
    const answer = typed.normalize("NFC").trim();
    if (!answer) return;
    const ok = answer.toLowerCase() === current.normalize("NFC").toLowerCase();
    const gained = ok ? 10 + Math.max(0, current.length - 3) * 2 : 0;
    const nextScore = score + gained;
    const nextCorrect = correctCount + (ok ? 1 : 0);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (ok) {
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setMessage({ tone: "ok", text: "Correct!" });
    } else {
      setMessage({ tone: "bad", text: `Correct spelling: ${current}` });
    }
    setTyped("");
    if (index + 1 >= data.words.length) {
      finish(nextScore, nextCorrect, nextAttempts);
    } else {
      setIndex((value) => value + 1);
    }
  }

  function skip() {
    if (!running || !data) return;
    setTyped("");
    setMessage(null);
    setIndex((value) => (value + 1) % data.words.length);
  }

  async function hear() {
    if (!data) return;
    try {
      const url = await pronounce(data.words[index % data.words.length]);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      /* best-effort */
    }
  }

  const total = data?.words.length || 0;
  const current = data?.words[index % Math.max(total, 1)] || "";
  const progress = total ? Math.round(((index + (ended ? 1 : 0)) / total) * 100) : 0;

  return (
    <GameShell title="Typing Sprint" subtitle="Type each Dangme word exactly — accents and tones count." emoji="⌨️">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={difficulty}
          onChange={(event) => setDifficulty(event.target.value)}
          disabled={running}
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent disabled:opacity-60"
        >
          <option value="easy">Easy · 5 words</option>
          <option value="medium">Medium · 8 words</option>
          <option value="hard">Hard · 12 words</option>
        </select>
        <Button variant="secondary" onClick={() => void load(difficulty)} disabled={loading}>
          New set
        </Button>
        <span className={cn("ml-auto rounded-full px-4 py-2 text-sm font-bold", seconds <= 10 ? "bg-danger-500/10 text-danger-600" : "bg-elevated text-fg")}>
          {seconds}s
        </span>
      </div>

      {loading && <div className="flex justify-center py-16"><Loader label="Loading words…" size="lg" inline={false} /></div>}
      {signedOut && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to play the typing game.</p>
          <div className="mt-5 flex justify-center"><Button onClick={() => (window.location.href = "/login")}>Sign in</Button></div>
        </Card>
      )}
      {error ? <ErrorCard error={error} onRetry={() => void load(difficulty)} title="Could not load words" /> : null}

      {data && !loading && !ended && (
        <>
          <ScoreBar
            items={[
              { label: "Word", value: `${Math.min(index + 1, total)} / ${total}` },
              { label: "Score", value: score },
              { label: "Correct", value: correctCount },
            ]}
          />
          <Card className="p-5 sm:p-8">
            <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>

            <div className="mt-6 text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-subtle">Type this word</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                <p className="dialect break-words text-4xl font-semibold text-accent sm:text-5xl">{current}</p>
                <button
                  type="button"
                  onClick={() => void hear()}
                  aria-label="Listen"
                  className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg>
                </button>
              </div>
            </div>

            {!running ? (
              <div className="mt-7 text-center">
                <p className="text-sm text-muted">You have {ROUND_SECONDS} seconds. Type as many words as you can.</p>
                <Button className="mt-4" onClick={start}>Start typing</Button>
              </div>
            ) : (
              <div className="mt-6">
                <DangmeInput value={typed} onChange={setTyped} placeholder="Type the word here…" />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button onClick={checkWord} disabled={!typed.trim()}>Check word</Button>
                  <Button variant="secondary" onClick={skip}>Skip</Button>
                  {message && (
                    <p className={cn("text-sm font-semibold", message.tone === "ok" ? "text-kente-600" : "text-danger-600")}>
                      {message.text}
                    </p>
                  )}
                </div>
              </div>
            )}
          </Card>
        </>
      )}

      {ended && (
        <Card className="p-7 text-center sm:p-10">
          <p className="text-4xl">⌨️</p>
          <h2 className="mt-3 text-2xl font-extrabold text-fg">Time!</h2>
          <p className="mt-1 text-muted">You typed {correctCount} correctly and scored {score} points.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => void load(difficulty)}>Play again</Button>
            <Button variant="secondary" onClick={() => (window.location.href = "/app")}>All games</Button>
          </div>
        </Card>
      )}
    </GameShell>
  );
}
