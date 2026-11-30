"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import {
  AuthError,
  numberMatchingRace,
  numberMatchingRaceComplete,
  pronounce,
  recordSession,
  type NumberRaceBoard,
} from "@/lib/api";

const LEVELS = [1, 2, 3, 4, 5];
const PAIRS = 6;

type Phase = "loading" | "playing" | "finished" | "signedout" | "error";
type RaceResult = { points_earned: number; total_score: number; high_score: number } | null;

export default function NumberRacePage() {
  const [level, setLevel] = useState(1);
  const [board, setBoard] = useState<NumberRaceBoard | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [selectedDangme, setSelectedDangme] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [dragLine, setDragLine] = useState<{
    pairId: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [matchedLines, setMatchedLines] = useState<
    { pairId: string; x1: number; y1: number; x2: number; y2: number }[]
  >([]);
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<RaceResult>(null);
  const [saving, setSaving] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const recordedRef = useRef(false);
  const startRef = useRef(0);
  const matchedRef = useRef<string[]>([]);
  const wrongTimerRef = useRef<number | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dangmeRefs = useRef(new Map<string, HTMLButtonElement>());
  const numeralRefs = useRef(new Map<string, HTMLButtonElement>());
  const dragRef = useRef<{ pairId: string; pointerId: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    };
  }, []);

  const complete = useCallback(async (matchedCount: number) => {
    if (!board || recordedRef.current) return;
    recordedRef.current = true;
    setSaving(true);
    setPhase("finished");
    const timeTaken = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
    try {
      const response = await numberMatchingRaceComplete({
        level: board.level,
        matched: matchedCount,
        total_pairs: board.pairs.length,
        time_taken_seconds: timeTaken,
        multiplier: board.multiplier,
      });
      if (!response.success) throw new Error("The score could not be saved.");
      setResult(response);
      recordSession("number-matching", response.points_earned, board.pairs.length, matchedCount);
    } catch {
      const fallback = matchedCount * 15;
      recordSession("number-matching", fallback, board.pairs.length, matchedCount);
      setResult(null);
    } finally {
      setSaving(false);
    }
  }, [board]);

  useEffect(() => {
    if (phase !== "playing") return;
    if (seconds <= 0) {
      void complete(matchedRef.current.length);
      return;
    }
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [complete, phase, seconds]);

  const load = useCallback(async (nextLevel = level) => {
    setPhase("loading");
    setLoadError(null);
    setMessage(null);
    setResult(null);
    setSaving(false);
    setSelectedDangme(null);
    setMatched([]);
    matchedRef.current = [];
    setWrong([]);
    try {
      const response = await numberMatchingRace(nextLevel, PAIRS);
      if (!response.success) throw new Error(response.error || "Could not build a race board.");
      setBoard(response);
      setSeconds(response.time_limit_seconds);
      startRef.current = Date.now();
      recordedRef.current = false;
      setPhase("playing");
    } catch (e) {
      if (e instanceof AuthError) setPhase("signedout");
      else {
        setLoadError(e);
        setPhase("error");
      }
    }
  }, [level]);

  useEffect(() => {
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flashWrong(...pairIds: string[]) {
    setWrong(pairIds);
    if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    wrongTimerRef.current = window.setTimeout(() => setWrong([]), 700);
  }

  const tryMatch = useCallback(
    (dangmePair: string, numeralPair: string) => {
      if (phase !== "playing" || matchedRef.current.includes(numeralPair)) return;
      if (dangmePair === numeralPair) {
        const next = [...matchedRef.current, numeralPair];
        matchedRef.current = next;
        setMatched(next);
        setSelectedDangme(null);
        setWrong([]);
        setMessage(null);
        if (board && next.length === board.pairs.length) void complete(next.length);
        return;
      }
      flashWrong(dangmePair, numeralPair);
      setSelectedDangme(null);
      setMessage("Those two do not match — try again.");
    },
    [board, complete, phase],
  );

  // Keep a line drawn between every pair that has been matched.
  useLayoutEffect(() => {
    const container = boardRef.current;
    if (!container) return;
    const boardRect = container.getBoundingClientRect();
    const lines = matchedRef.current.flatMap((pairId) => {
      const left = dangmeRefs.current.get(pairId);
      const right = numeralRefs.current.get(pairId);
      if (!left || !right) return [];
      const lr = left.getBoundingClientRect();
      const rr = right.getBoundingClientRect();
      return [
        {
          pairId,
          x1: lr.right - boardRect.left,
          y1: lr.top + lr.height / 2 - boardRect.top,
          x2: rr.left - boardRect.left,
          y2: rr.top + rr.height / 2 - boardRect.top,
        },
      ];
    });
    setMatchedLines(lines);
  }, [matched, board]);

  useEffect(() => {
    function onMove(event: PointerEvent) {
      const drag = dragRef.current;
      const container = boardRef.current;
      if (!drag || !container || event.pointerId !== drag.pointerId) return;
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      drag.moved = true;
      setDragLine((line) => (line ? { ...line, x2: x, y2: y } : line));
      if (event.cancelable) event.preventDefault();
    }

    function onUp(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      setDragLine(null);
      if (!drag.moved) return;
      suppressClickRef.current = true;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const numeral = target?.closest<HTMLElement>("[data-numeral-pair]");
      const pairId = numeral?.dataset.numeralPair;
      if (pairId) tryMatch(drag.pairId, pairId);
    }

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [tryMatch]);

  async function playWord(pairId: string, label: string) {
    setPlayingId(pairId);
    try {
      const url = await pronounce(label);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.onerror = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      /* best-effort */
    } finally {
      setPlayingId(null);
    }
  }

  function tapDangme(pairId: string, label: string) {
    if (phase !== "playing" || matchedRef.current.includes(pairId)) return;
    setSelectedDangme(pairId);
    setMessage(null);
    void playWord(pairId, label);
  }

  function beginDrag(event: React.PointerEvent<HTMLButtonElement>, pairId: string) {
    if (phase !== "playing" || matchedRef.current.includes(pairId)) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const container = boardRef.current;
    const tile = dangmeRefs.current.get(pairId);
    if (!container || !tile) return;
    const boardRect = container.getBoundingClientRect();
    const tileRect = tile.getBoundingClientRect();
    const x1 = tileRect.right - boardRect.left;
    const y1 = tileRect.top + tileRect.height / 2 - boardRect.top;
    dragRef.current = { pairId, pointerId: event.pointerId, moved: false };
    setDragLine({ pairId, x1, y1, x2: x1, y2: y1 });
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setSelectedDangme(pairId);
    setMessage(null);
  }

  function tapNumeral(pairId: string) {
    if (phase !== "playing" || matchedRef.current.includes(pairId)) return;
    if (!selectedDangme) {
      setMessage("Pick a Dangme word on the left first, or draw a line from the word.");
      flashWrong(pairId);
      return;
    }
    tryMatch(selectedDangme, pairId);
  }

  const timeLow = seconds <= 10;

  return (
    <GameShell
      title="Number Matching Race"
      subtitle="Match each Dangme number with its numeral before the clock runs out."
      emoji="⚡"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={level}
          onChange={(event) => {
            const next = Number(event.target.value);
            setLevel(next);
            void load(next);
          }}
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent"
        >
          {LEVELS.map((value) => (
            <option key={value} value={value}>Level {value}</option>
          ))}
        </select>
        <Button variant="secondary" onClick={() => void load(level)} disabled={phase === "loading"}>
          New board
        </Button>
        {board && phase === "playing" && (
          <span
            className={cn(
              "ml-auto rounded-full px-4 py-2 text-sm font-bold",
              timeLow ? "bg-danger-500/10 text-danger-600" : "bg-elevated text-fg",
            )}
          >
            {seconds}s
          </span>
        )}
      </div>

      {phase === "loading" && (
        <div className="flex justify-center py-16">
          <Loader label="Shuffling the race board…" size="lg" inline={false} />
        </div>
      )}

      {phase === "signedout" && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to race the number board.</p>
          <div className="mt-5 flex justify-center">
            <Button onClick={() => (window.location.href = "/login")}>Sign in</Button>
          </div>
        </Card>
      )}

      {phase === "error" && (
        <ErrorCard error={loadError} onRetry={() => void load(level)} title="Could not start the race" />
      )}

      {phase === "finished" && board && (
        <Card className="p-7 text-center sm:p-10">
          <p className="text-4xl">{matched.length === board.pairs.length ? "🏆" : "⏱️"}</p>
          <h2 className="mt-3 text-2xl font-extrabold text-fg">
            {matched.length === board.pairs.length ? "Board cleared!" : "Time!"}
          </h2>
          <p className="mt-1 text-muted">
            You matched {matched.length} of {board.pairs.length} pairs.
          </p>
          <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3">
            {[
              { label: "Matched", value: `${matched.length}/${board.pairs.length}` },
              { label: "Points", value: saving ? "…" : result ? result.points_earned : matched.length * 15 },
              { label: "Total", value: result ? result.total_score : "—" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-line bg-elevated/60 px-3 py-4">
                <p className="text-xl font-extrabold text-fg">{item.value}</p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-subtle">{item.label}</p>
              </div>
            ))}
          </div>
          {result && result.high_score > result.total_score && (
            <p className="mt-3 text-xs text-subtle">Personal best: {result.high_score}</p>
          )}
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Button onClick={() => void load(level)}>Race again</Button>
            {level < LEVELS[LEVELS.length - 1] && (
              <Button
                variant="secondary"
                onClick={() => {
                  const next = level + 1;
                  setLevel(next);
                  void load(next);
                }}
              >
                Next level
              </Button>
            )}
            <Button variant="secondary" onClick={() => (window.location.href = "/app/numbers")}>
              Numbers game
            </Button>
          </div>
        </Card>
      )}

      {phase === "playing" && board && (
        <>
          <ScoreBar
            items={[
              { label: "Matched", value: `${matched.length} / ${board.pairs.length}` },
              { label: "Level", value: board.level },
              { label: "Multiplier", value: `×${board.multiplier}` },
            ]}
          />

          {message && (
            <p className="mb-4 rounded-2xl bg-warning-500/10 px-4 py-2 text-center text-sm font-semibold text-warning-600">
              {message}
            </p>
          )}

          <div ref={boardRef} className="relative grid gap-3 grid-cols-2">
            <svg
              className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
              aria-hidden
            >
              {matchedLines.map((line) => (
                <line
                  key={line.pairId}
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke="currentColor"
                  strokeWidth={3}
                  strokeLinecap="round"
                  className="text-kente-500"
                  opacity={0.55}
                />
              ))}
              {dragLine ? (
                <line
                  x1={dragLine.x1}
                  y1={dragLine.y1}
                  x2={dragLine.x2}
                  y2={dragLine.y2}
                  stroke="currentColor"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeDasharray="7 6"
                  className="text-accent"
                />
              ) : null}
            </svg>
            <Card className="p-3 lg:p-4">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-subtle">Dangme</h2>
              <div className="mt-3 grid gap-2">
                {board.dangme_column.map((item) => {
                  const isMatched = matched.includes(item.pair_id);
                  const isSelected = selectedDangme === item.pair_id;
                  const isWrong = wrong.includes(item.pair_id);
                  return (
                    <button
                      key={item.pair_id}
                      ref={(element) => {
                        if (element) dangmeRefs.current.set(item.pair_id, element);
                        else dangmeRefs.current.delete(item.pair_id);
                      }}
                      type="button"
                      onPointerDown={(event) => beginDrag(event, item.pair_id)}
                      onClick={() => {
                        if (suppressClickRef.current) {
                          suppressClickRef.current = false;
                          return;
                        }
                        tapDangme(item.pair_id, item.label);
                      }}
                      disabled={isMatched}
                      style={{ touchAction: "none" }}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all",
                        isMatched
                          ? "border-kente-500/40 bg-kente-500/10 opacity-60"
                          : isWrong
                            ? "border-danger-500 bg-danger-500/10"
                            : isSelected
                              ? "border-accent bg-accent-soft text-accent"
                              : "border-line bg-surface text-fg hover:border-accent hover:bg-accent-soft/50",
                      )}
                    >
                      <span className="dialect min-w-0 break-words text-lg font-semibold">{item.label}</span>
                      <span className="shrink-0 text-muted">
                        {isMatched ? "✓" : playingId === item.pair_id ? "🔊" : "🔉"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card className="p-4 sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-subtle">Numeral</h2>
              <div className="mt-3 grid gap-2">
                {board.numeral_column.map((item) => {
                  const isMatched = matched.includes(item.pair_id);
                  const isWrong = wrong.includes(item.pair_id);
                  return (
                    <button
                      key={item.pair_id}
                      ref={(element) => {
                        if (element) numeralRefs.current.set(item.pair_id, element);
                        else numeralRefs.current.delete(item.pair_id);
                      }}
                      type="button"
                      data-numeral-pair={item.pair_id}
                      onClick={() => tapNumeral(item.pair_id)}
                      disabled={isMatched}
                      className={cn(
                        "rounded-2xl border px-4 py-3 text-lg font-extrabold transition-all",
                        isMatched
                          ? "border-kente-500/40 bg-kente-500/10 text-kente-600 opacity-60"
                          : isWrong
                            ? "border-danger-500 bg-danger-500/10 text-danger-600"
                            : "border-line bg-surface text-fg hover:border-accent hover:bg-accent-soft/50",
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>

          <p className="mt-4 text-center text-xs text-muted">
            Tap a Dangme word to hear it, then tap its numeral — or draw a line from the word to
            the numeral. Correct pairs lock in place.
          </p>
        </>
      )}
    </GameShell>
  );
}
