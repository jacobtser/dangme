"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import DangmeInput from "@/components/DangmeInput";
import { Button, LinkButton, Card, ErrorCard, Loader, cn } from "@/components/ui";
import { AuthError, recordSession, typingQuestion, type TypingQuestion } from "@/lib/api";

const ROUND_SECONDS = 60;

function fallDuration(difficulty: string) {
  if (difficulty === "easy") return 9000;
  if (difficulty === "hard") return 5200;
  return 7000;
}

export default function TypingGamePage() {
  const [difficulty, setDifficulty] = useState("medium");
  const [data, setData] = useState<TypingQuestion | null>(null);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [missed, setMissed] = useState(0);
  const [seconds, setSeconds] = useState(ROUND_SECONDS);
  const [running, setRunning] = useState(false);
  const [ended, setEnded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [fallY, setFallY] = useState(0);
  const [lastResult, setLastResult] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  const finishRef = useRef(false);
  const startedAtRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const indexRef = useRef(0);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const missedRef = useRef(0);
  const runningRef = useRef(false);
  const dataRef = useRef<TypingQuestion | null>(null);

  useEffect(() => { indexRef.current = index; }, [index]);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { correctRef.current = correctCount; }, [correctCount]);
  useEffect(() => { missedRef.current = missed; }, [missed]);
  useEffect(() => { runningRef.current = running; }, [running]);
  useEffect(() => { dataRef.current = data; }, [data]);

  const stopFall = useCallback(() => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const finish = useCallback((finalScore?: number, finalCorrect?: number, finalMissed?: number) => {
    if (finishRef.current) return;
    finishRef.current = true;
    runningRef.current = false;
    setRunning(false);
    stopFall();
    setEnded(true);
    const s = finalScore ?? scoreRef.current;
    const c = finalCorrect ?? correctRef.current;
    const m = finalMissed ?? missedRef.current;
    recordSession("typing", s, Math.max(c + m, 1), c);
  }, [stopFall]);

  const spawnNext = useCallback((nextIndex: number) => {
    const words = dataRef.current?.words || [];
    if (nextIndex >= words.length) { finish(); return; }
    setIndex(nextIndex);
    setTyped("");
    setFallY(0);
    startedAtRef.current = performance.now();
  }, [finish]);

  const missCurrent = useCallback(() => {
    const words = dataRef.current?.words || [];
    const cur = words[indexRef.current];
    const nm = missedRef.current + 1;
    missedRef.current = nm;
    setMissed(nm);
    setLastResult({ tone: "bad", text: `Missed: ${cur || ""}` });
    const next = indexRef.current + 1;
    if (next >= words.length) finish(scoreRef.current, correctRef.current, nm);
    else spawnNext(next);
  }, [finish, spawnNext]);

  const startFall = useCallback(() => {
    stopFall();
    startedAtRef.current = performance.now();
    const tick = (now: number) => {
      if (!runningRef.current || finishRef.current) return;
      const start = startedAtRef.current ?? now;
      const dur = fallDuration(difficulty);
      const p = Math.min(100, ((now - start) / dur) * 100);
      setFallY(p);
      if (p >= 100) { missCurrent(); return; }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [difficulty, missCurrent, stopFall]);

  const load = useCallback(async (level = difficulty) => {
    stopFall();
    setLoading(true);
    setError(null);
    setLastResult(null);
    setTyped("");
    setIndex(0); indexRef.current = 0;
    setScore(0); scoreRef.current = 0;
    setCorrectCount(0); correctRef.current = 0;
    setMissed(0); missedRef.current = 0;
    setSeconds(ROUND_SECONDS);
    setRunning(false); runningRef.current = false;
    setEnded(false); finishRef.current = false;
    setFallY(0);
    try {
      const result = await typingQuestion(level);
      if (!result.success) throw new Error(result.error || "Could not load words.");
      setData(result);
      dataRef.current = result;
    } catch (e) {
      if (e instanceof AuthError) setSignedOut(true);
      else setError(e);
    } finally {
      setLoading(false);
    }
  }, [difficulty, stopFall]);

  useEffect(() => { void load(difficulty); }, [difficulty, load]);
  useEffect(() => () => stopFall(), [stopFall]);

  useEffect(() => {
    if (!running) return;
    if (seconds <= 0) { finish(); return; }
    const t = window.setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [finish, running, seconds]);

  function start() {
    if (!data || data.words.length === 0) return;
    setRunning(true);
    runningRef.current = true;
    setEnded(false);
    finishRef.current = false;
    setLastResult(null);
    startedAtRef.current = performance.now();
    startFall();
  }

  function submitTyped(value?: string) {
    if (!runningRef.current || !dataRef.current) return;
    const words = dataRef.current.words;
    const current = words[indexRef.current] || "";
    const answer = (value ?? typed).normalize("NFC").trim();
    if (!answer) return;
    if (answer.toLowerCase() === current.normalize("NFC").toLowerCase()) {
      const gained = 10 + Math.round(Math.max(0, 100 - fallY) / 10) + Math.max(0, current.length - 3);
      const ns = scoreRef.current + gained;
      const nc = correctRef.current + 1;
      scoreRef.current = ns; correctRef.current = nc;
      setScore(ns); setCorrectCount(nc);
      setLastResult({ tone: "ok", text: `Correct! +${gained}` });
      const next = indexRef.current + 1;
      if (next >= words.length) finish(ns, nc, missedRef.current);
      else { spawnNext(next); requestAnimationFrame(() => startFall()); }
    } else {
      setLastResult({ tone: "bad", text: "Not yet — keep typing before it falls." });
    }
  }

  useEffect(() => {
    if (!running) return;
    const current = data?.words[index] || "";
    if (!current) return;
    if (typed.normalize("NFC").trim().toLowerCase() === current.normalize("NFC").toLowerCase()) {
      submitTyped(typed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, running, index, data]);

  const total = data?.words.length || 0;
  const current = data?.words[index % Math.max(total, 1)] || "";

  return (
    <GameShell title="Typing Sprint" subtitle="Type the falling Dangme word before it reaches the bottom. Accents and tones count.">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} disabled={running}
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent disabled:opacity-60">
          <option value="easy">Easy · slower fall</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard · faster fall</option>
        </select>
        <Button variant="secondary" onClick={() => void load(difficulty)} disabled={loading}>New words</Button>
        <span className={cn("ml-auto rounded-full px-4 py-2 text-sm font-bold", seconds <= 10 ? "bg-danger-500/10 text-danger-600" : "bg-elevated text-fg")}>{seconds}s</span>
      </div>

      {loading && <div className="flex justify-center py-16"><Loader label="Loading words…" size="lg" inline={false} /></div>}
      {signedOut && <Card className="p-10 text-center"><p className="text-muted">Sign in to play the typing game.</p><div className="mt-5 flex justify-center"><Button onClick={() => (window.location.href = "/login")}>Sign in</Button></div></Card>}
      {error ? <ErrorCard error={error} onRetry={() => void load(difficulty)} title="Could not load words" /> : null}

      {data && !loading && !ended && (
        <>
          <ScoreBar items={[
            { label: "Word", value: `${Math.min(index + 1, total)} / ${total}` },
            { label: "Score", value: score },
            { label: "Correct", value: correctCount },
            { label: "Missed", value: missed },
          ]} />
          <Card className="p-4 sm:p-6">
            <div className="relative mb-4 h-64 overflow-hidden rounded-2xl border border-line bg-elevated sm:h-72">
              <div className="absolute inset-x-0 bottom-0 h-12 border-t border-danger-500/30 bg-danger-500/5" />
              {running ? (
                <div className="absolute left-1/2 -translate-x-1/2 rounded-full border border-accent/30 bg-surface px-5 py-2 shadow-sm" style={{ top: `calc(${fallY}% - 24px)` }}>
                  <span className="dialect text-2xl font-bold text-fg sm:text-3xl">{current}</span>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center px-6 text-center">
                  <div>
                    <p className="text-sm font-semibold text-fg">Words will fall from the top.</p>
                    <p className="mt-1 text-sm text-muted">Type each word before it reaches the red zone at the bottom.</p>
                  </div>
                </div>
              )}
            </div>

            {!running ? (
              <div className="text-center"><Button onClick={start}>Start typing</Button></div>
            ) : (
              <div>
                <DangmeInput value={typed} onChange={setTyped} placeholder="Type the falling word here…" />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button onClick={() => submitTyped()} disabled={!typed.trim()}>Check word</Button>
                  {lastResult && <p className={cn("text-sm font-semibold", lastResult.tone === "ok" ? "text-kente-600" : "text-danger-600")}>{lastResult.text}</p>}
                </div>
              </div>
            )}
          </Card>
        </>
      )}

      {ended && (
        <Card className="p-7 text-center sm:p-10">
          <h2 className="text-2xl font-extrabold text-fg">Round complete</h2>
          <p className="mt-1 text-muted">You typed {correctCount} correctly, missed {missed}, and scored {score} points.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => void load(difficulty)}>Play again</Button>
            <LinkButton variant="secondary" href="/app/subjects/writing">Writing &amp; Typing</LinkButton>
          </div>
        </Card>
      )}
    </GameShell>
  );
}
