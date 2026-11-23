"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, type MemoryCard, memoryBoard, recordSession } from "@/lib/api";

type Phase = "loading" | "ready" | "won" | "signedout" | "error";

const PAIRS = 6;

export default function MemoryGame() {
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [lock, setLock] = useState(false);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);

  const start = useCallback(async () => {
    setPhase("loading");
    setOpen([]);
    setMatched([]);
    setMoves(0);
    setLock(false);
    try {
      const b = await memoryBoard(PAIRS);
      setCards(b.cards);
      setPhase("ready");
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
    start();
  }, [start]);

  function flip(card: MemoryCard) {
    if (lock || phase !== "ready" || open.includes(card.id) || matched.includes(card.pair_id)) return;
    const next = [...open, card.id];
    setOpen(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const a = cards.find((c) => c.id === next[0])!;
      const b = cards.find((c) => c.id === next[1])!;
      if (a.pair_id === b.pair_id && a.type !== b.type) {
        const nextMatched = [...matched, a.pair_id];
        setMatched(nextMatched);
        setOpen([]);
        if (nextMatched.length === cards.length / 2) {
          setPhase("won");
          recordSession("memory-match", nextMatched.length * 10, cards.length / 2, nextMatched.length);
        }
      } else {
        setLock(true);
        setTimeout(() => {
          setOpen([]);
          setLock(false);
        }, 850);
      }
    }
  }

  return (
    <GameShell title="Memory match" subtitle="Match each Dangme word with its English meaning." emoji="🃏">
      {phase === "loading" && <Spinner label="Shuffling cards…" />}
      {phase === "signedout" && <SignInPrompt message="Sign in to play Memory match." />}
      {phase === "error" && <ErrorCard error={loadError} onRetry={start} title="Could not load the board" />}

      {(phase === "ready" || phase === "won") && (
        <>
          <ScoreBar items={[{ label: "Moves", value: moves }, { label: "Pairs", value: `${matched.length} / ${cards.length / 2}` }]} />
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
            {cards.map((c) => {
              const faceUp = open.includes(c.id) || matched.includes(c.pair_id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => flip(c)}
                  className={cn(
                    "grid min-h-24 place-items-center overflow-hidden rounded-2xl border p-2 text-center transition-all duration-300",
                    faceUp
                      ? c.type === "dangme"
                        ? "border-clay-300 bg-accent-soft"
                        : "border-kente-500/30 bg-kente-500/5"
                      : "border-line bg-gradient-to-br from-clay-500 to-clay-700 text-white hover:-translate-y-0.5",
                  )}
                >
                  {faceUp ? (
                    <span className={c.type === "dangme" ? "dialect break-words text-base text-accent sm:text-xl" : "break-words text-xs font-semibold text-fg sm:text-sm"}>
                      {c.content}
                    </span>
                  ) : (
                    <span className="dialect text-2xl">D</span>
                  )}
                </button>
              );
            })}
          </div>
          {phase === "won" && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-gold-400/40 bg-gold-100 px-6 py-4 dark:bg-gold-500/10">
              <p className="font-semibold text-fg">
                <span className="dialect">Akwaaba</span>! You matched every pair in {moves} moves.
              </p>
              <Button onClick={start}>Play again</Button>
            </div>
          )}
        </>
      )}
    </GameShell>
  );
}
