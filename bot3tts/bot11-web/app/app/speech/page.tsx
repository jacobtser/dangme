"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { SignInPrompt, Spinner } from "@/components/GameShell";
import {
  AuthError,
  currentUser,
  errorMessage,
  isOffline,
  ttsClip,
  englishTtsClip,
  englishTtsVoices,
  DEFAULT_ENGLISH_VOICE,
  type AudioClip,
} from "@/lib/api";
import { notify, speechReady } from "@/lib/feedback";
import { startTask, useTask } from "@/lib/backgroundTasks";

const SPEECH_TASK = "speech";
type SpeechInput = { text: string; voice: string; speed: number; lang: "dangme" | "english" };
import { Reveal } from "@/components/motion";
import { Badge, Button, Card, ErrorCard, IconTile, Loader, cn } from "@/components/ui";
import WordSuggestions from "../../components/word-suggestions";

/* ================================================================== data === */

type VoiceGroup = "everyday" | "young" | "elder" | "fun";

type Voice = {
  key: string;
  /** The Dangme name, shown under the English one (matches the legacy app). */
  dangme?: string;
  label: string;
  emoji: string;
  group: VoiceGroup;
};

/**
 * The 13 voices the backend synthesises (`VALID_VOICES` in ../routes.py).
 * Keys must match exactly — an unknown key silently falls back to
 * `adult-female` on the server.
 */
const VOICES: Voice[] = [
  { key: "adult-female", label: "Adult female", dangme: "Yo Nɔkɔtã́mã", emoji: "👩", group: "everyday" },
  { key: "adult-male", label: "Adult male", dangme: "Nukumo", emoji: "👨", group: "everyday" },
  { key: "original", label: "Original recording", emoji: "🎙️", group: "everyday" },
  { key: "adolescent-female", label: "Teen girl", dangme: "Zã́ngmayó", emoji: "👧", group: "young" },
  { key: "adolescent-male", label: "Teen boy", dangme: "Niheyó", emoji: "👦", group: "young" },
  { key: "baby-female", label: "Baby girl", dangme: "Bímwɔyó (yo)", emoji: "🍼", group: "young" },
  { key: "baby-male", label: "Baby boy", dangme: "Bímwɔyó (nyumu)", emoji: "👶", group: "young" },
  { key: "elderly-female", label: "Elder woman", dangme: "Yomoyó", emoji: "👵", group: "elder" },
  { key: "elderly-male", label: "Elder man", dangme: "Nomoyó", emoji: "👴", group: "elder" },
  { key: "monkey", label: "Monkey", emoji: "🐒", group: "fun" },
  { key: "parrot", label: "Parrot", emoji: "🦜", group: "fun" },
  { key: "sparrow", label: "Song sparrow", emoji: "🐦", group: "fun" },
  { key: "dolphin", label: "Dolphin", emoji: "🐬", group: "fun" },
];

const VOICE_BY_KEY: Record<string, Voice> = Object.fromEntries(
  VOICES.map((v) => [v.key, v]),
);

const VOICE_GROUPS: { id: VoiceGroup; title: string }[] = [
  { id: "everyday", title: "Everyday" },
  { id: "young", title: "Young" },
  { id: "elder", title: "Elder" },
  { id: "fun", title: "Animal" },
];

const SAMPLES: { label: string; text: string }[] = [
  { label: "Welcome", text: "Mo hēe" },
  { label: "Water", text: "nyũ̄" },
  { label: "Family", text: "weku" },
  { label: "Money", text: "sika" },
  { label: "Ten", text: "nyɔ̃ngmã́" },
  { label: "One thousand", text: "akpé" },
];

/** Dangme special characters (the legacy app's "vowel sheet"). */
const SPECIAL_CHARS = [
  "á", "ā", "ã", "ã̄", "ã́", "é", "ē", "ɛ́", "ɛ̄", "ɛ̃", "ɛ̃̄", "ɛ̃́",
  "í", "ī", "ĩ", "ĩ̄", "ĩ́", "ó", "ō", "ɔ́", "ɔ̄", "ɔ̃", "ɔ̃̄", "ɔ̃́",
  "ú", "ū", "ũ", "ũ̄", "ṹ", "Ɔ", "Ɛ", "₵",
];

const SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

type Lang = "dangme" | "english";

type HistoryEntry = { id: string; text: string; voice: string; speed: number; lang: Lang };

// Cleared on sign-out by forgetPersonalWork() in lib/api.ts.
const HISTORY_KEY = "dangme-speech-history";
const MAX_HISTORY = 8;

/* =============================================================== helpers === */

function fmtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function fmtSpeed(speed: number): string {
  return `${speed.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}×`;
}


/* ================================================================= page === */

export default function SpeechPage() {
  const [phase, setPhase] = useState<"loading" | "ready" | "signedout">("loading");

  const [text, setText] = useState("Mo hēe");
  const [lang, setLang] = useState<Lang>("dangme");
  const [upper, setUpper] = useState(false);
  const [showChars, setShowChars] = useState(true);
  const [hasDangmeKeyboard, setHasDangmeKeyboard] = useState(false);
  const [voice, setVoice] = useState("adult-female");
  const [speed, setSpeed] = useState(1);
  const [englishVoices, setEnglishVoices] = useState([
    { key: "en-NG-EzinneNeural", label: "Ezinne · Nigerian English (female)" },
    { key: "en-NG-EbeneNeural", label: "Ebene · Nigerian English (male)" },
    { key: "en-ZA-LeahNeural", label: "Leah · South African English (female)" },
    { key: "en-ZA-TumiNeural", label: "Tumi · South African English (male)" },
    { key: "en-KE-AsiliaNeural", label: "Asilia · Kenyan English (female)" },
    { key: "en-GB-SoniaNeural", label: "Sonia · British English (female)" },
    { key: "en-GB-RyanNeural", label: "Ryan · British English (male)" },
    { key: "en-GB-LibbyNeural", label: "Libby · British English (female)" },
    { key: "en-US-AriaNeural", label: "Aria · American English (female)" },
    { key: "en-US-GuyNeural", label: "Guy · American English (male)" },
    { key: "en-US-JennyNeural", label: "Jenny · American English (female)" },
    { key: "en-AU-NatashaNeural", label: "Natasha · Australian English (female)" },
    { key: "en-AU-WilliamNeural", label: "William · Australian English (male)" },
    { key: "en-IN-NeerjaNeural", label: "Neerja · Indian English (female)" },
  ]);

  const [status, setStatus] = useState<"idle" | "loading">("idle");
  const [error, setError] = useState<unknown>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  type Current = { clip: AudioClip; text: string; voice: string; speed: number; lang: Lang };
  const [current, setCurrent] = useState<Current | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const urlRef = useRef<string | null>(null);

  /* -- session + saved history ------------------------------------------- */
  useEffect(() => {
    currentUser()
      .then(() => setPhase("ready"))
      .catch((e) => setPhase(e instanceof AuthError ? "signedout" : "ready"));

    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const entries = (parsed as HistoryEntry[])
            .filter((h) => h && typeof h.text === "string" && typeof h.voice === "string")
            .map((h) => ({ ...h, lang: h.lang === "english" ? "english" : "dangme" }) as HistoryEntry);
          setHistory(entries.slice(0, MAX_HISTORY));
        }
      }
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  useEffect(() => {
    try {
      setHasDangmeKeyboard(localStorage.getItem("kwenoki_has_dangme_keyboard") === "1");
      const saved = localStorage.getItem("kwenoki_show_dangme_chars");
      if (saved === "0") setShowChars(false);
      if (saved === "1") setShowChars(true);
    } catch {
      /* ignore storage */
    }
  }, []);

  const keepVoiceRef = useRef(false);
  useEffect(() => {
    if (keepVoiceRef.current) {
      // The voice was just restored together with the language.
      keepVoiceRef.current = false;
      return;
    }
    if (lang === "english") {
      setVoice(DEFAULT_ENGLISH_VOICE);
    } else if (voice && voice.startsWith("en-")) {
      setVoice("adult-female");
    }
  // Only run when lang changes to avoid resetting user selection
  }, [lang]);

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  /* -- coming back while (or after) a clip was being made ----------------- */
  const speechTask = useTask<SpeechInput, AudioClip>(SPEECH_TASK);
  const restoredRef = useRef(false);
  const textRestoredRef = useRef(false);
  useEffect(() => {
    if (!speechTask || restoredRef.current) return;
    if (speechTask.status === "running") {
      if (!textRestoredRef.current) setText(speechTask.input.text);
      textRestoredRef.current = true;
      setStatus("loading");
      return;
    }
    restoredRef.current = true;
    setStatus("idle");
    if (speechTask.status === "error") {
      // It failed while the learner was elsewhere: show why.
      if (speechTask.error === "AUTH") setPhase("signedout");
      else setError(new Error(speechTask.error || "Speech could not be generated."));
      return;
    }
    if (speechTask.status === "done" && speechTask.result && !current) {
      const { input, result } = speechTask;
      const url = URL.createObjectURL(result.blob);
      urlRef.current = url;
      // Text typed while the clip was still being made is kept.
      if (!textRestoredRef.current) setText(input.text);
      // Put the controls back as they were, so Generate repeats the same voice.
      keepVoiceRef.current = input.lang !== lang; // only when the language effect will run
      setLang(input.lang);
      setVoice(input.voice);
      setSpeed(input.speed);
      setCurrent({ clip: { ...result, url }, text: input.text, voice: input.voice, speed: input.speed, lang: input.lang });
      if (audioRef.current) audioRef.current.src = url;
    }
  }, [speechTask, current]);

  /* -- synthesis ---------------------------------------------------------- */
  const speak = useCallback(
    async (
      overrideText?: string,
      overrideVoice?: string,
      overrideSpeed?: number,
      overrideLang?: Lang,
      announce = true,
    ) => {
      const value = (overrideText ?? text).trim();
      const chosenVoice = overrideVoice ?? voice;
      const chosenSpeed = overrideSpeed ?? speed;
      const chosenLang = overrideLang ?? lang;
      if (!value || status === "loading") return;

      setStatus("loading");
      setError(null);
      try {
        // Generated in a background task: leaving the page does not lose it.
        const finished = await startTask<SpeechInput, AudioClip>(
          SPEECH_TASK,
          { text: value, voice: chosenVoice, speed: chosenSpeed, lang: chosenLang },
          () => {
            if (chosenLang === "english") {
              const enVoice = chosenVoice && chosenVoice.startsWith("en-") ? chosenVoice : DEFAULT_ENGLISH_VOICE;
              return englishTtsClip(value, enVoice, chosenSpeed);
            }
            return ttsClip(value, chosenVoice, chosenSpeed);
          },
          (e) => (e instanceof AuthError ? "AUTH" : errorMessage(e, "Speech could not be generated.")),
          false,
        );
        if (finished.status !== "done" || !finished.result) {
          if (finished.error === "AUTH") throw new AuthError("Sign in first");
          throw new Error(finished.error || "Speech could not be generated.");
        }
        const clip = finished.result;

        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = clip.url;
        setCurrent({ clip, text: value, voice: chosenVoice, speed: chosenSpeed, lang: chosenLang });

        setHistory((prev) => {
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const entry: HistoryEntry = {
            id,
            text: value,
            voice: chosenVoice,
            speed: chosenSpeed,
            lang: chosenLang,
          };
          const next = [
            entry,
            ...prev.filter(
              (h) => !(h.text === value && h.voice === chosenVoice && h.speed === chosenSpeed),
            ),
          ].slice(0, MAX_HISTORY);
          try {
            localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
          } catch {
            /* storage full / disabled — history is a nicety, not required */
          }
          return next;
        });

        const audio = audioRef.current;
        if (audio) {
          audio.src = clip.url;
          audio.currentTime = 0;
          await audio.play().catch(() => {
            /* autoplay blocked — the user can press play on the player */
          });
        }

        if (announce) {
          notify(speechReady(VOICE_BY_KEY[chosenVoice]?.label ?? chosenVoice));
        }
      } catch (e) {
        if (e instanceof AuthError) setPhase("signedout");
        else setError(e);
      } finally {
        setStatus("idle");
      }
    },
    [text, voice, speed, lang, status],
  );

  /* -- playback ----------------------------------------------------------- */
  function togglePlay() {
    const audio = audioRef.current;
    if (!audio || !current) return;
    if (audio.paused) void audio.play().catch(() => {});
    else audio.pause();
  }

  function stop() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setPlaying(false);
    setPosition(0);
  }

  function seek(value: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = value;
    setPosition(value);
  }

  function insertChar(ch: string) {
    const el = textareaRef.current;
    if (!el) {
      setText((t) => t + ch);
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    setText(el.value.slice(0, start) + ch + el.value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + ch.length;
      el.setSelectionRange(pos, pos);
    });
  }

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const busy = status === "loading";

  return (
    <div className="min-h-dvh">
      <SiteNav active="speech" />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Reveal>
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-3xl font-extrabold text-fg sm:text-4xl">Speech</h1>
            </div>
          </div>
        </Reveal>

        {phase === "loading" && (
          <div className="mt-8">
            <Spinner label="Warming up the voice lab…" />
          </div>
        )}

        {phase === "signedout" && (
          <div className="mt-8">
            <SignInPrompt message="Sign in to generate Dangme speech — your voice settings and recent phrases are saved." />
          </div>
        )}

        {phase === "ready" && (
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {/* ------------------------------------------------ left: studio */}
            <div className="min-w-0 space-y-6 lg:col-span-2">
              {/* Composer */}
              <Reveal>
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
                    <div className="inline-flex rounded-full border border-line bg-elevated p-0.5">
                      {(["dangme", "english"] as const).map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setLang(l)}
                          className={cn(
                            "rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                            lang === l ? "bg-surface text-accent" : "text-muted hover:text-fg",
                          )}
                        >
                          {l === "dangme" ? "Dã́ngme" : "English"}
                        </button>
                      ))}
                    </div>
                    <span className="text-xs font-medium text-subtle">
                      {wordCount} {wordCount === 1 ? "word" : "words"} · {text.length} chars
                    </span>
                    <button type="button" onClick={() => speak(text, voice, speed, lang)} aria-label="Speak typed text" className="ml-2 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent hover:bg-accent/20">🔊 Speak</button>
                    <WordSuggestions
                      value={text}
                      languagePair="dangme-english"
                      onSelect={(s) => setText(s.from)}
                      className="ml-2 inline-block"
                    />
                  </div>

                  <textarea
                    ref={textareaRef}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) speak();
                    }}
                    rows={6}
                    spellCheck={false}
                    placeholder={
                      lang === "dangme"
                        ? "Moo ngmã Dã́ngme nɔ́ kɔ nɛ́ mã́ tsɛ…"
                        : "Type English text to generate speech."
                    }
                    className={cn(
                      "w-full resize-y border-0 bg-surface px-5 py-5 text-2xl text-fg outline-none placeholder:text-subtle/60",
                      lang === "dangme" ? "dialect" : "font-display",
                    )}
                  />

                  {lang === "dangme" && (
                    <div className="border-t border-line px-5 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const next = !showChars;
                            setShowChars(next);
                            try { localStorage.setItem("kwenoki_show_dangme_chars", next ? "1" : "0"); } catch {}
                          }}
                          className="text-[11px] font-bold text-subtle hover:text-fg"
                          aria-expanded={showChars}
                        >
                          {showChars ? "▾" : "▸"} Special vowels &amp; Dangme characters
                        </button>
                        {!hasDangmeKeyboard ? (
                          <button
                            type="button"
                            onClick={() => {
                              setHasDangmeKeyboard(true);
                              setShowChars(false);
                              try {
                                localStorage.setItem("kwenoki_has_dangme_keyboard", "1");
                                localStorage.setItem("kwenoki_show_dangme_chars", "0");
                              } catch {}
                            }}
                            className="text-[11px] font-semibold text-muted hover:text-accent"
                          >
                            I already have a Dangme keyboard
                          </button>
                        ) : (
                          <span className="text-[11px] text-muted">
                            Using your Dangme keyboard.{" "}
                            <Link href="/app/settings" className="font-semibold text-accent hover:underline">Change in Settings</Link>
                          </span>
                        )}
                      </div>

                      {showChars && !hasDangmeKeyboard && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {SPECIAL_CHARS.map((ch) => {
                            const shown = upper ? ch.toUpperCase() : ch;
                            return (
                              <button
                                key={ch}
                                type="button"
                                onClick={() => insertChar(shown)}
                                className="dialect h-9 min-w-9 rounded-lg border border-line bg-elevated px-2 text-base font-semibold text-fg transition-all hover:border-accent hover:text-accent"
                              >
                                {shown}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setUpper(!upper)}
                            aria-pressed={upper}
                            title={upper ? "Insert lowercase" : "Insert uppercase"}
                            className={cn(
                              "h-9 rounded-lg border px-2 text-xs font-bold transition-all",
                              upper ? "border-accent bg-accent-soft text-accent" : "border-line bg-elevated text-muted hover:border-accent hover:text-accent",
                            )}
                          >
                            {upper ? "aA" : "Aa"}
                          </button>
                        </div>
                      )}
                      {hasDangmeKeyboard && showChars && (
                        <p className="mt-2 text-xs text-muted">Special characters are hidden because you said you have a Dangme keyboard. You can revise this in <Link href="/app/settings" className="font-semibold text-accent hover:underline">Settings</Link>.</p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
                    <div className="flex flex-wrap gap-2">
                      {SAMPLES.map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          onClick={() => {
                            setText(s.text);
                            setLang("dangme");
                          }}
                          className="rounded-full bg-elevated px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-accent-soft hover:text-accent"
                          title={s.text}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex w-full items-center gap-2 sm:w-auto">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setText("");
                          setError(null);
                        }}
                        disabled={!text}
                      >
                        Clear
                      </Button>
                      <Button
                        className="flex-1 sm:flex-none"
                        onClick={() => speak()}
                        disabled={busy || !text.trim()}
                      >
                        {busy ? (
                          <Loader
                            size="sm"
                            label="Synthesising…"
                            className="!border-white/35 !border-t-white"
                          />
                        ) : (
                          <>
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 5 6 9H3v6h3l5 4V5z" />
                              <path d="M16 9a4 4 0 0 1 0 6" />
                              <path d="M19.5 6.5a8 8 0 0 1 0 11" />
                            </svg>
                            <span className="sm:hidden">Generate</span>
                            <span className="hidden sm:inline">Generate speech</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </Card>
              </Reveal>

              {/* Error */}
              {error != null &&
                (isOffline(error) ? (
                  <ErrorCard error={error} onRetry={() => speak()} title="Could not generate speech" />
                ) : (
                  <div className="rounded-3xl border border-danger-500/30 bg-danger-500/10 px-6 py-4 text-sm text-danger-500">
                    {errorMessage(error, "Could not generate speech.")}
                  </div>
                ))}

              {/* Player */}
              <Reveal>
                <Card className="p-5">
                  {current ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-subtle">
                          Now playing
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="success">
                            <span className="h-1.5 w-1.5 rounded-full bg-kente-500" /> Ready
                          </Badge>
                          <Badge tone="accent">
                            {VOICE_BY_KEY[current.voice]?.label ?? current.voice}
                          </Badge>
                          <Badge>{fmtSpeed(current.speed)}</Badge>
                        </div>
                      </div>

                      {/* equaliser */}
                      <div className="mt-4 flex h-12 items-end gap-1 overflow-hidden" aria-hidden>
                        {Array.from({ length: 32 }).map((_, i) => (
                          <span
                            key={i}
                            className={cn(
                              "w-full flex-1 rounded-full bg-accent",
                              playing ? "eq-bar" : "opacity-30",
                            )}
                            style={{
                              height: `${22 + ((i * 37) % 62)}%`,
                              animationDelay: `${(i % 9) * 0.08}s`,
                              animationDuration: `${0.62 + (i % 5) * 0.13}s`,
                            }}
                          />
                        ))}
                      </div>

                      <p
                        className={cn(
                          "mt-4 line-clamp-3 text-lg text-fg sm:text-xl",
                          current.lang === "dangme" && "dialect",
                        )}
                      >
                        {current.text}
                      </p>

                      {/* transport — actions on top, scrubber full-width below so
                          it stays usable on a 320px phone. */}
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={togglePlay}
                            aria-label={playing ? "Pause" : "Play"}
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-transform"
                          >
                            {playing ? (
                              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
                            ) : (
                              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z" /></svg>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={stop}
                            aria-label="Stop"
                            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-fg"
                          >
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
                          </button>

                        </div>

                        <div className="flex items-center gap-2">
                          <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted">
                            {fmtTime(position)}
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={duration || 0}
                            step={0.01}
                            value={Math.min(position, duration || 0)}
                            onChange={(e) => seek(Number(e.target.value))}
                            aria-label="Seek"
                            className="h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-clay-600"
                          />
                          <span className="w-10 shrink-0 text-xs tabular-nums text-muted">{fmtTime(duration)}</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center py-10 text-center">
                      <p className="text-sm text-muted">
                        Nothing yet — type something and press{" "}
                        <span className="font-semibold text-fg">Generate speech</span>.
                      </p>
                      <p className="mt-1 text-xs text-subtle">Tip: ⌘/Ctrl + Enter generates too.</p>
                    </div>
                  )}
                </Card>
              </Reveal>

              {/* History */}
              {history.length > 0 && (
                <Reveal>
                  <Card className="p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-subtle">
                        Recent phrases
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setHistory([]);
                          try {
                            localStorage.removeItem(HISTORY_KEY);
                          } catch {
                            /* ignore */
                          }
                        }}
                        className="text-xs font-semibold text-muted transition-colors hover:text-accent"
                      >
                        Clear
                      </button>
                    </div>
                    <ul className="space-y-1.5">
                      {history.map((h) => {
                        const v = VOICE_BY_KEY[h.voice];
                        const active =
                          current?.text === h.text && current?.voice === h.voice && current?.speed === h.speed;
                        return (
                          <li key={h.id}>
                            <button
                              type="button"
                              onClick={() => speak(h.text, h.voice, h.speed, h.lang, false)}
                              className={cn(
                                "flex w-full items-center gap-3 rounded-2xl border px-3 py-2 text-left transition-colors",
                                active
                                  ? "border-accent/50 bg-accent-soft/40"
                                  : "border-transparent hover:border-line hover:bg-elevated",
                              )}
                            >
                              <span className={cn("min-w-0 flex-1 truncate text-fg", h.lang === "dangme" && "dialect")}>
                                {h.text}
                              </span>
                              <span className="hidden shrink-0 text-xs text-subtle sm:block">
                                {v?.label ?? h.voice}
                              </span>
                              <span className="shrink-0 text-xs tabular-nums text-subtle">{fmtSpeed(h.speed)}</span>
                              <svg className="h-4 w-4 shrink-0 text-muted" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z" /></svg>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </Card>
                </Reveal>
              )}
            </div>

            {/* ----------------------------------------------- right: controls */}
            <div className="min-w-0 space-y-6 lg:sticky lg:top-20 lg:self-start">
              {/* Voice */}
              <Reveal>
                <Card className="p-5">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-subtle"> Voice
                  </h2>
                  <div className="mt-3 space-y-4">
                    {lang === "dangme" ? (
                      <>{
                        VOICE_GROUPS.map((group) => (
                          <div key={group.id}>
                            <p className="mb-1.5 text-[11px] font-bold text-accent">
                              {group.title}
                            </p>
                            <div className="grid grid-cols-1 gap-1.5">
                              {VOICES.filter((v) => v.group === group.id).map((v) => {
                                const selected = voice === v.key;
                                return (
                                  <div key={v.key} className="relative">
                                    <button
                                      type="button"
                                      onClick={() => setVoice(v.key)}
                                      aria-pressed={selected}
                                      className={cn(
                                        "flex w-full items-center gap-3 rounded-2xl border px-3 py-2 pr-11 text-left transition-all",
                                        selected
                                          ? "border-accent bg-accent-soft/50"
                                          : "border-line bg-surface hover:border-line-strong",
                                      )}
                                    >
                                      <span className="min-w-0">
                                        <span className={cn("block truncate text-sm font-semibold", selected ? "text-accent" : "text-fg")}>
                                          {v.label}
                                        </span>
                                        {v.dangme && (
                                          <span className="dialect block truncate text-xs text-muted">{v.dangme}</span>
                                        )}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => speak(undefined, v.key, undefined, undefined, false)}
                                      disabled={busy}
                                      aria-label={`Preview ${v.label}`}
                                      title="Preview this voice"
                                      className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-elevated hover:text-accent disabled:opacity-40"
                                    >
                                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M11 5 6 9H3v6h3l5 4V5z" />
                                        <path d="M16 9a4 4 0 0 1 0 6" />
                                      </svg>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      }</>
                    ) : (
                      <>{
                        englishVoices.map((v) => {
                          const selected = voice === v.key;
                          return (
                            <div key={v.key} className="relative">
                              <button
                                type="button"
                                onClick={() => setVoice(v.key)}
                                aria-pressed={selected}
                                className={cn(
                                  "flex w-full items-center gap-3 rounded-2xl border px-3 py-2 pr-11 text-left transition-all",
                                  selected
                                    ? "border-accent bg-accent-soft/50"
                                    : "border-line bg-surface hover:border-line-strong",
                                )}
                              >
                                <span className="min-w-0">
                                  <span className={cn("block truncate text-sm font-semibold", selected ? "text-accent" : "text-fg")}>
                                    {v.label}
                                  </span>
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => speak(undefined, v.key, undefined, undefined, false)}
                                disabled={busy}
                                aria-label={`Preview ${v.label}`}
                                title="Preview this voice"
                                className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-elevated hover:text-accent disabled:opacity-40"
                              >
                                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M11 5 6 9H3v6h3l5 4V5z" />
                                  <path d="M16 9a4 4 0 0 1 0 6" />
                                </svg>
                              </button>
                            </div>
                          );
                        })
                      }</>
                    )}
                  </div>
                </Card>
              </Reveal>

              {/* Speed */}
              <Reveal>
                <Card className="p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-subtle">
                      Speed
                    </h2>
                    <span className="text-sm font-bold tabular-nums text-accent">{fmtSpeed(speed)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    aria-label="Speech speed"
                    className="mt-4 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-clay-600"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-subtle">
                    <span>Slower</span>
                    <span>Normal</span>
                    <span>Faster</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {SPEED_PRESETS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSpeed(s)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                          Math.abs(speed - s) < 0.001
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
                        )}
                      >
                        {fmtSpeed(s)}
                      </button>
                    ))}
                  </div>
                </Card>
              </Reveal>

              {/* Tips */}
              <Reveal>
                <Card className="p-5">
                  <h2 className="text-sm font-bold text-subtle">Tips</h2>
                  <ul className="mt-3 space-y-2 text-sm text-muted">
                    <li className="flex gap-2">
                      <span>Digits are read in Dangme — try <span className="font-semibold text-fg">2026</span>.</span>
                    </li>
                    <li className="flex gap-2">
                      <span>Tone marks matter. Use the <span className="font-semibold text-fg">Dangme characters</span> row to type them.</span>
                    </li>
                    <li className="flex gap-2">
                      <span>Repeat phrases are cached, so replays are instant.</span>
                    </li>
                    <li className="flex gap-2">
                      <span>English mode uses African voices first (Nigerian, South African, Kenyan), then British voices.</span>
                    </li>
                  </ul>
                </Card>
              </Reveal>
            </div>
          </div>
        )}
      </main>

      {/* Single hidden audio element drives the whole studio. */}
      <audio
        ref={audioRef}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPosition(0);
        }}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        className="hidden"
      />
    </div>
  );
}
