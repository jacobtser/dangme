"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import {
  AuthError,
  mentionCompare,
  mentionQuestion,
  pronounce,
  recordSession,
  type MentionResult,
} from "@/lib/api";

const TOTAL_ROUNDS = 10;
const MAX_RECORD_MS = 5000;

type Phase = "loading" | "ready" | "recording" | "analyzing" | "result" | "finished" | "signedout" | "error";

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the recording."));
    reader.readAsDataURL(blob);
  });
}

export default function MentionPage() {
  const [word, setWord] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [result, setResult] = useState<MentionResult | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const autoStopRef = useRef<number | null>(null);
  const recordedRef = useRef(false);
  const wordRef = useRef<string | null>(null);
  wordRef.current = word;

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (autoStopRef.current !== null) {
      window.clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      stopTracks();
    };
  }, [stopTracks]);

  const analyse = useCallback(async (blob: Blob, target: string) => {
    setPhase("analyzing");
    setMicError(null);
    try {
      const dataUrl = await blobToDataUrl(blob);
      const response = await mentionCompare(target, dataUrl);
      if (!response.success) throw new Error(response.error || "Could not analyse the recording.");
      setResult(response);
      if (response.is_correct) {
        setScore((value) => value + Math.max(1, Math.round(response.accuracy_score)));
        setCorrectCount((value) => value + 1);
      }
      setPhase("result");
    } catch (e) {
      setMicError(e instanceof Error ? e.message : "Could not analyse the recording.");
      setPhase("ready");
    }
  }, []);

  const loadRound = useCallback(async (nextRound: number) => {
    setPhase("loading");
    setLoadError(null);
    setMicError(null);
    setResult(null);
    try {
      const question = await mentionQuestion();
      if (!question.success || !question.word) {
        throw new Error(question.error || "No pronunciation word was returned.");
      }
      setWord(question.word);
      setRound(nextRound);
      setPhase("ready");
    } catch (e) {
      if (e instanceof AuthError) setPhase("signedout");
      else {
        setLoadError(e);
        setPhase("error");
      }
    }
  }, []);

  const restart = useCallback(() => {
    recordedRef.current = false;
    setScore(0);
    setCorrectCount(0);
    setRound(0);
    void loadRound(1);
  }, [loadRound]);

  useEffect(() => {
    void loadRound(1);
  }, [loadRound]);

  const finish = useCallback(
    (finalScore: number, finalCorrect: number) => {
      if (!recordedRef.current) {
        recordedRef.current = true;
        recordSession("mention", finalScore, TOTAL_ROUNDS, finalCorrect);
      }
      setPhase("finished");
    },
    [],
  );

  function nextRound() {
    const following = round + 1;
    if (following > TOTAL_ROUNDS) {
      finish(score, correctCount);
      return;
    }
    void loadRound(following);
  }

  async function hearTarget() {
    if (!word) return;
    setPlaying(true);
    try {
      const url = await pronounce(word);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.onerror = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      /* best-effort */
    } finally {
      setPlaying(false);
    }
  }

  async function startRecording() {
    if (!word) return;
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("This browser does not support microphone recording.");
      return;
    }
    if (!window.isSecureContext) {
      setMicError("Microphone access needs a secure connection (https or localhost).");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setMicError("This browser does not support audio recording.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
      const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        stopTracks();
        const target = wordRef.current;
        if (target) void analyse(blob, target);
      };
      recorder.start();
      recorderRef.current = recorder;
      setPhase("recording");
      autoStopRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      }, MAX_RECORD_MS);
    } catch (e) {
      stopTracks();
      const name = e instanceof DOMException ? e.name : "";
      setMicError(
        name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access and try again."
          : name === "NotFoundError"
            ? "No microphone was found. Connect one and try again."
            : "Could not start recording. Check your microphone and try again.",
      );
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  return (
    <GameShell
      title="Pronunciation"
      subtitle="Listen to the word, then record yourself saying it back."
      emoji="🎙️"
    >
      {phase !== "finished" && (
        <ScoreBar
          items={[
            { label: "Round", value: `${Math.min(round || 1, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}` },
            { label: "Correct", value: correctCount },
            { label: "Score", value: score },
          ]}
        />
      )}

      {phase === "loading" && (
        <div className="flex justify-center py-16">
          <Loader label="Loading a word…" size="lg" inline={false} />
        </div>
      )}

      {phase === "signedout" && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to practise pronunciation.</p>
          <div className="mt-5 flex justify-center">
            <Button onClick={() => (window.location.href = "/login")}>Sign in</Button>
          </div>
        </Card>
      )}

      {phase === "error" && (
        <ErrorCard error={loadError} onRetry={() => void loadRound(round || 1)} title="Could not load a word" />
      )}

      {phase === "finished" && (
        <Card className="p-7 text-center sm:p-10">
          <p className="text-4xl">🎙️</p>
          <h2 className="mt-3 text-2xl font-extrabold text-fg">Practice complete</h2>
          <p className="mt-1 text-muted">
            You matched {correctCount} of {TOTAL_ROUNDS} words for {score} points.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={restart}>Practise again</Button>
            <Button variant="secondary" onClick={() => (window.location.href = "/app")}>
              All games
            </Button>
          </div>
        </Card>
      )}

      {(phase === "ready" || phase === "recording" || phase === "analyzing" || phase === "result") && word && (
        <Card className="p-5 text-center sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-subtle">Say this word</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <p className="dialect break-words text-4xl font-semibold text-accent sm:text-5xl">{word}</p>
            <button
              type="button"
              onClick={() => void hearTarget()}
              disabled={playing}
              aria-label="Listen to the word"
              className="grid h-11 w-11 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent disabled:opacity-60"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5 6 9H3v6h3l5 4V5z" />
                <path d="M16 9a4 4 0 0 1 0 6" />
              </svg>
            </button>
          </div>
          <p className="mt-2 text-sm text-muted">
            {playing ? "Playing the reference…" : "Listen first, then record yourself."}
          </p>

          <div className="mt-7 flex flex-col items-center gap-3">
            {phase === "recording" ? (
              <button
                type="button"
                onClick={stopRecording}
                className="relative inline-flex h-16 w-16 items-center justify-center rounded-full bg-danger-500 text-white shadow-lg transition hover:brightness-110"
                aria-label="Stop recording"
              >
                <span className="absolute inset-0 animate-ping rounded-full bg-danger-500/40" />
                <span className="relative h-5 w-5 rounded-sm bg-white" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startRecording()}
                disabled={phase === "analyzing"}
                className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-accent text-white shadow-[var(--shadow-glow)] transition hover:brightness-110 disabled:opacity-50"
                aria-label="Start recording"
              >
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
                </svg>
              </button>
            )}
            <p className={cn("text-sm font-semibold", phase === "recording" ? "text-danger-600" : "text-muted")}>
              {phase === "recording"
                ? "Recording… tap to stop (auto-stops after 5 seconds)"
                : phase === "analyzing"
                  ? "Analysing your pronunciation…"
                  : "Tap the microphone to record"}
            </p>
          </div>

          {micError && (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-danger-500/10 px-4 py-2 text-sm font-semibold text-danger-600">
              {micError}
            </p>
          )}

          {phase === "result" && result && (
            <div className="mx-auto mt-6 max-w-md rounded-2xl border border-line bg-elevated/60 p-5 text-left">
              <div className="flex items-center justify-between gap-3">
                <p className={cn("text-lg font-extrabold", result.is_correct ? "text-kente-600" : "text-danger-600")}>
                  {result.is_correct ? "Good pronunciation!" : "Keep practising"}
                </p>
                <span className="rounded-full bg-surface px-3 py-1 text-sm font-bold text-fg">
                  {result.accuracy_score}%
                </span>
              </div>
              <p className="mt-2 text-sm text-muted">{result.pitch_feedback}</p>
              {result.user_pitch > 0 && result.ref_pitch > 0 && (
                <p className="mt-1 text-xs text-subtle">
                  Your pitch {Math.round(result.user_pitch)} Hz · target {Math.round(result.ref_pitch)} Hz
                </p>
              )}
            </div>
          )}

          <div className="mt-7 flex flex-wrap justify-center gap-2">
            {phase === "result" && (
              <Button onClick={nextRound}>{round >= TOTAL_ROUNDS ? "See results" : "Next word"}</Button>
            )}
            {phase !== "recording" && phase !== "analyzing" && phase !== "result" && (
              <Button variant="secondary" onClick={() => void hearTarget()} disabled={playing}>
                Listen again
              </Button>
            )}
          </div>
        </Card>
      )}
    </GameShell>
  );
}
