"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, type PictureCategory, type PictureOption, type PictureQuestion, pictureCategories, pictureCheck, pictureQuestion, recordSession } from "@/lib/api";

type Phase = "loading" | "playing" | "answered" | "signedout" | "error";

export default function PictureGame() {
  const [cats, setCats] = useState<PictureCategory[]>([]);
  const [category, setCategory] = useState("all");
  const [mode, setMode] = useState<"p2w" | "w2p">("p2w");
  const [q, setQ] = useState<PictureQuestion | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [correctIdx, setCorrectIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    pictureCategories()
      .then((r) => setCats(r.categories))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setPhase("loading");
    setPicked(null);
    setCorrectIdx(null);
    setShowHint(false);
    try {
      const question = await pictureQuestion(mode, category);
      setQ(question);
      setCorrectIdx(question.correct_index);
      setPhase("playing");
    } catch (e) {
      if (e instanceof AuthError) {
        setPhase("signedout");
      } else {
        setLoadError(e);
        setPhase("error");
      }
    }
  }, [mode, category]);

  useEffect(() => {
    load();
  }, [load]);

  async function choose(idx: number) {
    if (!q || phase !== "playing") return;
    setPicked(idx);
    const answer = mode === "p2w" ? (q.options[idx] as string) : (q.options[idx] as PictureOption).dangme;
    const ok = idx === q.correct_index;
    if (ok) {
      setScore((s) => s + 10);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
    }
    setPhase("answered");
    recordSession("picture", ok ? 10 : 0, 1, ok ? 1 : 0);
    try {
      await pictureCheck(answer, q.exclude_key);
    } catch {
      /* keep local result */
    }
  }

  return (
    <GameShell title="Picture game" subtitle="Connect what you see with the Dangme word." emoji="🖼️">
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="flex w-full rounded-full border border-line bg-surface p-1 sm:w-auto">
          {(["p2w", "w2p"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={cn("flex-1 rounded-full px-3 py-2 text-sm font-semibold transition sm:flex-none sm:px-4 sm:py-1.5", mode === m ? "bg-accent text-on-accent" : "text-muted hover:text-fg")}>
              <span className="sm:hidden">{m === "p2w" ? "Pic → word" : "Word → pic"}</span>
              <span className="hidden sm:inline">{m === "p2w" ? "Picture → word" : "Word → picture"}</span>
            </button>
          ))}
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent sm:w-auto">
          <option value="all">All categories</option>
          {cats.map((c) => (
            <option key={c.key} value={c.key}>
              {c.emoji} {c.label}
            </option>
          ))}
        </select>
      </div>

      {phase === "loading" && <Spinner label="Loading…" />}
      {phase === "signedout" && <SignInPrompt message="Sign in to play the picture game." />}
      {phase === "error" && <ErrorCard error={loadError} onRetry={load} title="Could not load a picture question" />}

      {(phase === "playing" || phase === "answered") && q && (
        <>
          <ScoreBar items={[{ label: "Score", value: score }, { label: "Streak", value: streak }]} />
          <Card className="p-5 sm:p-6">
            {mode === "p2w" ? (
              <div className="grid h-56 place-items-center overflow-hidden rounded-2xl bg-elevated">
                {q.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={q.image_url} alt="What is this?" loading="lazy" decoding="async" className="max-h-56 max-w-full object-contain" />
                ) : (
                  <span className="text-2xl font-semibold text-accent">{q.english}</span>
                )}
              </div>
            ) : (
              <p className="dialect break-words py-6 text-center text-2xl font-semibold text-accent sm:py-8 sm:text-4xl">{q.dangme}</p>
            )}

            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:border-accent hover:text-accent"
              >
                {showHint ? `English name: ${q.english}` : "Hint: show English name"}
              </button>
            </div>

            <div className={mode === "p2w" ? "mt-6 grid gap-3 sm:grid-cols-2" : "mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4"}>
              {q.options.map((opt, idx) => {
                const o = opt as PictureOption;
                const label = mode === "p2w" ? (opt as string) : o.english;
                const state =
                  phase === "answered"
                    ? idx === correctIdx
                      ? "border-kente-500 bg-kente-500/10"
                      : picked === idx
                        ? "border-danger-500 bg-danger-500/10"
                        : "border-line opacity-50"
                    : "border-line bg-surface hover:border-accent";
                return (
                  <button key={idx} type="button" onClick={() => choose(idx)} disabled={phase !== "playing"} className={cn("flex items-center justify-center gap-2 rounded-2xl border p-3 text-center text-sm font-semibold text-fg transition", state)}>
                    {mode === "w2p" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.image_url} alt={o.english} loading="lazy" decoding="async" className="h-20 w-full rounded-xl object-cover sm:h-24" />
                    ) : (
                      <span className="dialect break-words text-base sm:text-lg">{label}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {phase === "answered" && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className={cn("font-semibold", picked === correctIdx ? "text-kente-500" : "text-danger-500")}>
                  {picked === correctIdx ? "Correct!" : `Answer: ${q.dangme} — ${q.english}`}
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
