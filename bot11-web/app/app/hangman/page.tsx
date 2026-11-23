"use client";

import { useCallback, useEffect, useState } from "react";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, type HangmanQuestion, hangmanGuess, hangmanQuestion, recordSession } from "@/lib/api";

type Phase = "loading" | "playing" | "won" | "lost" | "signedout" | "error";

const LETTERS = "abcdefghijklmnoprstuvwyzɔɛ".split("");

export default function HangmanGame() {
  const [q, setQ] = useState<HangmanQuestion | null>(null);
  const [display, setDisplay] = useState("");
  const [tried, setTried] = useState<string[]>([]);
  const [wrong, setWrong] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const start = useCallback(async () => {
    setPhase("loading");
    setTried([]);
    setWrong(0);
    setShowHint(false);
    try {
      const question = await hangmanQuestion("medium");
      setQ(question);
      setDisplay(question.display);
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
    start();
  }, [start]);

  async function guess(letter: string) {
    if (!q || busy || phase !== "playing" || tried.includes(letter)) return;
    setBusy(true);
    setTried((t) => [...t, letter]);
    try {
      const res = await hangmanGuess(q.word, letter, display);
      if (res.is_correct_guess) {
        setDisplay(res.display);
        if (!res.display.includes("_")) {
          setPhase("won");
          recordSession("hangman", 20, q.word.length, q.word.length);
        }
      } else {
        const w = wrong + 1;
        setWrong(w);
        if (w >= q.max_wrong) {
          setDisplay(q.word);
          setPhase("lost");
          recordSession("hangman", 0, q.word.length, 0);
        }
      }
    } catch {
      setPhase("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <GameShell title="Hangman" subtitle="Guess the Dangme word, one letter at a time." emoji="🪢">
      {phase === "loading" && <Spinner label="Choosing a word…" />}
      {phase === "signedout" && <SignInPrompt message="Sign in to play Hangman." />}
      {phase === "error" && <ErrorCard error={loadError} onRetry={start} title="Could not start a round" />}

      {q && (phase === "playing" || phase === "won" || phase === "lost") && (
        <>
          <ScoreBar
            items={[
              { label: "Lives left", value: Math.max(0, q.max_wrong - wrong) },
              { label: "Letters used", value: `${tried.length}` },
            ]}
          />
          <Card className="p-5 sm:p-8">
            <p className="dialect break-words text-center text-2xl tracking-[0.18em] text-accent sm:text-4xl sm:tracking-[0.35em]">{display}</p>
            {q.hint && (
              <p className="mt-3 text-center text-sm text-subtle">
                {showHint ? (
                  <>
                    Meaning: <span className="font-semibold text-fg">{q.hint}</span>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="rounded-full bg-elevated px-3 py-1.5 font-medium text-muted transition hover:bg-accent-soft hover:text-accent"
                  >
                    Show hint
                  </button>
                )}
              </p>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-x-0.5 gap-y-2 sm:gap-1.5">
              {LETTERS.map((l) => {
                const used = tried.includes(l);
                return (
                  <button
                    key={l}
                    type="button"
                    onClick={() => guess(l)}
                    disabled={used || phase !== "playing"}
                    className={cn(
                      "grid h-10 w-9 place-items-center rounded-lg border text-sm font-semibold uppercase transition sm:h-9 sm:w-9",
                      used
                        ? "border-line bg-elevated text-subtle/50"
                        : "border-line bg-surface text-fg hover:border-accent hover:text-accent",
                    )}
                  >
                    {l}
                  </button>
                );
              })}
            </div>

            {phase !== "playing" && (
              <div className={cn("mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3", phase === "won" ? "bg-kente-500/10" : "bg-danger-500/10")}>
                <p className={cn("font-semibold", phase === "won" ? "text-kente-500" : "text-danger-500")}>
                  {phase === "won" ? (
                    "Correct!"
                  ) : (
                    <>
                      Out of tries — the word was <span className="dialect">“{q.word}”</span>
                    </>
                  )}
                </p>
                <Button onClick={start}>Next word</Button>
              </div>
            )}
          </Card>

          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <button type="button" onClick={() => setShowHint((s) => !s)} className="text-muted transition hover:text-accent">
              {showHint ? "Hide hint" : "Show hint"}
            </button>
            <ScoreBar items={[{ label: "Wrong", value: `${wrong} / ${q.max_wrong}` }]} />
          </div>
        </>
      )}
    </GameShell>
  );
}
