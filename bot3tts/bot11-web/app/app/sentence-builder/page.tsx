"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import {
  AuthError,
  pronounce,
  recordSession,
  sentenceCheck,
  sentenceQuestion,
  type SentenceQuestion,
} from "@/lib/api";

export default function SentenceBuilderPage() {
  const [question, setQuestion] = useState<SentenceQuestion | null>(null);
  const [pool, setPool] = useState<{ word: string; id: number }[]>([]);
  const [chosen, setChosen] = useState<{ word: string; id: number }[]>([]);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [round, setRound] = useState(0);
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [signedOut, setSignedOut] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setChecked(false);
    setIsCorrect(false);
    setPool([]);
    setChosen([]);
    try {
      const result = await sentenceQuestion();
      if (!result.success) throw new Error(result.error || "Could not load a sentence.");
      setQuestion(result);
      setPool(result.scrambled_words.map((word, id) => ({ word, id })));
    } catch (e) {
      if (e instanceof AuthError) setSignedOut(true);
      else setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function pick(item: { word: string; id: number }) {
    if (checked) return;
    setPool((current) => current.filter((entry) => entry.id !== item.id));
    setChosen((current) => [...current, item]);
  }

  function unpick(item: { word: string; id: number }) {
    if (checked) return;
    setChosen((current) => current.filter((entry) => entry.id !== item.id));
    setPool((current) => [...current, item]);
  }

  async function check() {
    if (!question || checked || chosen.length === 0) return;
    const answer = chosen.map((item) => item.word).join(" ");
    const ok = answer.normalize("NFC").trim().toLowerCase() === question.correct_answer.normalize("NFC").trim().toLowerCase();
    setChecked(true);
    setIsCorrect(ok);
    setRound((value) => value + 1);
    if (ok) {
      setScore((value) => value + 20);
      setCorrectCount((value) => value + 1);
      recordSession("sentence-builder", 20, 1, 1);
    } else {
      recordSession("sentence-builder", 0, 1, 0);
    }
    try {
      await sentenceCheck(answer, question.correct_answer);
    } catch {
      /* local comparison stands */
    }
  }

  async function hear(text: string) {
    try {
      const url = await pronounce(text);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      /* best-effort */
    }
  }

  return (
    <GameShell title="Sentence Builder" subtitle="Arrange the words into a correct Dangme sentence." emoji="🧱">
      {loading && <div className="flex justify-center py-16"><Loader label="Loading a sentence…" size="lg" inline={false} /></div>}
      {signedOut && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to play Sentence Builder.</p>
          <div className="mt-5 flex justify-center"><Button onClick={() => (window.location.href = "/login")}>Sign in</Button></div>
        </Card>
      )}
      {error ? <ErrorCard error={error} onRetry={() => void load()} title="Could not load a sentence" /> : null}

      {question && !loading && (
        <>
          <ScoreBar
            items={[
              { label: "Round", value: round },
              { label: "Correct", value: correctCount },
              { label: "Score", value: score },
            ]}
          />
          <Card className="p-5 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-subtle">Build this sentence</p>
            <p className="mt-2 text-center text-lg font-semibold text-fg">“{question.english}”</p>

            <div className={cn("mt-6 min-h-24 rounded-2xl border-2 border-dashed p-3", isCorrect && checked ? "border-kente-500 bg-kente-500/5" : checked ? "border-danger-500 bg-danger-500/5" : "border-line bg-elevated/40")}>
              {chosen.length === 0 ? (
                <p className="py-5 text-center text-sm text-muted">Tap the words below in the right order.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {chosen.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => unpick(item)}
                      disabled={checked}
                      className={cn(
                        "dialect rounded-xl border px-3 py-2 text-lg font-semibold transition-colors",
                        checked
                          ? isCorrect
                            ? "border-kente-500 bg-kente-500/10 text-fg"
                            : "border-danger-500 bg-danger-500/10 text-fg"
                          : "border-accent bg-accent-soft text-accent hover:border-accent",
                      )}
                    >
                      {item.word}
                      {question.word_glosses?.[item.word] ? (
                        <span className="mt-0.5 block text-[10px] font-medium normal-case tracking-normal text-muted">
                          {question.word_glosses[item.word]}
                        </span>
                      ) : null}
                      {index < chosen.length - 1 && <span className="ml-1 text-xs text-subtle">·</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {pool.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pick(item)}
                  className="dialect rounded-xl border border-line bg-surface px-3 py-2 text-lg font-semibold text-fg transition-colors hover:border-accent hover:bg-accent-soft"
                >
                  {item.word}
                  {question.word_glosses?.[item.word] ? (
                    <span className="mt-0.5 block text-[10px] font-medium normal-case tracking-normal text-muted">
                      {question.word_glosses[item.word]}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>

            <p className="mt-3 text-center text-xs text-muted">
              Each word shows its English meaning underneath when the dictionary knows it.
            </p>

            {checked && (
              <div className="mt-5 rounded-2xl border border-line bg-elevated/60 p-4 text-sm">
                <p className={cn("font-bold", isCorrect ? "text-kente-600" : "text-danger-600")}>
                  {isCorrect ? "Perfect word order!" : "Not quite."}
                </p>
                {!isCorrect && (
                  <p className="mt-1 text-fg">
                    Correct sentence: <span className="dialect font-semibold text-accent">{question.correct_answer}</span>
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void hear(question.correct_answer)}
                  className="mt-2 text-xs font-semibold text-accent hover:underline"
                >
                  Listen to the sentence
                </button>
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {!checked ? (
                <Button onClick={() => void check()} disabled={chosen.length === 0}>Check sentence</Button>
              ) : (
                <Button onClick={() => void load()}>Next sentence</Button>
              )}
            </div>
          </Card>
        </>
      )}
    </GameShell>
  );
}
