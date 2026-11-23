"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AuthError,
  gameLevel,
  recordSession,
  setGameLevel,
  type GameSessionResult,
} from "@/lib/api";

/** The five universal game levels. */
export const MAX_LEVEL = 5;

export const LEVEL_LABELS = [
  "Starter",
  "Explorer",
  "Builder",
  "Fluent",
  "Master",
] as const;

/** Map the shared 1–5 level onto the backends' easy/medium/hard buckets. */
export function levelDifficulty(level: number): "easy" | "medium" | "hard" {
  if (level <= 2) return "easy";
  if (level === 3) return "medium";
  return "hard";
}

/**
 * Load, persist and update one game's level. Signed-out visitors still get a
 * usable local level; the API failure is deliberately silent.
 */
export function useGameLevel(gameType: string, fallback = 1) {
  const [level, setLevel] = useState(fallback);
  const [auto, setAuto] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    gameLevel(gameType)
      .then((data) => {
        if (cancelled) return;
        if (data.success) {
          setLevel(Math.min(MAX_LEVEL, Math.max(1, data.level || 1)));
          setAuto(Boolean(data.auto));
        }
      })
      .catch((error) => {
        if (!(error instanceof AuthError)) {
          /* offline/default level is fine */
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [gameType]);

  const choose = useCallback(
    async (nextLevel: number, nextAuto = false) => {
      const safe = Math.min(MAX_LEVEL, Math.max(1, Math.round(nextLevel)));
      setLevel(safe);
      setAuto(nextAuto);
      try {
        const data = await setGameLevel(gameType, safe, nextAuto);
        if (data.success) {
          setLevel(data.level);
          setAuto(data.auto);
        }
      } catch {
        /* the local choice still applies for this session */
      }
    },
    [gameType],
  );

  /** Feed the `/api/game/session` response back into the picker. */
  const applySession = useCallback((result: GameSessionResult | null | undefined) => {
    if (!result?.success) return;
    if (typeof result.level === "number") setLevel(result.level);
    if (typeof result.auto === "boolean") setAuto(result.auto);
  }, []);

  return { level, auto, loading, choose, applySession };
}

/**
 * A game level plus a small answer buffer.
 *
 * One-question-at-a-time games used to post a session per answer with
 * `total_questions: 1`, which can never satisfy the backend's "80% over at
 * least 3 questions" promotion rule. `recordAnswer` collects answers and
 * flushes a real round every five questions, so auto-levelling works in every
 * game without changing how each screen scores.
 */
export function useGameSession(gameType: string, flushEvery = 5) {
  const { level, auto, loading, choose, applySession } = useGameLevel(gameType);
  const bufferRef = useRef({ score: 0, total: 0, correct: 0 });
  const stateRef = useRef({ level, auto });
  stateRef.current = { level, auto };

  const flush = useCallback(async () => {
    const buffer = bufferRef.current;
    if (buffer.total === 0) return null;
    bufferRef.current = { score: 0, total: 0, correct: 0 };
    const result = await recordSession(
      gameType,
      buffer.score,
      buffer.total,
      buffer.correct,
      stateRef.current,
    );
    applySession(result);
    return result;
  }, [applySession, gameType]);

  const recordAnswer = useCallback(
    (score: number, correct: boolean) => {
      const buffer = bufferRef.current;
      buffer.score += Math.max(0, Math.round(score));
      buffer.total += 1;
      buffer.correct += correct ? 1 : 0;
      if (buffer.total >= flushEvery) void flush();
    },
    [flush, flushEvery],
  );

  /** Record a completed round of any length in one call. */
  const finishRound = useCallback(
    async (score: number, total: number, correct: number) => {
      if (total <= 0) return null;
      const result = await recordSession(
        gameType,
        score,
        total,
        correct,
        stateRef.current,
      );
      applySession(result);
      return result;
    },
    [applySession, gameType],
  );

  return { level, auto, loading, choose, applySession, recordAnswer, flush, finishRound };
}
