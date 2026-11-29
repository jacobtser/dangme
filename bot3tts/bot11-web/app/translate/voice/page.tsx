"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import { Reveal } from "@/components/motion";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconTile,
  LinkButton,
  Loader,
  cn,
} from "@/components/ui";
import {
  AuthError,
  currentUser,
  errorMessage,
  translate,
  transcribeAudio,
  ttsClip,
} from "@/lib/api";
import { audioReady, copyReady, notify, translationReady } from "@/lib/feedback";
import TranslationModelSelect, {
  TranslationReviewNotice,
} from "@/components/TranslationModelSelect";

/* --------------------------------------------------------------- config --- */

const MAX_RECORD_MS = 20_000;
const MIN_RECORD_MS = 350;

type AuthState = "checking" | "ready" | "signedout";
type Phase = "idle" | "requesting" | "recording" | "transcribing";

/** The 13 voices the backend synthesises (VALID_VOICES in routes.py). */
const VOICE_GROUPS = [
  {
    label: "Everyday",
    voices: [
      { key: "adult-female", label: "Adult female" },
      { key: "adult-male", label: "Adult male" },
      { key: "original", label: "Original recording" },
    ],
  },
  {
    label: "Young",
    voices: [
      { key: "adolescent-female", label: "Teen girl" },
      { key: "adolescent-male", label: "Teen boy" },
      { key: "baby-female", label: "Baby girl" },
      { key: "baby-male", label: "Baby boy" },
    ],
  },
  {
    label: "Elder",
    voices: [
      { key: "elderly-female", label: "Elder woman" },
      { key: "elderly-male", label: "Elder man" },
    ],
  },
  {
    label: "Fun",
    voices: [
      { key: "monkey", label: "Monkey" },
      { key: "parrot", label: "Parrot" },
      { key: "sparrow", label: "Song sparrow" },
      { key: "dolphin", label: "Dolphin" },
    ],
  },
];

const SPEED_PRESETS = [0.75, 1, 1.25];

function fmtSpeed(speed: number): string {
  return `${speed.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}×`;
}

/* ----------------------------------------------------------------- page --- */

export default function VoiceTranslatePage() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [method, setMethod] = useState<string | null>(null);
  const [resultNeedsReview, setResultNeedsReview] = useState(false);
  const [model, setModel] = useState("default");
  const [translating, setTranslating] = useState(false);
  const [preparingAudio, setPreparingAudio] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [micProblem, setMicProblem] = useState<string | null>(null);
  const [voice, setVoice] = useState("adult-female");
  const [speed, setSpeed] = useState(1);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const tickRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const transcribeSeq = useRef(0);
  const translateSeq = useRef(0);
  // Captured when a recording starts; the MediaRecorder onstop closure is stale.
  const recordingModelRef = useRef(model);
  const audioSeq = useRef(0);
  const discardRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioKeyRef = useRef("");

  /* -- session + browser checks ------------------------------------------ */
  useEffect(() => {
    let cancelled = false;
    currentUser()
      .then(() => {
        if (!cancelled) setAuthState("ready");
      })
      .catch((e) => {
        if (!cancelled) setAuthState(e instanceof AuthError ? "signedout" : "ready");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicProblem(
        "This browser cannot record audio. Please use a recent version of Chrome, Edge, Firefox or Safari.",
      );
      return;
    }
    if (!window.isSecureContext) {
      setMicProblem(
        "Microphone access needs HTTPS or localhost. Open the secure link or use the computer running the app.",
      );
    }
  }, []);

  useEffect(() => {
    return () => {
      discardRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (tickRef.current !== null) window.clearInterval(tickRef.current);
      if (maxTimerRef.current !== null) window.clearTimeout(maxTimerRef.current);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  /* -- recording ---------------------------------------------------------- */
  function clearRecordingTimers() {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }

  function releaseMicrophone() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  function finishRecording() {
    releaseMicrophone();
    clearRecordingTimers();
    recorderRef.current = null;
  }

  function stopAudio() {
    audioSeq.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setPlaying(false);
    setPreparingAudio(false);
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    audioKeyRef.current = "";
  }

  async function startRecording() {
    if (phase !== "idle" || authState !== "ready" || micProblem) return;

    discardRef.current = false;
    recordingModelRef.current = model;
    setError(null);
    setPhase("requesting");
    setTranscript("");
    setResult(null);
    setMethod(null);
    setResultNeedsReview(false);
    setTranslating(false);
    transcribeSeq.current += 1;
    translateSeq.current += 1;
    stopAudio();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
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
          setError("That was too quick — hold the microphone and speak a full sentence.");
          return;
        }
        void transcribe(blob);
      };

      recorder.onerror = () => {
        finishRecording();
        setPhase("idle");
        setError("The recording stopped unexpectedly. Please try again.");
      };

      recorder.start();
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setSeconds(0);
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
      setError(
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

  /* -- speech to text ----------------------------------------------------- */
  async function transcribe(blob: Blob) {
    const seq = ++transcribeSeq.current;
    setPhase("transcribing");
    setError(null);
    setResult(null);
    setMethod(null);
    setResultNeedsReview(false);
    stopAudio();

    try {
      const response = await transcribeAudio(blob, "en");
      if (seq !== transcribeSeq.current) return;
      if (!response.success) {
        throw new Error(response.error || "Could not transcribe that recording.");
      }
      const heard = (response.text || "").trim();
      if (!heard) {
        throw new Error("No speech was detected. Please speak a little louder and try again.");
      }
      setTranscript(heard);
      setPhase("idle");
      // The transcript goes through the exact same endpoint as typed input.
      // Use the model captured at recording start, not a stale closure value.
      void runTranslate(heard, recordingModelRef.current);
    } catch (e) {
      if (seq !== transcribeSeq.current) return;
      setPhase("idle");
      if (e instanceof AuthError) setAuthState("signedout");
      else setError(errorMessage(e, "Could not transcribe that recording."));
    }
  }

  /* -- translation -------------------------------------------------------- */
  async function runTranslate(value: string, requestedModel = model) {
    const text = value.trim();
    if (!text) {
      setResult(null);
      setMethod(null);
      setResultNeedsReview(false);
      return;
    }

    const selectedModel = requestedModel || "default";
    recordingModelRef.current = selectedModel;
    const seq = ++translateSeq.current;
    setTranslating(true);
    setError(null);
    setResult(null);
    setMethod(null);
    setResultNeedsReview(false);
    stopAudio();

    try {
      const response = await translate(text, "english", "dangme", selectedModel);
      if (seq !== translateSeq.current) return;
      if (!response.success) throw new Error(response.error || "Translation failed.");
      const translated = (response.translated_text || "").trim();
      if (!translated) throw new Error("The translator returned an empty result. Please try again.");
      setResult(translated);
      setMethod(response.method ?? null);
      setResultNeedsReview(response.needs_review === true);
      notify(translationReady("English", "Dangme"));
    } catch (e) {
      if (seq !== translateSeq.current) return;
      if (e instanceof AuthError) setAuthState("signedout");
      else setError(errorMessage(e, "Something went wrong while translating."));
    } finally {
      if (seq === translateSeq.current) setTranslating(false);
    }
  }

  function editTranscript(value: string) {
    setTranscript(value);
    translateSeq.current += 1;
    setTranslating(false);
    setResult(null);
    setMethod(null);
    setResultNeedsReview(false);
    setError(null);
    stopAudio();
  }

  function clearAll() {
    transcribeSeq.current += 1;
    translateSeq.current += 1;
    setTranscript("");
    setResult(null);
    setMethod(null);
    setError(null);
    setTranslating(false);
    stopAudio();
  }

  /* -- text to speech ----------------------------------------------------- */
  function chooseVoice(value: string) {
    setVoice(value);
    stopAudio();
  }

  function chooseSpeed(value: number) {
    setSpeed(value);
    stopAudio();
  }

  async function listen() {
    if (!result) return;
    const audio = audioRef.current;
    if (!audio) return;

    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }

    const key = `${result}|${voice}|${speed}`;
    if (audioKeyRef.current === key && audio.src) {
      if (audio.ended || audio.currentTime >= audio.duration) audio.currentTime = 0;
      try {
        await audio.play();
      } catch {
        /* The user can press Listen again. */
      }
      return;
    }

    const seq = ++audioSeq.current;
    setPreparingAudio(true);
    setError(null);

    try {
      const clip = await ttsClip(result, voice, speed);
      if (seq !== audioSeq.current) {
        URL.revokeObjectURL(clip.url);
        return;
      }
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = clip.url;
      audioKeyRef.current = key;
      audio.src = clip.url;
      audio.currentTime = 0;
      try {
        await audio.play();
      } catch {
        /* Autoplay can be blocked; the button stays available. */
      }
      notify(audioReady("Dangme", "Dangme audio ready!"));
    } catch (e) {
      if (seq !== audioSeq.current) return;
      if (e instanceof AuthError) setAuthState("signedout");
      else setError(errorMessage(e, "Dangme audio is not available for this text yet."));
    } finally {
      if (seq === audioSeq.current) setPreparingAudio(false);
    }
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify(copyReady(label));
    } catch {
      setError("Could not copy — select the text and copy it manually.");
    }
  }

  /* -- render ------------------------------------------------------------- */
  const recording = phase === "recording";
  const busy = phase === "requesting" || phase === "transcribing";
  const wordCount = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
  const status = recording
    ? "Listening…"
    : phase === "requesting"
      ? "Opening your microphone…"
      : phase === "transcribing"
        ? "Writing down what you said…"
        : translating
          ? "Translating into Dã́ngme…"
          : transcript
            ? "Ready — check the English text, then listen to the Dã́ngme."
            : "Tap the microphone and speak English.";

  return (
    <div className="min-h-dvh">
      <SiteNav active="translate" />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-14">
        <Reveal className="text-center">
          <div className="mb-4 flex justify-center">
            <IconTile size="lg">🎙️</IconTile>
          </div>
          <h1 className="text-3xl font-extrabold text-fg sm:text-4xl">Voice Translator</h1>
          <p className="mx-auto mt-2 max-w-2xl text-muted">
            Speak English. Read it in Dã́ngme. Hear it in the trained Dangme voice — only when
            you ask.
          </p>
          <p className="mx-auto mt-1 max-w-2xl text-xs font-semibold text-subtle">
            English speech only · Dã́ngme speech recognition is under development.
          </p>
          <div className="mt-5 flex justify-center">
            <div className="inline-flex rounded-full border border-line bg-surface p-1 shadow-[var(--shadow-soft)]">
              <Link
                href="/translate"
                className="rounded-full px-4 py-2 text-sm font-semibold text-muted transition-colors hover:text-fg"
              >
                ⌨️ Type
              </Link>
              <span
                aria-current="page"
                className="rounded-full bg-accent-soft px-4 py-2 text-sm font-semibold text-accent"
              >
                🎙️ Speak
              </span>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.04} className="mx-auto mt-4 max-w-3xl rounded-2xl border border-line bg-surface">
          <TranslationModelSelect
            value={model}
            onChange={setModel}
            from="english"
            to="dangme"
            disabled={translating || phase !== "idle"}
          />
        </Reveal>

        {authState === "checking" ? (
          <div className="mt-10 flex justify-center py-16">
            <Loader label="Checking your session…" size="lg" inline={false} />
          </div>
        ) : authState === "signedout" ? (
          <Reveal className="mt-8">
            <EmptyState
              icon="🔐"
              title="Sign in to use the voice translator"
              body="Record English, get the Dangme text, and hear it in the trained voice engine. Signing in also keeps your translations in your history."
              action={<LinkButton href="/login">Sign in</LinkButton>}
            />
          </Reveal>
        ) : (
          <div className="mt-8 space-y-5">
            {/* ---------------------------------------------------- recorder */}
            <Reveal>
              <Card className="overflow-hidden">
                <div className="relative flex flex-col items-center px-5 py-9 text-center sm:py-12">
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-br from-clay-400/20 to-gold-400/10 blur-2xl" />

                  <button
                    type="button"
                    onClick={recording ? stopRecording : () => void startRecording()}
                    disabled={busy || (!recording && !!micProblem)}
                    aria-label={recording ? "Stop recording" : "Start recording English speech"}
                    className={cn(
                      "relative grid h-24 w-24 place-items-center rounded-full text-white shadow-[var(--shadow-glow)] transition-all duration-300 sm:h-28 sm:w-28",
                      recording
                        ? "bg-danger-500 hover:brightness-110"
                        : "bg-gradient-to-br from-clay-500 to-clay-700 hover:-translate-y-0.5",
                      busy && "opacity-70",
                    )}
                  >
                    {recording && (
                      <span className="absolute inset-0 animate-ping rounded-full bg-danger-500/40" />
                    )}
                    <span className="relative">
                      {busy ? (
                        <Loader size="md" />
                      ) : recording ? (
                        <svg
                          className="h-8 w-8"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          aria-hidden
                        >
                          <rect x="6" y="6" width="12" height="12" rx="2" />
                        </svg>
                      ) : (
                        <svg
                          className="h-9 w-9"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden
                        >
                          <rect x="9" y="2" width="6" height="12" rx="3" />
                          <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
                        </svg>
                      )}
                    </span>
                  </button>

                  <p className="relative mt-5 flex items-center justify-center gap-2 text-base font-bold text-fg">
                    <span role="status" aria-live="polite">
                      {status}
                    </span>
                    {recording && (
                      <span className="tabular-nums text-danger-600" aria-hidden>
                        {seconds}s
                      </span>
                    )}
                  </p>
                  <p className="relative mt-1 max-w-md text-sm text-muted">
                    {recording
                      ? "Tap again to finish — it stops automatically at 20 seconds."
                      : phase === "transcribing"
                        ? "Whisper is turning your voice into text."
                        : "Your words are transcribed first, then translated by the same English → Dangme model used everywhere else."}
                  </p>

                  <div className="relative mt-6 flex h-10 items-end justify-center gap-1" aria-hidden>
                    {Array.from({ length: 28 }).map((_, index) => (
                      <span
                        key={index}
                        className={cn(
                          "w-1 rounded-full bg-gradient-to-t from-clay-600 to-gold-400",
                          recording ? "eq-bar" : "opacity-20",
                        )}
                        style={{
                          height: `${24 + ((index * 29) % 60)}%`,
                          animationDelay: `${(index % 8) * 0.08}s`,
                          animationDuration: `${0.62 + (index % 5) * 0.12}s`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </Card>
            </Reveal>

            {micProblem && (
              <div
                role="alert"
                className="rounded-3xl border border-gold-400/40 bg-gold-100/70 px-5 py-4 text-sm font-semibold text-fg dark:bg-gold-500/10"
              >
                {micProblem}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-3xl border border-danger-500/30 bg-danger-500/10 px-5 py-4 text-sm font-semibold text-danger-500"
              >
                {error}
              </div>
            )}

            {/* ------------------------------------------ transcript + result */}
            <div className="grid gap-5 lg:grid-cols-2">
              <Reveal>
                <Card className="flex min-h-[19rem] flex-col p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-[0.15em] text-subtle">
                        English
                      </span>
                      <Badge tone="accent">Speech to text</Badge>
                    </div>
                    {wordCount > 0 && (
                      <span className="text-[11px] font-medium text-subtle">
                        {wordCount} {wordCount === 1 ? "word" : "words"}
                      </span>
                    )}
                  </div>

                  <textarea
                    value={transcript}
                    onChange={(event) => editTranscript(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                        event.preventDefault();
                        void runTranslate(transcript);
                      }
                    }}
                    rows={7}
                    spellCheck
                    placeholder="Your words will appear here after you speak…"
                    aria-label="English transcript"
                    className="mt-3 min-h-36 w-full flex-1 resize-y rounded-2xl border border-line bg-elevated/40 px-4 py-3 text-lg leading-relaxed text-fg outline-none transition placeholder:text-subtle/60 focus:border-accent"
                  />

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearAll}
                      disabled={(!transcript && !result) || phase !== "idle"}
                    >
                      Clear
                    </Button>
                    <Button
                      onClick={() => void runTranslate(transcript)}
                      disabled={!transcript.trim() || translating || phase !== "idle"}
                    >
                      {translating ? (
                        <>
                          <Loader size="sm" /> Translating…
                        </>
                      ) : (
                        "Translate to Dã́ngme"
                      )}
                    </Button>
                  </div>
                </Card>
              </Reveal>

              <Reveal delay={0.05}>
                <Card className="flex min-h-[19rem] flex-col p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-[0.15em] text-subtle">
                        Dã́ngme
                      </span>
                      {method && <Badge tone="accent">{method}</Badge>}
                    </div>
                    {result && (
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void listen()}
                          disabled={preparingAudio}
                        >
                          {preparingAudio ? (
                            <>
                              <Loader size="sm" /> Voicing…
                            </>
                          ) : playing ? (
                            "Pause"
                          ) : (
                            <>
                              <svg
                                className="h-3.5 w-3.5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden
                              >
                                <path d="M11 5 6 9H3v6h3l5 4V5z" />
                                <path d="M16 9a4 4 0 0 1 0 6" />
                              </svg>
                              Listen
                            </>
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void copyText(result, "Dangme")}
                        >
                          Copy
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 items-center py-4" aria-live="polite">
                    {translating ? (
                      <div className="flex w-full justify-center py-8">
                        <Loader
                          label="Translating with the trained model…"
                          size="lg"
                          inline={false}
                        />
                      </div>
                    ) : result ? (
                      <p className="dialect w-full break-words text-2xl leading-relaxed text-accent [overflow-wrap:anywhere] sm:text-3xl">
                        {result}
                      </p>
                    ) : (
                      <div className="flex w-full flex-col items-center py-8 text-center">
                        <span className="text-3xl" aria-hidden>
                          🌍
                        </span>
                        <p className="mt-2 max-w-xs text-sm text-muted">
                          Your Dã́ngme translation will appear here after you speak.
                        </p>
                      </div>
                    )}
                  </div>

                  <TranslationReviewNotice show={!!result && resultNeedsReview} />

                  {result && (
                    <p className="text-[11px] leading-relaxed text-subtle">
                      Tap <span className="font-semibold text-fg">Listen</span> to hear it in the
                      voice engine. Audio never plays automatically.
                    </p>
                  )}
                </Card>
              </Reveal>
            </div>

            {/* ------------------------------------------------- voice controls */}
            <Reveal delay={0.1}>
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-subtle">
                      Dangme voice
                    </h2>
                    <p className="mt-1 text-xs text-muted">
                      The same voices and speed control as the Text to Speech studio.
                    </p>
                  </div>
                  <Badge>Optional</Badge>
                </div>

                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <label className="block min-w-0">
                    <span className="mb-1.5 block text-xs font-semibold text-muted">Voice</span>
                    <select
                      value={voice}
                      onChange={(event) => chooseVoice(event.target.value)}
                      className="w-full rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-fg outline-none transition focus:border-accent"
                    >
                      {VOICE_GROUPS.map((group) => (
                        <optgroup key={group.label} label={group.label}>
                          {group.voices.map((item) => (
                            <option key={item.key} value={item.key}>
                              {item.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>

                  <div className="min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted">Speed</span>
                      <span className="text-xs font-bold tabular-nums text-accent">
                        {fmtSpeed(speed)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2}
                      step={0.05}
                      value={speed}
                      onChange={(event) => chooseSpeed(Number(event.target.value))}
                      aria-label="Dangme speech speed"
                      className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-clay-600"
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-subtle">
                      <span>Slower</span>
                      <span>Normal</span>
                      <span>Faster</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {SPEED_PRESETS.map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => chooseSpeed(value)}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                            Math.abs(speed - value) < 0.001
                              ? "border-accent bg-accent-soft text-accent"
                              : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
                          )}
                        >
                          {fmtSpeed(value)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Card>
            </Reveal>

            {/* ----------------------------------------------------------- notes */}
            <Reveal delay={0.15}>
              <Card className="p-5 sm:p-6">
                <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-subtle">
                  How this stays accurate
                </h2>
                <ul className="mt-3 grid gap-2.5 text-sm text-muted sm:grid-cols-2">
                  <li className="flex gap-2">
                    <span aria-hidden>🧠</span>
                    <span>
                      Whisper only writes down your English; the trained English → Dangme
                      translator does the translation.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span aria-hidden>🛡️</span>
                    <span>
                      Names and untranslatable nouns are preserved by the same proper-noun guard
                      used everywhere else.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span aria-hidden>🔊</span>
                    <span>
                      Dangme audio comes from the existing corpus voice engine, including its
                      number engine.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span aria-hidden>🔒</span>
                    <span>
                      The recording is used only for transcription and is not saved by this app.
                    </span>
                  </li>
                </ul>
              </Card>
            </Reveal>
          </div>
        )}
      </main>

      <audio
        ref={audioRef}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        className="hidden"
      />
    </div>
  );
}
