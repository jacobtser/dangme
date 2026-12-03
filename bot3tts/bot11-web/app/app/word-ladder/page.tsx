"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import {
  AuthError,
  pronounce,
  recordSession,
  wordLadderCheck,
  wordLadderQuestion,
  type WordLadderQuestion,
} from "@/lib/api";

export default function WordLadderPage() {
  const [question, setQuestion] = useState<WordLadderQuestion | null>(null);
  const [chain, setChain] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [score, setScore] = useState(0);
  const [games, setGames] = useState(0);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [solved, setSolved] = useState(false);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    setValue("");
    setSolved(false);
    setChain([]);
    try {
      const result = await wordLadderQuestion();
      if (!result.success) throw new Error(result.error || "Could not build a ladder.");
      setQuestion(result);
      setChain([result.start_word]);
    } catch (e) {
      if (e instanceof AuthError) setSignedOut(true);
      else setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function hear(word: string) {
    try {
      const url = await pronounce(word);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      /* best-effort */
    }
  }

  async function submit() {
    if (!question || solved || checking) return;
    const next = value.normalize("NFC").trim().toLowerCase();
    if (!next) return;
    if (next === chain[chain.length - 1]) {
      setMessage({ tone: "bad", text: "Enter a different word." });
      return;
    }
    setChecking(true);
    setMessage(null);
    try {
      const result = await wordLadderCheck(chain[chain.length - 1], next);
      if (!result.valid_step) {
        setMessage({ tone: "bad", text: result.reason || "A ladder step may change exactly one letter." });
        return;
      }
      const nextChain = [...chain, next];
      setChain(nextChain);
      setValue("");
      if (next === question.target_word) {
        const bonus = 25 + Math.max(0, question.steps - (nextChain.length - 1)) * 5;
        setScore((current) => current + bonus);
        setSolved(true);
        setMessage({ tone: "ok", text: `You reached ${question.target_word}! +${bonus}` });
        recordSession("word-ladder", bonus, 1, 1);
        setGames((current) => current + 1);
      } else {
        setMessage({ tone: "ok", text: `Good step: ${next}` });
      }
    } catch (e) {
      setMessage({ tone: "bad", text: e instanceof Error ? e.message : "Could not check that step." });
    } finally {
      setChecking(false);
    }
  }

  function hint() {
    if (!question) return;
    const target = question.target_word;
    const currentWord = chain[chain.length - 1];
    const differing: number[] = [];
    for (let i = 0; i < Math.max(target.length, currentWord.length); i++) {
      if ((target[i] || "") !== (currentWord[i] || "")) differing.push(i);
    }
    if (differing.length === 0) return;
    const idx = differing[0];
    const letter = target[idx];
    setMessage({
      tone: "bad",
      text: `Hint: change letter ${idx + 1} to "${letter}" to get closer to the target.`,
    });
  }

  const targetLength = question?.target_word.length || 0;

  return (
    <GameShell title="Word Ladder" subtitle="Change one letter at a time to reach the target word." emoji="🪜">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => void load()} disabled={loading}>New ladder</Button>
        <span className="text-xs font-semibold text-subtle">{games} completed</span>
      </div>

      {loading && <div className="flex justify-center py-16"><Loader label="Building a ladder…" size="lg" inline={false} /></div>}
      {signedOut && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to play Word Ladder.</p>
          <div className="mt-5 flex justify-center"><Button onClick={() => (window.location.href = "/login")}>Sign in</Button></div>
        </Card>
      )}
      {error ? <ErrorCard error={error} onRetry={() => void load()} title="Could not load a ladder" /> : null}

      {question && !loading && (
        <>
          <ScoreBar
            items={[
              { label: "Score", value: score },
              { label: "Steps", value: chain.length - 1 },
              { label: "Target", value: `${targetLength} letters` },
            ]}
          />
          <Card className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-center gap-3 text-center">
              <div>
                <p className="text-[10px] font-bold text-subtle">Start</p>
                <p className="dialect mt-1 text-2xl font-semibold text-fg">{question.start_word}</p>
                {question.start_english && <p className="text-xs text-muted">{question.start_english}</p>}
              </div>
              <span className="text-2xl text-subtle">→</span>
              <div>
                <p className="text-[10px] font-bold text-subtle">Target</p>
                <p className="dialect mt-1 text-2xl font-semibold text-accent">{question.target_word}</p>
                {question.target_english && <p className="text-xs text-muted">{question.target_english}</p>}
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              {chain.map((word, index) => (
                <button
                  key={`${word}-${index}`}
                  type="button"
                  onClick={() => void hear(word)}
                  title="Listen"
                  className={cn(
                    "rounded-xl border px-3 py-2 text-lg font-semibold transition-colors",
                    index === chain.length - 1
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-line bg-elevated text-fg hover:border-accent",
                  )}
                >
                  <span className="dialect">{word}</span>
                </button>
              ))}
            </div>

            {!solved ? (
              <form
                className="mx-auto mt-7 flex max-w-md flex-col gap-2 sm:flex-row"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
              >
                <input
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  disabled={checking}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder={`Change one letter of “${chain[chain.length - 1] || ""}”…`}
                  className="h-12 flex-1 rounded-2xl border border-line bg-surface px-4 text-base font-semibold text-fg placeholder:font-normal placeholder:text-muted focus:border-accent focus:outline-none"
                />
                <Button type="submit" disabled={!value.trim() || checking}>Add step</Button>
              </form>
            ) : (
              <div className="mt-7 text-center">
                <p className="text-lg font-bold text-kente-600">Ladder complete in {chain.length - 1} steps!</p>
                <Button className="mt-4" onClick={() => void load()}>Next ladder</Button>
              </div>
            )}

            {message && (
              <p className={cn("mt-4 rounded-2xl px-4 py-2 text-center text-sm font-semibold", message.tone === "ok" ? "bg-kente-500/10 text-kente-600" : "bg-warning-500/10 text-warning-600")}>
                {message.text}
              </p>
            )}

            <div className="mt-4 flex justify-center">
              <Button size="sm" variant="ghost" onClick={hint}>Show a hint</Button>
            </div>
          </Card>
        </>
      )}
    </GameShell>
  );
}
