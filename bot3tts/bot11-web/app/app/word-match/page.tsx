"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, type WordMatchPair, wordMatchBoard, recordSession } from "@/lib/api";

type Phase = "loading" | "ready" | "done" | "signedout" | "error";
type Mode = "concrete" | "words";

type LeftItem = { id: number; text: string; pair: number; matched: boolean };
type RightItem = { id: number; text: string; pair: number; matched: boolean };

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function WordMatchPage() {
  const [mode, setMode] = useState<Mode>("concrete");
  const [category, setCategory] = useState("all");
  const [categories, setCategories] = useState<{ key: string; label: string; emoji: string }[]>([]);
  const [left, setLeft] = useState<LeftItem[]>([]);
  const [right, setRight] = useState<RightItem[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [selectedRight, setSelectedRight] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number[] | null>(null);
  const [moves, setMoves] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);

  const build = useCallback((pairs: WordMatchPair[]) => {
    const l: LeftItem[] = pairs.map((p, i) => ({ id: i, text: p.english, pair: i, matched: false }));
    const r: RightItem[] = shuffle(pairs.map((p, i) => ({ id: i + 100, text: p.dangme, pair: i, matched: false })));
    setLeft(shuffle(l));
    setRight(r);
    setSelectedLeft(null);
    setSelectedRight(null);
    setWrong(null);
    setMoves(0);
    setCorrect(0);
  }, []);

  const load = useCallback(async () => {
    setPhase("loading");
    setLoadError(null);
    try {
      const b = await wordMatchBoard(mode, category, 6);
      if (b.categories?.length) setCategories(b.categories.map((c) => ({ key: c.key, label: c.label, emoji: c.emoji })));
      build(b.pairs || []);
      setPhase("ready");
    } catch (e) {
      if (e instanceof AuthError) setPhase("signedout");
      else { setLoadError(e); setPhase("error"); }
    }
  }, [mode, category, build]);

  useEffect(() => { load(); }, [load]);

  function tryMatch(lId: number | null, rId: number | null) {
    if (lId == null || rId == null) return;
    const l = left.find((x) => x.id === lId);
    const r = right.find((x) => x.id === rId);
    if (!l || !r || l.matched || r.matched) return;
    setMoves((m) => m + 1);
    if (l.pair === r.pair) {
      const nl = left.map((x) => (x.id === lId ? { ...x, matched: true } : x));
      const nr = right.map((x) => (x.id === rId ? { ...x, matched: true } : x));
      setLeft(nl);
      setRight(nr);
      setSelectedLeft(null);
      setSelectedRight(null);
      const nc = correct + 1;
      setCorrect(nc);
      if (nc === nl.length) {
        setPhase("done");
        recordSession("word-match", nc * 10, nl.length, nc);
      }
    } else {
      setWrong([lId, rId]);
      setTimeout(() => {
        setWrong(null);
        setSelectedLeft(null);
        setSelectedRight(null);
      }, 700);
    }
  }

  function pickLeft(id: number) {
    if (phase !== "ready" || wrong) return;
    const item = left.find((x) => x.id === id);
    if (!item || item.matched) return;
    setSelectedLeft(id);
    tryMatch(id, selectedRight);
  }

  function pickRight(id: number) {
    if (phase !== "ready" || wrong) return;
    const item = right.find((x) => x.id === id);
    if (!item || item.matched) return;
    setSelectedRight(id);
    tryMatch(selectedLeft, id);
  }

  const total = left.length;

  return (
    <GameShell title="Word match" subtitle="Match each English word on the left with the correct Dangme word on the right." emoji="🔗">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border border-line bg-surface p-1">
          {(["concrete", "words"] as Mode[]).map((m) => (
            <button key={m} type="button" onClick={() => { setMode(m); setCategory("all"); }}
              className={cn("rounded-full px-4 py-1.5 text-sm font-semibold transition", mode === m ? "bg-accent text-on-accent" : "text-muted hover:text-fg")}>
              {m === "concrete" ? "Concrete nouns" : "Words"}
            </button>
          ))}
        </div>
        {mode === "concrete" && categories.length > 0 && (
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent">
            <option value="all">All classifications</option>
            {categories.map((c) => <option key={c.key} value={c.key}>{c.emoji} {c.label}</option>)}
          </select>
        )}
      </div>

      {phase === "loading" && <Spinner label="Loading word pairs…" />}
      {phase === "signedout" && <SignInPrompt message="Sign in to play Word match." />}
      {phase === "error" && <ErrorCard error={loadError} onRetry={load} title="Could not load word pairs" />}

      {(phase === "ready" || phase === "done") && (
        <>
          <ScoreBar items={[{ label: "Matched", value: `${correct} / ${total}` }, { label: "Moves", value: moves }]} />
          <Card className="p-4 sm:p-6">
            <div className="grid grid-cols-2 gap-3 sm:gap-6">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">English</p>
                <div className="space-y-2">
                  {left.map((item) => {
                    const isWrong = wrong?.includes(item.id);
                    const isSelected = selectedLeft === item.id;
                    return (
                      <button key={item.id} type="button" disabled={item.matched || phase !== "ready"} onClick={() => pickLeft(item.id)}
                        className={cn("w-full rounded-xl border px-3 py-3 text-left text-sm font-semibold transition sm:text-base",
                          item.matched ? "border-kente-500/40 bg-kente-500/10 text-muted" :
                          isWrong ? "border-danger-500 bg-danger-500/10 text-danger-500" :
                          isSelected ? "border-accent bg-accent-soft text-accent" :
                          "border-line bg-surface text-fg hover:border-accent")}>
                        {item.text}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Dangme</p>
                <div className="space-y-2">
                  {right.map((item) => {
                    const isWrong = wrong?.includes(item.id);
                    const isSelected = selectedRight === item.id;
                    return (
                      <button key={item.id} type="button" disabled={item.matched || phase !== "ready"} onClick={() => pickRight(item.id)}
                        className={cn("dialect w-full rounded-xl border px-3 py-3 text-left text-sm font-semibold transition sm:text-base",
                          item.matched ? "border-kente-500/40 bg-kente-500/10 text-muted" :
                          isWrong ? "border-danger-500 bg-danger-500/10 text-danger-500" :
                          isSelected ? "border-accent bg-accent-soft text-accent" :
                          "border-line bg-surface text-fg hover:border-accent")}>
                        {item.text}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {phase === "done" && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/40 bg-gold-100 px-5 py-4 dark:bg-gold-500/10">
                <p className="font-semibold text-fg">All matched in {moves} moves.</p>
                <Button onClick={load}>Play again</Button>
              </div>
            )}
          </Card>
        </>
      )}
    </GameShell>
  );
}