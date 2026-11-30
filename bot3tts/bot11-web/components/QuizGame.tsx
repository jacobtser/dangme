"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, LinkButton, Card, ErrorCard, Loader, cn } from "@/components/ui";
import { AuthError, pronounce, recordSession, type GameSessionResult } from "@/lib/api";

type Phase = "loading" | "playing" | "answered" | "finished" | "signedout" | "error";

export type QuizAdapter<T> = {
  /** Load one question. */
  /** Fetch the next question; `round` counts from 0 within the round set. */
  load: (round: number) => Promise<T>;
  /** The question itself (already localised). */
  prompt: (q: T) => ReactNode;
  /** Multiple-choice options. Return [] to use a typed-answer box. */
  options: (q: T) => string[];
  /** The correct answer, compared to the picked option after normalisation. */
  answer: (q: T) => string;
  /** Optional hint shown under the prompt. */
  hint?: (q: T) => ReactNode;
  /** Optional Dangme word to make pronounceable. */
  audioWord?: (q: T) => string | null;
  /** Optional per-option label (defaults to the option text). `answered` is
   * true once the learner has chosen, so hints can wait until then. */
  optionLabel?: (q: T, option: string, answered: boolean) => ReactNode;
  /** Optional richer feedback; return null for the default. */
  feedback?: (q: T, correct: boolean) => ReactNode;
  /** Optional server-side check (keeps the authoritative validation). */
  check?: (q: T, picked: string) => Promise<{ is_correct: boolean; feedback?: string } | void>;
  /** Called for every answer (used by the flashcard SRS). */
  onAnswer?: (q: T, correct: boolean) => void;
};

function normalise(value: string) {
  return value.normalize("NFC").trim().toLowerCase();
}

export default function QuizGame<T>({
  title,
  subtitle,
  emoji,
  gameType,
  adapter,
  controls,
  roundSize = 10,
  points = 10,
  reloadKey = "default",
  intro,
  level,
  auto,
  onSession,
}: {
  title: string;
  subtitle?: string;
  emoji?: string;
  /** Leaderboard key — see GAME_TYPES in the Flask app. */
  gameType: string;
  adapter: QuizAdapter<T>;
  controls?: ReactNode;
  roundSize?: number;
  points?: number;
  /** Change this string to reload (e.g. when difficulty changes). */
  reloadKey?: string;
  intro?: ReactNode;
  /** Persisted 1–5 level sent with the round result. */
  level?: number;
  auto?: boolean;
  /** Called with the saved session, including any auto promotion. */
  onSession?: (result: GameSessionResult) => void;
}) {
  const [q, setQ] = useState<T | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [correct, setCorrect] = useState(false);
  const [serverFeedback, setServerFeedback] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [round, setRound] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [playingAudio, setPlayingAudio] = useState(false);
  const [promotedTo, setPromotedTo] = useState<number | null>(null);

  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;
  const recordedRef = useRef(false);

  // Questions already asked this round, so a lucky draw never repeats one.
  const seenRef = useRef<Set<string>>(new Set());
  const roundRef = useRef(0);

  const next = useCallback(async () => {
    setPhase("loading");
    setPicked(null);
    setTyped("");
    setServerFeedback(null);
    try {
      const adapter = adapterRef.current;
      let question = await adapter.load(roundRef.current);
      for (let attempt = 0; attempt < 4; attempt += 1) {
        // Identity of the question: its answer and (when plain text) its
        // prompt. Not the options, whose order and distractors are random.
        const prompt = adapter.prompt(question);
        const key = [
          normalise(adapter.answer(question)),
          typeof prompt === "string" || typeof prompt === "number" ? String(prompt) : "",
          adapter.audioWord?.(question) ?? "",
        ].join("|");
        if (!seenRef.current.has(key)) {
          seenRef.current.add(key);
          break;
        }
        question = await adapter.load(roundRef.current);
      }
      setQ(question);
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

  const restart = useCallback(() => {
    recordedRef.current = false;
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setRound(0);
    roundRef.current = 0;
    seenRef.current = new Set();
    setCorrectCount(0);
    setPromotedTo(null);
    setQ(null);
    void next();
  }, [next]);

  useEffect(() => {
    restart();
  }, [restart, reloadKey]);

  const finish = useCallback(
    (finalScore: number, finalCorrect: number) => {
      if (!recordedRef.current) {
        recordedRef.current = true;
        void recordSession(gameType, finalScore, roundSize, finalCorrect, {
          level,
          auto,
        }).then((result) => {
          if (!result.success) return;
          if (result.level_up && result.promoted_to) setPromotedTo(result.promoted_to);
          onSession?.(result);
        });
      }
      setPhase("finished");
    },
    [auto, gameType, level, onSession, roundSize],
  );

  async function choose(option: string) {
    if (phase !== "playing" || !q) return;
    const expected = adapterRef.current.answer(q);
    const isRight = normalise(option) === normalise(expected);
    setPicked(option);
    setCorrect(isRight);
    setPhase("answered");

    let feedback: string | null = null;
    if (adapterRef.current.check) {
      try {
        const result = await adapterRef.current.check(q, option);
        if (result && typeof result.is_correct === "boolean") {
          feedback = result.feedback ?? null;
        }
      } catch {
        /* the local comparison remains authoritative for feedback */
      }
    }
    setServerFeedback(feedback);
    adapterRef.current.onAnswer?.(q, isRight);

    const nextScore = score + (isRight ? points : 0);
    const nextRound = round + 1;
    const nextCorrect = correctCount + (isRight ? 1 : 0);
    setScore(nextScore);
    setCorrectCount(nextCorrect);
    setRound(nextRound);
    roundRef.current = nextRound;
    if (isRight) {
      const s = streak + 1;
      setStreak(s);
      setBestStreak((b) => Math.max(b, s));
    } else {
      setStreak(0);
    }
  }

  function advance() {
    if (round >= roundSize) {
      finish(score, correctCount);
      return;
    }
    void next();
  }

  async function playAudio() {
    if (!q) return;
    const word = adapterRef.current.audioWord?.(q);
    if (!word) return;
    setPlayingAudio(true);
    try {
      const url = await pronounce(word);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.onerror = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      /* pronunciation is best-effort */
    } finally {
      setPlayingAudio(false);
    }
  }

  const options = q ? adapterRef.current.options(q) : [];
  const typedMode = options.length === 0;
  const hint = q ? adapterRef.current.hint?.(q) : null;
  const feedback = q ? adapterRef.current.feedback?.(q, correct) : null;
  const hasAudio = q ? Boolean(adapterRef.current.audioWord?.(q)) : false;

  return (
    <GameShell title={title} subtitle={subtitle} emoji={emoji}>
      {controls && <div className="mb-4">{controls}</div>}

      {phase !== "finished" && (
        <ScoreBar
          items={[
            { label: "Round", value: `${Math.min(round + (phase === "answered" ? 0 : 1), roundSize)} / ${roundSize}` },
            { label: "Streak", value: streak },
            { label: "Best", value: bestStreak },
            { label: "Score", value: score },
          ]}
        />
      )}

      {phase === "loading" && (
        <div className="flex justify-center py-16">
          <Loader label="Loading a question…" size="lg" inline={false} />
        </div>
      )}

      {phase === "signedout" && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to play {title}.</p>
          <div className="mt-5 flex justify-center">
            <Button onClick={() => (window.location.href = "/login")}>Sign in</Button>
          </div>
        </Card>
      )}

      {phase === "error" && (
        <ErrorCard error={loadError} onRetry={() => void next()} title="Could not load a question" />
      )}

      {phase === "finished" && (
        <Card className="p-7 text-center sm:p-10">
          <h2 className="mt-3 text-2xl font-extrabold text-fg">Round complete</h2>
          <p className="mt-1 text-muted">
            You answered {correctCount} of {roundSize} correctly.
          </p>
          {promotedTo && (
            <p className="mx-auto mt-4 w-fit rounded-full border border-kente-500/40 bg-kente-500/10 px-4 py-1.5 text-sm font-bold text-kente-600 dark:text-kente-400">
              🎉 Level up — you are now Level {promotedTo}!
            </p>
          )}
          <div className="mx-auto mt-6 grid max-w-sm grid-cols-3 gap-3">
            {[
              { label: "Score", value: score },
              { label: "Correct", value: `${correctCount}/${roundSize}` },
              { label: "Best streak", value: bestStreak },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-line bg-elevated/60 px-3 py-4">
                <p className="text-xl font-extrabold text-fg">{item.value}</p>
                <p className="mt-1 text-[11px] font-bold text-subtle">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Button onClick={restart}>Play again</Button>
            <LinkButton variant="secondary" href="/app">
              All games
            </LinkButton>
          </div>
        </Card>
      )}

      {(phase === "playing" || phase === "answered") && q && (
        <Card className="p-5 sm:p-8">
          {intro && <div className="mb-3">{intro}</div>}
          <div className="text-center">
            {adapterRef.current.prompt(q)}
            {hint && <div className="mt-3 text-sm text-muted">{hint}</div>}
            {hasAudio && (
              <button
                type="button"
                onClick={() => void playAudio()}
                disabled={playingAudio}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6 9H3v6h3l5 4V5z" />
                  <path d="M16 9a4 4 0 0 1 0 6" />
                </svg>
                {playingAudio ? "Playing…" : "Listen"}
              </button>
            )}
          </div>

          {typedMode ? (
            <form
              className="mx-auto mt-7 flex max-w-md flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (phase === "playing" && typed.trim()) void choose(typed);
              }}
            >
              <input
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                disabled={phase === "answered"}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Type your answer…"
                className="h-12 flex-1 rounded-2xl border border-line bg-surface px-4 text-base text-fg placeholder:text-muted focus:border-accent focus:outline-none"
              />
              <Button type="submit" disabled={phase === "answered" || !typed.trim()}>
                Check
              </Button>
            </form>
          ) : (
            <div className={cn("mt-7 grid gap-3", options.length > 2 ? "sm:grid-cols-2" : "")}>
              {options.map((opt) => {
                const isPicked = picked === opt;
                const isCorrectOpt = normalise(opt) === normalise(adapterRef.current.answer(q));
                let cls = "border-line bg-surface hover:border-accent hover:bg-accent-soft/50";
                if (phase === "answered") {
                  if (isCorrectOpt) cls = "border-kente-500 bg-kente-500/10 text-fg";
                  else if (isPicked) cls = "border-danger-500 bg-danger-500/10 text-fg";
                  else cls = "border-line bg-surface opacity-50";
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => void choose(opt)}
                    disabled={phase === "answered"}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-left font-semibold text-fg transition-all duration-300",
                      cls,
                    )}
                  >
                    <span className="min-w-0 break-words">
                      {adapterRef.current.optionLabel?.(q, opt, phase === "answered") ?? opt}
                    </span>
                    {phase === "answered" && isCorrectOpt && <span className="shrink-0 text-kente-500">✓</span>}
                    {phase === "answered" && isPicked && !correct && <span className="shrink-0 text-danger-500">✕</span>}
                  </button>
                );
              })}
            </div>
          )}

          {phase === "answered" && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="min-w-0">
                <p className={cn("font-semibold", correct ? "text-kente-500" : "text-danger-500")}>
                  {correct ? `Correct! +${points}` : "Not quite."}
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {serverFeedback ||
                    feedback ||
                    (correct ? null : `Answer: ${adapterRef.current.answer(q)}`)}
                </p>
              </div>
              <Button onClick={advance}>{round >= roundSize ? "See results" : "Next"}</Button>
            </div>
          )}
        </Card>
      )}
    </GameShell>
  );
}
