"use client";

import { useEffect, useRef, useState } from "react";
import { AuthError, errorMessage, transcribeAudio } from "@/lib/api";
import { Loader, cn } from "@/components/ui";

const MAX_RECORD_MS = 20_000;
const MIN_RECORD_MS = 350;

type Phase = "idle" | "requesting" | "recording" | "transcribing";

type VoiceMicButtonProps = {
  disabled?: boolean;
  onTranscript: (text: string) => void;
  onAuthRequired?: () => void;
  onError?: (message: string | null) => void;
  className?: string;
};

/**
 * Compact English speech-to-text control for the Translator.
 *
 * It records a short clip with MediaRecorder, lets the backend transcribe it
 * with Groq Whisper, and hands the words back to the caller. Translation and
 * TTS remain the responsibility of the page, so typed and spoken input always
 * go through exactly the same pipeline.
 */
export default function VoiceMicButton({
  disabled = false,
  onTranscript,
  onAuthRequired,
  onError,
  className,
}: VoiceMicButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const tickRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const discardRef = useRef(false);
  const mountedRef = useRef(true);
  const transcribeSeq = useRef(0);
  const startingRef = useRef(false);

  // Keep the latest callbacks without restarting a recording when the page
  // re-renders (for example after a language or target choice changes).
  const callbacksRef = useRef({ onTranscript, onAuthRequired, onError });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onAuthRequired, onError };
  }, [onTranscript, onAuthRequired, onError]);

  function clearTimers() {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }

  function releaseStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  function finishRecording() {
    releaseStream();
    clearTimers();
    recorderRef.current = null;
  }

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      discardRef.current = true;
      transcribeSeq.current += 1;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      releaseStream();
      clearTimers();
    };
  }, []);

  async function transcribe(blob: Blob) {
    const seq = ++transcribeSeq.current;
    if (mountedRef.current) setPhase("transcribing");

    try {
      const response = await transcribeAudio(blob, "en");
      if (seq !== transcribeSeq.current || discardRef.current) return;
      if (!response.success) {
        throw new Error(response.error || "Could not transcribe that recording.");
      }
      const heard = (response.text || "").trim();
      if (!heard) {
        throw new Error("No speech was detected. Please speak a little louder and try again.");
      }
      if (mountedRef.current) setPhase("idle");
      callbacksRef.current.onTranscript(heard);
    } catch (e) {
      if (seq !== transcribeSeq.current || discardRef.current) return;
      if (mountedRef.current) setPhase("idle");
      if (e instanceof AuthError) callbacksRef.current.onAuthRequired?.();
      else callbacksRef.current.onError?.(errorMessage(e, "Could not transcribe that recording."));
    }
  }

  async function startRecording() {
    if (disabled || phase !== "idle" || startingRef.current) return;
    callbacksRef.current.onError?.(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      callbacksRef.current.onError?.(
        "This browser cannot record audio. Please use a recent version of Chrome, Edge, Firefox or Safari.",
      );
      return;
    }
    if (!window.isSecureContext) {
      callbacksRef.current.onError?.(
        "Microphone access needs HTTPS or localhost. Open the secure link or use the computer running the app.",
      );
      return;
    }

    startingRef.current = true;
    discardRef.current = false;
    setPhase("requesting");
    setSeconds(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });

      if (discardRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;

      // Prefer the smallest, best-supported container each browser offers.
      const candidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
      const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const elapsed = Date.now() - startedAtRef.current;
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        finishRecording();

        if (discardRef.current) return;
        if (elapsed < MIN_RECORD_MS || blob.size < 1200) {
          setPhase("idle");
          callbacksRef.current.onError?.(
            "That was too quick — hold the microphone and speak a full sentence.",
          );
          return;
        }
        void transcribe(blob);
      };

      recorder.onerror = () => {
        finishRecording();
        setPhase("idle");
        callbacksRef.current.onError?.(
          "The recording stopped unexpectedly. Please try again.",
        );
      };

      recorder.start();
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setPhase("recording");

      tickRef.current = window.setInterval(() => {
        setSeconds((value) => value + 1);
      }, 1000);
      maxTimerRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      }, MAX_RECORD_MS);
    } catch (e) {
      finishRecording();
      setPhase("idle");
      const name = e instanceof DOMException ? e.name : "";
      callbacksRef.current.onError?.(
        name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access and try again."
          : name === "NotFoundError"
            ? "No microphone was found. Connect one and try again."
            : "Could not start recording. Check your microphone and try again.",
      );
    } finally {
      startingRef.current = false;
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function toggle() {
    if (phase === "recording") stopRecording();
    else void startRecording();
  }

  const recording = phase === "recording";
  const busy = phase === "requesting" || phase === "transcribing";
  const label = recording
    ? `Stop · ${seconds}s`
    : phase === "requesting"
      ? "Opening mic…"
      : phase === "transcribing"
        ? "Writing it down…"
        : "Speak English";

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy || (disabled && !recording)}
      aria-label={recording ? "Stop recording English speech" : "Record English speech"}
      title={
        recording
          ? "Tap to stop — recording stops automatically at 20 seconds."
          : "Speak English instead of typing. Your words appear in the box."
      }
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
        recording
          ? "border-danger-500/40 bg-danger-500/10 text-danger-500"
          : "border-line bg-surface text-fg hover:border-accent hover:text-accent",
        (busy || (disabled && !recording)) && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      {busy ? (
        <Loader size="xs" />
      ) : (
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill={recording ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          {recording ? (
            <rect x="6" y="6" width="12" height="12" rx="2" />
          ) : (
            <>
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
            </>
          )}
        </svg>
      )}
      <span aria-live="polite">{label}</span>
    </button>
  );
}
