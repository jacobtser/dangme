"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import {
  AuthError,
  boggleCheck,
  boggleGenerate,
  recordSession,
  type BoggleBoard,
} from "@/lib/api";

type Found = { word: string; score: number };

const SIZES = [
  { value: 4, label: "4 × 4" },
  { value: 5, label: "5 × 5" },
];

export default function BogglePage() {
  const [size, setSize] = useState(4);
  const [board, setBoard] = useState<BoggleBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [path, setPath] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const foundRef = useRef<Found[]>([]);
  foundRef.current = found;

  const load = useCallback(
    async (nextSize = size) => {
      if (foundRef.current.length || attempts) {
        recordSession("boggle", foundRef.current.reduce((sum, item) => sum + item.score, 0), Math.max(attempts, 1), foundRef.current.length);
      }
      setLoading(true);
      setLoadError(null);
      setMessage(null);
      setPath([]);
      setTyped("");
      setFound([]);
      setAttempts(0);
      try {
        const data = await boggleGenerate(nextSize);
        if (!data.success) throw new Error(data.error || "Could not build a board.");
        setBoard(data);
      } catch (e) {
        if (e instanceof AuthError) setSignedOut(true);
        else setLoadError(e);
      } finally {
        setLoading(false);
      }
    },
    [attempts, size],
  );

  useEffect(() => {
    void load(size);
    // Only when the size changes; `load` also closes over score state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  function letterAt(index: number) {
    if (!board) return "";
    const columns = board.size;
    return board.board[Math.floor(index / columns)]?.[index % columns] || "";
  }

  function adjacent(a: number, b: number, columns: number) {
    const rowA = Math.floor(a / columns);
    const colA = a % columns;
    const rowB = Math.floor(b / columns);
    const colB = b % columns;
    return Math.abs(rowA - rowB) <= 1 && Math.abs(colA - colB) <= 1 && a !== b;
  }

  function tap(index: number) {
    if (!board) return;
    const last = path[path.length - 1];
    if (path.includes(index)) {
      if (index === last) {
        setPath((current) => current.slice(0, -1));
        setTyped((current) => current.slice(0, -1));
      }
      return;
    }
    if (last !== undefined && !adjacent(last, index, board.size)) return;
    setPath((current) => [...current, index]);
    setTyped((current) => current + letterAt(index));
    setMessage(null);
  }

  async function submit(word: string) {
    const candidate = word.trim().toLowerCase();
    if (!candidate || checking) return;
    setChecking(true);
    setMessage(null);
    try {
      const result = await boggleCheck(candidate);
      setAttempts((value) => value + 1);
      if (result.is_valid) {
        setFound((current) => {
          if (current.some((item) => item.word === candidate)) return current;
          return [...current, { word: candidate, score: result.score || 0 }];
        });
        setMessage({ tone: "ok", text: `“${candidate}” +${result.score || 0}` });
        setTyped("");
        setPath([]);
      } else {
        setMessage({ tone: "bad", text: result.reason || `“${candidate}” is not on this board.` });
      }
    } catch (e) {
      setMessage({ tone: "bad", text: e instanceof Error ? e.message : "Could not check that word." });
    } finally {
      setChecking(false);
    }
  }

  const total = found.reduce((sum, item) => sum + item.score, 0);

  return (
    <GameShell title="Boggle" subtitle="Trace adjacent tiles to build real Dangme words." emoji="🔤">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={size}
          onChange={(event) => setSize(Number(event.target.value))}
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent"
        >
          {SIZES.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <Button variant="secondary" onClick={() => void load(size)} disabled={loading}>
          New board
        </Button>
        {board && (
          <span className="text-xs font-semibold text-subtle">
            {board.possible_count} possible words
          </span>
        )}
      </div>

      {loading && <div className="flex justify-center py-16"><Loader label="Building a board…" size="lg" inline={false} /></div>}
      {signedOut && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to play Boggle.</p>
          <div className="mt-5 flex justify-center"><Button onClick={() => (window.location.href = "/login")}>Sign in</Button></div>
        </Card>
      )}
      {loadError ? <ErrorCard error={loadError} onRetry={() => void load(size)} title="Could not build a Boggle board" /> : null}

      {board && !loading && (
        <>
          <ScoreBar
            items={[
              { label: "Score", value: total },
              { label: "Words", value: found.length },
              { label: "Tries", value: attempts },
            ]}
          />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <Card className="p-4 sm:p-6">
              <div
                className="mx-auto grid max-w-md gap-2"
                style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))` }}
              >
                {board.board.flatMap((row, rowIndex) =>
                  row.map((letter, colIndex) => {
                    const index = rowIndex * board.size + colIndex;
                    const active = path.includes(index);
                    return (
                      <button
                        key={`${rowIndex}-${colIndex}`}
                        type="button"
                        onClick={() => tap(index)}
                        aria-pressed={active}
                        className={cn(
                          "aspect-square rounded-2xl border text-xl font-extrabold uppercase transition-all sm:text-2xl",
                          active
                            ? "border-accent bg-accent text-white shadow-[var(--shadow-glow)]"
                            : "border-line bg-elevated text-fg hover:border-accent hover:bg-accent-soft",
                        )}
                      >
                        {letter}
                      </button>
                    );
                  }),
                )}
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <input
                  value={typed}
                  onChange={(event) => {
                    setTyped(event.target.value);
                    setPath([]);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void submit(typed);
                  }}
                  placeholder="Tap tiles or type a word…"
                  autoCapitalize="off"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-12 flex-1 rounded-2xl border border-line bg-surface px-4 text-base font-semibold uppercase tracking-wide text-fg placeholder:normal-case placeholder:tracking-normal placeholder:text-muted focus:border-accent focus:outline-none"
                />
                <Button onClick={() => void submit(typed)} disabled={!typed.trim() || checking}>
                  {checking ? "Checking…" : "Submit word"}
                </Button>
              </div>

              {message && (
                <p className={cn("mt-3 rounded-2xl px-4 py-2 text-sm font-semibold", message.tone === "ok" ? "bg-kente-500/10 text-kente-600" : "bg-danger-500/10 text-danger-600")}>
                  {message.text}
                </p>
              )}

              <p className="mt-4 text-xs text-muted">
                Tap a tile to start, then tap neighbouring tiles. Tap the last tile again to undo.
              </p>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-bold uppercase tracking-widest text-subtle">Found words</h2>
              {found.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No words yet. Start tracing!</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {found.map((item) => (
                    <li key={item.word} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-elevated/60 px-3 py-2">
                      <span className="dialect font-semibold text-fg">{item.word}</span>
                      <span className="text-xs font-bold text-kente-600">+{item.score}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </GameShell>
  );
}
