"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, boggleCheck, boggleGenerate, recordSession } from "@/lib/api";

type Phase = "loading" | "playing" | "signedout" | "error";
type Cell = { r: number; c: number };

export default function SpellingGame() {
  const [size, setSize] = useState<4 | 5>(4);
  const [board, setBoard] = useState<string[][]>([]);
  const [path, setPath] = useState<Cell[]>([]);
  const [found, setFound] = useState<{ word: string; score: number }[]>([]);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);

  const load = useCallback(async (s: number) => {
    setPhase("loading");
    setPath([]);
    setFound([]);
    setScore(0);
    setMessage(null);
    try {
      const b = await boggleGenerate(s);
      setBoard(b.board);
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
    load(size);
  }, [load, size]);

  const word = path.map((p) => board[p.r]?.[p.c] ?? "").join("");

  function adjacent(a: Cell, b: Cell) {
    return Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1 && !(a.r === b.r && a.c === b.c);
  }

  function tap(r: number, c: number) {
    if (phase !== "playing") return;
    const last = path[path.length - 1];
    if (last && last.r === r && last.c === c) {
      setPath(path.slice(0, -1));
      return;
    }
    if (path.some((p) => p.r === r && p.c === c)) return;
    if (last && !adjacent(last, { r, c })) return;
    setPath([...path, { r, c }]);
  }

  async function submit() {
    if (word.length < 2) return;
    try {
      const res = await boggleCheck(word);
      if (res.is_valid) {
        if (found.some((f) => f.word === word.toLowerCase())) {
          setMessage({ text: `“${word}” — already found`, ok: false });
        } else {
          setFound([...found, { word: word.toLowerCase(), score: res.score }]);
          setScore((s) => s + res.score);
          recordSession("boggle", res.score, 1, 1);
          setMessage({ text: `“${word}” +${res.score}`, ok: true });
        }
      } else {
        setMessage({ text: `“${word}” is not a Dangme word`, ok: false });
      }
    } catch {
      setMessage({ text: "Could not check that word.", ok: false });
    }
    setPath([]);
  }

  return (
    <GameShell title="Spelling bee" subtitle="Trace adjacent tiles to spell real Dangme words." emoji="🔤">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border border-line bg-surface p-1">
          {([4, 5] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSize(s)} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold transition", size === s ? "bg-gradient-to-br from-clay-500 to-clay-700 text-white" : "text-muted hover:text-fg")}>
              {s}×{s}
            </button>
          ))}
        </div>
        <Button variant="secondary" onClick={() => load(size)}>
          New board
        </Button>
      </div>

      {phase === "loading" && <Spinner label="Building a board…" />}
      {phase === "signedout" && <SignInPrompt message="Sign in to play the spelling bee." />}
      {phase === "error" && <ErrorCard error={loadError} onRetry={() => load(size)} title="Could not build a board" />}

      {phase === "playing" && (
        <>
          <ScoreBar items={[{ label: "Score", value: score }, { label: "Words found", value: found.length }]} />

          <div className="mx-auto grid max-w-md gap-2" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
            {board.map((row, r) =>
              row.map((cell, c) => {
                const active = path.some((p) => p.r === r && p.c === c);
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => tap(r, c)}
                    className={cn(
                      "grid aspect-square place-items-center rounded-xl border text-lg font-semibold uppercase transition-all duration-200",
                      active
                        ? "border-clay-500 bg-gradient-to-br from-clay-500 to-clay-700 text-white"
                        : "border-line bg-surface text-fg hover:border-accent",
                    )}
                  >
                    <span className="dialect text-xl">{board[r][c]}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-5 flex flex-col items-center gap-3">
            <p className="dialect min-h-[2.5rem] break-words text-2xl font-semibold text-accent sm:text-3xl">{word || "—"}</p>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setPath([])} disabled={!path.length}>
                Clear
              </Button>
              <Button onClick={submit} disabled={word.length < 2}>
                Check word
              </Button>
            </div>
            {message && <p className={cn("text-sm font-semibold", message.ok ? "text-kente-500" : "text-danger-500")}>{message.text}</p>}
          </div>

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-sm text-muted">
                Found <span className="ml-1 font-semibold text-fg">{found.length}</span>
              </span>
              <ScoreBar items={[{ label: "Score", value: score }]} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {found.map((f, i) => (
                <span key={i} className="dialect rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent">
                  {f.word}
                </span>
              ))}
              {!found.length && <span className="text-sm text-subtle">No words found yet.</span>}
            </div>
          </div>
        </>
      )}
    </GameShell>
  );
}
