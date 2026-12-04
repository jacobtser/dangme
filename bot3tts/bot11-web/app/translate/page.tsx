"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import { AuthError, errorMessage, isOffline, pronounce, translate, type TranslateResult } from "@/lib/api";
import { clearTask, getTask, startTask, useTask } from "@/lib/backgroundTasks";
import TranslationAlternatives from "@/components/TranslationAlternatives";
import WaitingWords from "@/components/WaitingWords";
import {
  audioReady,
  copyReady,
  notify,
  translationReady,
} from "@/lib/feedback";
import { Reveal } from "@/components/motion";
import { EmptyState, LinkButton, Loader, cn } from "@/components/ui";
import DangmeInput from "@/components/DangmeInput";
import VoiceMicButton from "@/components/VoiceMicButton";
import TranslationFeedback from "@/components/TranslationFeedback";
import TranslationModelSelect, {
  TranslationReviewNotice,
  recommendedModelId,
  useTranslationModels,
} from "@/components/TranslationModelSelect";

const EXAMPLES = ["Good morning", "Thank you", "How are you?", "I love my family"];
const TASK_KEY = "translate";

type TranslateInput = { text: string; from: string; to: string; model: string };

export default function TranslatePage() {
  const [text, setText] = useState("Good morning");
  const [from, setFrom] = useState("english");
  const [to, setTo] = useState("dangme");
  const [model, setModel] = useState("default");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const { data: modelData } = useTranslationModels();
  const recommended = recommendedModelId(modelData?.models ?? [], from, to);
  // The translation runs outside this page, so leaving and coming back keeps it.
  const task = useTask<TranslateInput, TranslateResult>(TASK_KEY);
  const restored = useRef(false);

  useEffect(() => {
    // A restored translation keeps the model it was made with; otherwise use
    // the recommended model for this direction.
    const saved = getTask<TranslateInput, TranslateResult>(TASK_KEY);
    if (saved?.input.model && saved.input.from === from && saved.input.to === to) {
      setModel(saved.input.model);
    } else {
      setModel(recommended);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommended]);

  // Coming back to the page: show what was being translated and its result.
  useEffect(() => {
    if (restored.current || !task) return;
    restored.current = true;
    setText(task.input.text);
    setFrom(task.input.from);
    setTo(task.input.to);
    if (task.input.model) setModel(task.input.model);
  }, [task]);

  const loading = task?.status === "running";
  const answer = task?.status === "done" && task.result?.success ? task.result : null;
  const result = answer ? answer.translated_text ?? "" : null;
  const resultNeedsReview = answer?.needs_review === true;
  const [savedPhrases, setSavedPhrases] = useState<{ id: string; from: string; to: string; source: string; translated: string }[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("dangme-phrasebook");
      if (raw) setSavedPhrases(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  function savePhrase() {
    if (!text.trim() || !result) return;
    const entry = { id: `${Date.now()}`, from, to, source: text.trim(), translated: result };
    const next = [entry, ...savedPhrases.filter((p) => !(p.source === entry.source && p.translated === entry.translated))].slice(0, 100);
    setSavedPhrases(next);
    try { localStorage.setItem("dangme-phrasebook", JSON.stringify(next)); } catch { /* ignore */ }
    setSavedMsg("Saved");
    window.setTimeout(() => setSavedMsg(null), 1200);
  }

  function removePhrase(id: string) {
    const next = savedPhrases.filter((p) => p.id !== id);
    setSavedPhrases(next);
    try { localStorage.setItem("dangme-phrasebook", JSON.stringify(next)); } catch { /* ignore */ }
  }
  // Sign-in needed: from this visit, or from a request that finished while
  // the learner was on another page.
  const authNeeded = needsAuth || (task?.status === "error" && task.error === "AUTH");
  const taskError =
    task?.status === "error"
      ? task.error === "AUTH"
        ? null
        : task.error
      : task?.status === "done" && task.result && !task.result.success
        ? task.result.error || "Translation failed"
        : null;

  function swap() {
    const nextFrom = to;
    const nextTo = from;
    setFrom(nextFrom);
    setTo(nextTo);
    if (result) {
      setText(result);
      clearTask(TASK_KEY);
    }
  }

  async function run(value?: string, fromLang?: string, toLang?: string) {
    const source = (value ?? text).trim();
    const sourceLang = fromLang ?? from;
    const targetLang = toLang ?? to;
    if (!source || loading) return;
    setError(null);
    setNeedsAuth(false);
    const input = { text: source, from: sourceLang, to: targetLang, model };
    const finished = await startTask<TranslateInput, TranslateResult>(
      TASK_KEY,
      input,
      () => translate(source, sourceLang, targetLang, model),
      (e) => (e instanceof AuthError ? "AUTH" : errorMessage(e, "Something went wrong")),
    );
    if (finished.status === "error" && finished.error === "AUTH") {
      setNeedsAuth(true);
    } else if (finished.status === "done" && finished.result?.success) {
      notify(
        translationReady(
          sourceLang === "dangme" ? "Dangme" : "English",
          targetLang === "dangme" ? "Dangme" : "English",
        ),
      );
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


  return (
    <div className="min-h-dvh">
      <SiteNav active="translate" />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-bold text-fg">Translate</h1>
        <nav aria-label="Translate by" className="mt-4 flex gap-1 border-b border-line">
          <span aria-current="page" className="-mb-px border-b-2 border-accent px-3 py-2 font-bold text-accent">
            Type
          </span>
          <Link href="/translate/voice" className="-mb-px border-b-2 border-transparent px-3 py-2 font-bold text-muted hover:text-fg">
            Speak
          </Link>
        </nav>

        <div className="mt-5">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
              <p className="text-lg font-bold text-fg" aria-live="polite">
                {from === "english" ? "English" : "Dangme"}
                <span className="mx-2 text-subtle" aria-hidden>to</span>
                {to === "english" ? "English" : "Dangme"}
              </p>
              <button
                type="button"
                onClick={swap}
                className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-bold text-fg transition-colors hover:border-accent hover:text-accent"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7 16H3m0 0 3-3m-3 3 3 3M17 8h4m0 0-3-3m3 3-3 3" /></svg>
                Swap
              </button>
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
                className="border-b border-gold-400/40 bg-gold-100/70 px-4 py-2.5 text-xs text-fg dark:bg-gold-500/10 sm:px-5"
              >
                Speaking Dangme into the app is not available yet. Type instead.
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
                    <span className="rounded-full bg-gold-100 px-1.5 py-0.5 text-[10px] font-bold text-gold-600 dark:bg-gold-500/15 dark:text-gold-300">
                      Soon
                    </span>
                  </span>
                )
              }
            />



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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 font-bold text-on-accent transition-colors hover:bg-accent-strong disabled:opacity-60 sm:w-auto"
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
              </button>
            </div>
          </div>
        </div>

        {/* result / auth / error */}
        {loading ? (
          <div className="mt-5">
            <WaitingWords label="Translating…" />
          </div>
        ) : authNeeded ? (
          <Reveal className="mt-5">
            <EmptyState
              icon="🔐"
              title="Sign in to translate"
              body="Sign in to translate and keep your history."
              action={<LinkButton href="/login">Sign in</LinkButton>}
            />
          </Reveal>
        ) : error || taskError ? (
          <Reveal className="mt-5">
            <div className="rounded-2xl border border-danger-500/30 bg-danger-500/10 px-5 py-4 text-danger-500">
              {error || taskError}
            </div>
          </Reveal>
        ) : result ? (
          <Reveal className="mt-5">
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-subtle">
                  {to === "dangme" ? "Dangme" : "English"}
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
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyResult()}
                      className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
                    >
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={savePhrase}
                      className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
                    >
                      {savedMsg ?? "Save"}
                    </button>
                  </div>
                </div>
              </div>
              <p className={cn("mt-3 break-words text-2xl text-accent [overflow-wrap:anywhere] sm:text-3xl", to === "dangme" ? "dialect" : "font-display")}>
                {result}
              </p>
              <TranslationAlternatives result={answer} to={to} />
              <TranslationReviewNotice show={!!result && resultNeedsReview} />
              <TranslationFeedback
                sourceText={task?.input.text ?? text}
                result={result}
                from={from}
                to={to}
                model={task?.input.model || model}
              />
            </div>
          </Reveal>
        ) : null}

        <audio ref={audioRef} className="hidden" />


        {savedPhrases.length > 0 && (
          <section className="mt-8 border-t border-line pt-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-fg">Saved phrases</h2>
                <p className="mt-1 text-sm text-muted">Saved on this device. Tap to reuse.</p>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              {savedPhrases.slice(0, 12).map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                  <button type="button" className="min-w-0 text-left" onClick={() => { setText(p.source); setFrom(p.from); setTo(p.to); }}>
                    <p className="truncate text-sm font-semibold text-fg">{p.source}</p>
                    <p className="mt-0.5 truncate text-sm text-muted">{p.translated}</p>
                  </button>
                  <button type="button" onClick={() => removePhrase(p.id)} className="shrink-0 text-xs font-semibold text-subtle hover:text-danger-500">Remove</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
