"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import { AuthError, errorMessage, isOffline, pronounce, translate } from "@/lib/api";
import {
  audioReady,
  copyReady,
  notify,
  translationReady,
} from "@/lib/feedback";
import { Reveal } from "@/components/motion";
import { Badge, EmptyState, IconTile, LinkButton, Loader, cn } from "@/components/ui";
import DangmeInput from "@/components/DangmeInput";
import VoiceMicButton from "@/components/VoiceMicButton";
import TranslationFeedback from "@/components/TranslationFeedback";
import TranslationModelSelect, {
  TranslationReviewNotice,
  recommendedModelId,
  useTranslationModels,
} from "@/components/TranslationModelSelect";

const EXAMPLES = ["Good morning", "Thank you", "How are you?", "I love my family"];

export default function TranslatePage() {
  const [text, setText] = useState("Good morning");
  const [from, setFrom] = useState("english");
  const [to, setTo] = useState("dangme");
  const [result, setResult] = useState<string | null>(null);
  const [method, setMethod] = useState<string | null>(null);
  const [resultNeedsReview, setResultNeedsReview] = useState(false);
  const [model, setModel] = useState("default");
  const [loading, setLoading] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const { data: modelData } = useTranslationModels();
  const recommended = recommendedModelId(modelData?.models ?? [], from, to);

  useEffect(() => {
    setModel(recommended);
  }, [recommended]);

  function swap() {
    setFrom(to);
    setTo(from);
    if (result) {
      setText(result);
      setResult(null);
      setMethod(null);
      setResultNeedsReview(false);
    }
  }

  async function run(value?: string, fromLang?: string, toLang?: string) {
    const source = (value ?? text).trim();
    const sourceLang = fromLang ?? from;
    const targetLang = toLang ?? to;
    if (!source || loading) return;
    setLoading(true);
    setError(null);
    setNeedsAuth(false);
    setResult(null);
    setResultNeedsReview(false);
    try {
      const res = await translate(source, sourceLang, targetLang, model);
      if (res.success) {
        setResult(res.translated_text ?? "");
        setMethod(res.method ?? null);
        setResultNeedsReview(res.needs_review === true);
        notify(
          translationReady(
            sourceLang === "dangme" ? "Dangme" : "English",
            targetLang === "dangme" ? "Dangme" : "English",
          ),
        );
      } else {
        setError(res.error || "Translation failed");
      }
    } catch (e) {
      if (e instanceof AuthError) setNeedsAuth(true);
      else setError(errorMessage(e, "Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  function handleVoiceTranscript(heard: string) {
    setText(heard);
    setError(null);
    setNeedsAuth(false);
    void run(heard, "english", to);
  }

  async function speak() {
    const target = result || text;
    if (!target) return;
    try {
      const url = await pronounce(target);
      if (audioRef.current) {
        audioRef.current.src = url;
        await audioRef.current.play().catch(() => {
          /* autoplay may be blocked; the toast still points to the player */
        });
      }
      notify(audioReady(to === "dangme" ? "Dangme" : "English", "Translation ready!"));
    } catch (e) {
      setError(isOffline(e) ? errorMessage(e) : "Audio is not available for this text yet.");
    }
  }

  async function copyResult() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      notify(copyReady("Translation"));
    } catch {
      setError("Could not copy — select the text and copy it manually.");
    }
  }

  const selectCls =
    "w-full min-w-0 rounded-full border border-line bg-surface px-2 py-2 text-sm font-semibold text-fg outline-none transition focus:border-accent sm:px-4 sm:py-1.5";

  return (
    <div className="min-h-dvh">
      <SiteNav active="translate" />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
        <Reveal className="text-center">
          <div className="mb-4 flex justify-center">
            <IconTile size="lg">🌍</IconTile>
          </div>
          <h1 className="text-3xl font-extrabold text-fg sm:text-4xl">Translator</h1>
          <p className="mt-2 text-muted">
            English ⇄ Dã́ngme. Type in either language, or tap the mic to speak English.
          </p>
          <div className="mt-5 flex justify-center">
            <div className="inline-flex rounded-full border border-line bg-surface p-1 shadow-[var(--shadow-soft)]">
              <span
                aria-current="page"
                className="rounded-full bg-accent-soft px-4 py-2 text-sm font-semibold text-accent"
              >
                ⌨️ Type
              </span>
              <Link
                href="/translate/voice"
                className="rounded-full px-4 py-2 text-sm font-semibold text-muted transition-colors hover:text-fg"
              >
                🎙️ Speak
              </Link>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="mt-6">
          <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-card)]">
            {/* language bar */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 border-b border-line px-3 py-3 sm:gap-3 sm:px-5">
              <select
                aria-label="Translate from"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className={selectCls}
              >
                <option value="english">English</option>
                <option value="dangme">Dã́ngme</option>
              </select>
              <button
                type="button"
                onClick={swap}
                aria-label="Swap languages"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 16H3m0 0 3-3m-3 3 3 3M17 8h4m0 0-3-3m3 3-3 3" /></svg>
              </button>
              <select
                aria-label="Translate to"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className={selectCls}
              >
                <option value="dangme">Dã́ngme</option>
                <option value="english">English</option>
              </select>
            </div>

            <TranslationModelSelect
              value={model}
              onChange={setModel}
              from={from}
              to={to}
              disabled={loading}
            />

            {from === "dangme" && (
              <div
                role="status"
                className="flex items-start gap-2 border-b border-gold-400/40 bg-gold-100/70 px-4 py-3 text-xs leading-relaxed text-fg dark:bg-gold-500/10 sm:px-5"
              >
                <span aria-hidden className="text-base leading-none">
                  🚧
                </span>
                <p>
                  <span className="font-bold">Dã́ngme speech recognition is under development.</span>{" "}
                  Please type Dã́ngme for now. To use your microphone, switch the first language
                  back to English.
                </p>
              </div>
            )}

            <DangmeInput
              value={text}
              onChange={setText}
              placeholder="Type a word, phrase or sentence…"
              action={
                from === "english" ? (
                  <VoiceMicButton
                    disabled={loading}
                    onTranscript={handleVoiceTranscript}
                    onAuthRequired={() => {
                      setError(null);
                      setNeedsAuth(true);
                    }}
                    onError={(message) => {
                      if (message) {
                        setNeedsAuth(false);
                        setError(message);
                      } else {
                        setError(null);
                      }
                    }}
                  />
                ) : (
                  <span
                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border border-dashed border-line bg-elevated/60 px-3 py-1.5 text-xs font-semibold text-muted"
                    title="Dã́ngme speech recognition is under development"
                    aria-label="Dã́ngme speech recognition is under development"
                    aria-disabled="true"
                  >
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
                      <rect x="9" y="2" width="6" height="12" rx="3" />
                      <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
                    </svg>
                    Speak Dã́ngme
                    <span className="rounded-full bg-gold-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gold-600 dark:bg-gold-500/15 dark:text-gold-300">
                      Soon
                    </span>
                  </span>
                )
              }
            />

            {from === "english" && (
              <p className="px-4 pb-3 text-[11px] leading-relaxed text-subtle sm:px-5">
                Tap <span className="font-semibold text-fg">Speak English</span> and talk naturally
                — your words appear above and translate automatically.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setText(ex)}
                    className="rounded-full bg-elevated px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-accent-soft hover:text-accent"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void run()}
                disabled={loading || !text.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-6 py-3 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto sm:py-2.5"
              >
                {loading ? (
                  <Loader
                    size="sm"
                    label="Translating…"
                    className="!border-white/35 !border-t-white"
                  />
                ) : (
                  "Translate"
                )}
                {!loading && (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m0 0-6-6m6 6-6 6" /></svg>
                )}
              </button>
            </div>
          </div>
        </Reveal>

        {/* result / auth / error */}
        {needsAuth ? (
          <Reveal className="mt-5">
            <EmptyState
              icon="🔐"
              title="Sign in to translate"
              body="Sign in to translate and keep your history."
              action={<LinkButton href="/login">Sign in</LinkButton>}
            />
          </Reveal>
        ) : error ? (
          <Reveal className="mt-5">
            <div className="rounded-3xl border border-danger-500/30 bg-danger-500/10 px-6 py-5 text-danger-500">
              {error}
            </div>
          </Reveal>
        ) : result ? (
          <Reveal className="mt-5">
            <div className="rounded-3xl border border-line bg-gradient-to-br from-accent-soft/60 to-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-subtle">
                  {to === "dangme" ? "Dangme" : "English"}
                  {method ? <Badge tone="accent">{method}</Badge> : null}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={speak}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg>
                    Listen
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyResult()}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
                  >
                    Copy
                  </button>
                </div>
              </div>
              <p className={cn("mt-3 break-words text-2xl text-accent [overflow-wrap:anywhere] sm:text-3xl", to === "dangme" ? "dialect" : "font-display")}>
                {result}
              </p>
              <TranslationReviewNotice show={!!result && resultNeedsReview} />
              <TranslationFeedback
                sourceText={text}
                result={result}
                from={from}
                to={to}
                model={model}
              />
            </div>
          </Reveal>
        ) : null}

        <audio ref={audioRef} className="hidden" />
      </main>
    </div>
  );
}
