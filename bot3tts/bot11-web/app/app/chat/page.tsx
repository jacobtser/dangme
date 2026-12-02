"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import SiteNav from "@/components/SiteNav";
import { Reveal } from "@/components/motion";
import { Badge, Button, Loader, cn } from "@/components/ui";
import {
  AuthError,
  chat,
  chatRoute,
  currentUser,
  englishTtsClip,
  ttsClip,
  translate,
  type AudioClip,
} from "@/lib/api";
import { audioReady, chatReady, copyReady, notify } from "@/lib/feedback";
import { displayName } from "@/lib/user";
import {
  isChatLanguage,
  resolveInputLanguage,
  resolveResponseLanguage,
  type LanguageChoice,
} from "@/lib/language";
import {
  timeGreeting,
  type Greeting,
} from "@/lib/greetings";

/**
 * Dangme assistant.
 *
 * Transport:
 *   1. Puter.js for English chat when the learner connects their Puter
 *      account (their account pays for the call).
 *   2. The backend `/api/chat` endpoint for Dangme, translations, and as a
 *      fallback whenever Puter is unavailable.
 *
 * The interface is deliberately plain: one conversation, one composer, and a
 * language strip. There are no forced lesson prompts — the assistant simply
 * chats, and the backend translation layer lets either side of the
 * conversation be English or Dangme.
 */

type Lang = "english" | "dangme";

type AIMessage = { role: string; content: string };
type AIResult = { content: string; provider?: string };

/** The subset of `/aiService.js` this page relies on. */
type AIServiceLike = {
  initAI(): Promise<{ signedIn?: boolean; user?: unknown }>;
  isAuthenticated(): Promise<boolean>;
  login(options?: unknown): Promise<unknown>;
  logout(): Promise<void>;
  askAI(
    messages: AIMessage[],
    options?: { model?: string; temperature?: number; max_tokens?: number },
  ): Promise<AIResult>;
};

declare global {
  interface Window {
    AIService?: AIServiceLike;
  }
}

type Role = "user" | "bot" | "error";

type Message = {
  id: number;
  role: Role;
  text: string;
  meta?: string;
  english?: string;
  hint?: string;
  lang?: Lang;
};

type ChatReply = {
  answer: string;
  english_response?: string;
  provider: string;
  response_language: Lang;
};

type TranslationRoute = {
  routed: boolean;
  reply?: ChatReply;
  error?: string;
};

const BASE_PROMPT =
  "You are the Dangme Language Buddy, a friendly and helpful assistant inside " +
  "a Dangme language-learning app. You understand both English and Dangme. " +
  "Answer naturally and concisely in the same language the user uses. " +
  "Never invent a Dangme word, spelling or translation: the app routes real " +
  "translation requests to its translation system. If you are unsure about a " +
  "Dangme fact, say so instead of guessing. When the user asks for a Dangme " +
  "word or phrase, do not translate it yourself; the translation system will " +
  "provide it.";

// Dangme diacritic vowels
const VOWELS = [
  "á", "ā", "ã", "ã̄", "ã́",
  "é", "ē", "ɛ́", "ɛ̄", "ɛ̃", "ɛ̃̄", "ɛ̃́",
  "í", "ī", "ĩ", "ĩ̄", "ĩ́",
  "ó", "ō", "ɔ́", "ɔ̄", "ɔ̃", "ɔ̃̄", "ɔ̃́",
  "ú", "ū", "ũ", "ũ̄", "ṹ",
  "Ɔ", "Ɛ", "₵",
];

const EMPTY_GREETING: Greeting = {
  english: "Good morning, how have you been?",
  dangme: "Í ngã́ã́ mo, kɛ o ngɛ́ kɛ̄",
};

function BotAvatar({ error = false }: { error?: boolean }) {
  return (
    <span
      className={cn(
        "grid h-8 w-8 shrink-0 place-items-center rounded-full",
        error
          ? "bg-danger-500/15 text-danger-500"
          : "bg-accent",
      )}
      aria-hidden
    >
      {error ? (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        </svg>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src="/bot-avatar.svg" alt="" className="h-5 w-8 object-contain" />
      )}
    </span>
  );
}

function UserAvatar({ initial }: { initial: string }) {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-clay-600 text-[10px] font-bold uppercase text-white">
      {initial.slice(0, 1) || "Y"}
    </span>
  );
}

function SendIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m22 2-7 20-4-9-9-4 20-7z" />
    </svg>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [upperVowels, setUpperVowels] = useState(false);
  const [inputLang, setInputLang] = useState<LanguageChoice>("auto");
  const [respLang, setRespLang] = useState<LanguageChoice>("auto");
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [notice, setNotice] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [greeting, setGreeting] = useState<Greeting>(EMPTY_GREETING);
  const [userName, setUserName] = useState("");
  const [restricted, setRestricted] = useState(false);
  const [mode, setMode] = useState<"companion" | "general">("companion");
  const [showSettings, setShowSettings] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [lastPrompt, setLastPrompt] = useState("");
  const [generatingId, setGeneratingId] = useState<number | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);

  const idRef = useRef(0);
  const historyRef = useRef<{ user: string; bot: string }[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioUrlRef = useRef<string | null>(null);

  const push = useCallback((message: Omit<Message, "id">) => {
    setMessages((prev) => [...prev, { ...message, id: ++idRef.current }]);
  }, []);

  useEffect(() => {
    const refreshGreeting = () => {
      const now = new Date();
      setGreeting(timeGreeting(now));
    };
    refreshGreeting();
    const timer = window.setInterval(refreshGreeting, 60_000);
    currentUser()
      .then((user) => {
        if ((user.user_type ?? "general") !== "student") {
          setRestricted(true);
          return;
        }
        setUserName(displayName(user));
      })
      .catch(() => {
        /* a signed-out visitor can still chat with the backend */
      });
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Keep the welcome card at the top until the first message arrives.
    el.scrollTop = messages.length === 0 ? 0 : el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  // Connect to the optional Puter transport. The scripts load after hydration,
  // so poll briefly instead of assuming `window.AIService` already exists.
  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    let timer: number | undefined;

    const initPuter = async () => {
      const service = window.AIService;
      if (!service) {
        if (!cancelled && attempts < 40) {
          attempts += 1;
          timer = window.setTimeout(() => void initPuter(), 250);
        }
        return;
      }
      try {
        const state = await service.initAI();
        if (cancelled) return;
        setAiAvailable(true);
        setSignedIn(Boolean(state.signedIn));
      } catch (error) {
        console.warn("[Chat] Puter init failed:", error);
        if (!cancelled) setAiAvailable(false);
      }
    };

    void initPuter();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const insertVowel = (character: string) => {
    const el = inputRef.current;
    if (!el) {
      setInput((value) => value + character);
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    setInput(el.value.slice(0, start) + character + el.value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const position = start + character.length;
      el.setSelectionRange(position, position);
    });
  };

  const onInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
    const el = event.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  };

  const tryTranslationRoute = async (
    message: string,
    inLang: Lang,
    outLang: Lang,
    context?: string,
  ): Promise<TranslationRoute> => {
    const data = await chatRoute(message, inLang, outLang, context);
    if (!data.routed) return { routed: false };

    if (!data.success) {
      return {
        routed: true,
        error:
          data.error ||
          "The translation system could not complete that request. Please try again.",
      };
    }

    const language = data.response_language || data.to_language || outLang;
    const responseLanguage: Lang = isChatLanguage(language) ? language : outLang;
    const answer = data.formatted_answer || data.answer || data.translated_text || "";
    if (!answer.trim()) {
      return {
        routed: true,
        error: "The translation system returned an empty result. Please try again.",
      };
    }

    return {
      routed: true,
      reply: {
        answer,
        english_response: data.english_response,
        provider: data.provider || "Translation system",
        response_language: responseLanguage,
      },
    };
  };

  const tryBackendChat = async (
    message: string,
    inLang: Lang,
    outLang: Lang,
    context?: string,
    mode?: "companion" | "general",
  ): Promise<ChatReply> => {
    const enrichedContext = [context, mode ? `[mode:${mode}]` : undefined].filter(Boolean).join(" \n") || undefined;
    const data = await chat(message, inLang, outLang, enrichedContext);
    if (!data.success) {
      throw new Error(data.error || "The assistant couldn't answer. Please try again.");
    }
    return {
      answer: data.answer || data.english_response || "",
      english_response: data.english_response,
      provider: data.provider || "Backend AI",
      response_language: (data.response_language as Lang) || outLang,
    };
  };

  /**
   * English chat can run on the learner's own Puter account. Dangme requests
   * stay on the backend so either side still goes through the translation and
   * proper-noun pipeline instead of being guessed by a general model.
   */
  const tryPuterChat = async (
    message: string,
    outLang: Lang,
    context?: string,
  ): Promise<ChatReply | null> => {
    const service = window.AIService;
    if (!service || !signedIn) return null;

    const history: AIMessage[] = [];
    for (const turn of historyRef.current.slice(-6)) {
      history.push({ role: "user", content: turn.user });
      history.push({ role: "assistant", content: turn.bot });
    }
    const system = [
      BASE_PROMPT,
      "Reply in English.",
      context ? `Previous topic: ${context}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    try {
      const reply = await service.askAI(
        [{ role: "system", content: system }, ...history, { role: "user", content: message }],
        { temperature: 0.6, max_tokens: 500 },
      );
      const answer = (reply.content || "").trim();
      if (!answer) return null;
      return {
        answer,
        provider: `Puter.js (${reply.provider || "AI"})`,
        response_language: outLang,
      };
    } catch (error) {
      console.warn("[Chat] Puter AI unavailable, using backend:", error);
      if ((error as { code?: string }).code === "NOT_SIGNED_IN") setSignedIn(false);
      return null;
    }
  };

  const send = async (rawText?: string) => {
    const message = (rawText ?? input).trim();
    if (!message || busy) return;

    const inLang = resolveInputLanguage(inputLang, message);
    const outLang = resolveResponseLanguage(respLang, inLang);
    const context = historyRef.current.length
      ? historyRef.current[historyRef.current.length - 1].user
      : undefined;

    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setNotice(null);
    setBusy(true);
    setLastPrompt(message);

    push({
      role: "user",
      text: message,
      meta: inLang === "dangme" ? "Dangme" : "English",
      lang: inLang,
    });

    let reply: ChatReply | null = null;

    // TRANSLATION PREFLIGHT — explicit translation requests must be answered
    // by the translation system, never by the AI.
    let route: TranslationRoute | null = null;
    try {
      route = await tryTranslationRoute(message, inLang, outLang, context);
    } catch (error) {
      console.warn("[Chat] Translation route error:", error);
    }

    if (route?.routed) {
      setBusy(false);
      if (route.error || !route.reply) {
        push({
          role: "error",
          text: route.error || "The translation system could not complete that request.",
          hint: "The translation system is the source of truth for Dangme translations. Try the exact word or phrase again.",
        });
        return;
      }
      reply = route.reply;
    } else {
      // Puter is only the transport for plain English chat. Anything that
      // involves Dangme stays on the backend translation pipeline.
      if (inLang === "english" && outLang === "english") {
        reply = await tryPuterChat(message, outLang, context);
      }
      if (!reply) {
        try {
          reply = await tryBackendChat(message, inLang, outLang, context, mode);
        } catch (error) {
          setBusy(false);
          const needsAuth = error instanceof AuthError;
          const detail = error instanceof Error && error.message.trim() ? error.message.trim() : "The assistant is unavailable right now.";
          push({
            role: "error",
            text: needsAuth ? "Please sign in to use the assistant." : detail,
            hint: needsAuth ? "Sign in to continue chatting with the Dangme assistant." : "Try again in a moment.",
          });
          console.warn("[Chat] Backend error:", error);
          return;
        }
      }
    }

    setBusy(false);

    const answer = reply.answer || "(no response)";
    const responseTag = reply.response_language === "dangme" ? "Dangme" : "English";
    const englishNote =
      reply.english_response && reply.english_response !== answer
        ? reply.english_response
        : undefined;

    push({
      role: "bot",
      text: answer,
      meta: `${responseTag} · ${reply.provider}`,
      english: englishNote,
      lang: reply.response_language,
    });

    historyRef.current.push({ user: message, bot: answer });
    if (historyRef.current.length > 20) historyRef.current.shift();

    if (historyRef.current.length === 1) notify(chatReady());
  };

  const signIn = async () => {
    const service = window.AIService;
    if (!service) {
      setNotice({
        tone: "error",
        text: "The AI sign-in service is still loading — please wait a moment and try again.",
      });
      return;
    }
    setNotice(null);
    try {
      await service.login();
      setSignedIn(true);
      setAiAvailable(true);
      setNotice({ tone: "info", text: "Signed in — Puter AI is ready." });
    } catch (error) {
      const code = (error as { code?: string }).code;
      let text = (error as Error).message || "Sign-in failed. Please try again.";
      if (code === "AUTH_BLOCKED") {
        text = "Your browser blocked the sign-in popup. Allow popups for this site and try again.";
      }
      setNotice({ tone: "error", text });
    }
  };

  const signOutPuter = async () => {
    const service = window.AIService;
    if (!service) return;
    try {
      await service.logout();
    } catch {
      /* best effort */
    }
    setSignedIn(false);
    setNotice({ tone: "info", text: "Signed out of Puter AI. The backend assistant still works." });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  const newChat = () => {
    setMessages([]);
    historyRef.current = [];
    setInput("");
    setLastPrompt("");
    setNotice(null);
    setPlayingId(null);
    setGeneratingId(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(copyReady("Reply"));
    } catch {
      notify({
        tone: "error",
        icon: "⚠️",
        title: "Could not copy",
        body: "Select the reply text and copy it manually.",
      });
    }
  };

  const copyConversation = async () => {
    if (messages.length === 0) return;
    const transcript = messages
      .filter((message) => message.role !== "error")
      .map((message) => `${message.role === "user" ? "You" : "Dangme Buddy"}: ${message.text}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(transcript);
      notify(copyReady("Conversation"));
    } catch {
      notify({
        tone: "error",
        icon: "⚠️",
        title: "Could not copy",
        body: "The browser did not allow clipboard access.",
      });
    }
  };

  const listenToReply = async (message: Message) => {
    if (generatingId !== null) return;
    setGeneratingId(message.id);
    try {
      const voice = "en-NG-EzinneNeural";
      // English bot replies should use the English engine so pronunciation
      // is natural; Dangme replies keep the Dangme corpus.
      const useEnglishEngine = message.lang === "english" || (!message.lang && message.text.trim().length > 0);
      let clip: AudioClip;
      if (useEnglishEngine) {
        clip = await englishTtsClip(message.text, voice, 0.95);
      } else {
        clip = await ttsClip(message.text, "adult-female", 0.95);
      }
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = clip.url;
      const audio = audioRef.current;
      if (audio) {
        audio.src = clip.url;
        audio.currentTime = 0;
        setPlayingId(message.id);
        await audio.play().catch(() => {
          setPlayingId(null);
        });
      }
      notify(audioReady(message.lang === "dangme" ? "Dangme" : "English"));
    } catch {
      notify({
        tone: "error",
        icon: "🔇",
        title: "Audio unavailable",
        body: "The Dangme voice could not read this reply. Try a shorter phrase.",
      });
    } finally {
      setGeneratingId(null);
    }
  };

  const swapLanguages = () => {
    setInputLang(respLang);
    setRespLang(inputLang);
  };

  const providerLabel = signedIn
    ? "Puter.js AI · connected"
    : aiAvailable
      ? "Puter.js available · optional"
      : "Backend AI · ready";

  const who = userName.trim();

  if (restricted) {
    return (
      <div className="min-h-dvh">
        <SiteNav active="chat" />
        <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
          <div className="rounded-3xl border border-line bg-surface p-8 text-center">
            <p className="text-3xl" aria-hidden>
              🎓
            </p>
            <h1 className="mt-3 text-2xl font-extrabold text-fg">
              Chat is part of the Student learning path
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Dangme Buddy and the student community are available to Student
              accounts. General and Professional accounts can use Study, the
              research library, speech, orature and translation.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link
                href="/app/settings"
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
              >
                Open settings
              </Link>
              <Link
                href="/app/study"
                className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-fg"
              >
                Go to Study
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <SiteNav active="chat" />

      <Script src="https://js.puter.com/v2/" strategy="afterInteractive" />
      <Script src="/aiService.js" strategy="afterInteractive" />

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <Reveal>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
                            <h1 className="text-3xl font-bold text-fg">Dangme Buddy</h1>
              <p className="mt-1 max-w-xl text-sm text-muted">
                Practise Dangme or chat freely. Translation requests use the
                Dangme translation system.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={newChat} disabled={messages.length === 0 && !input}>
                New chat
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void copyConversation()} disabled={messages.length === 0}>
                Copy chat
              </Button>
            </div>
          </div>
        </Reveal>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-elevated/50 p-1.5">
          {([
            { key: "companion", title: "Dangme companion", desc: "Learn words & phrases" },
            { key: "general", title: "General chat", desc: "Choose your languages" },
          ] as const).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setMode(item.key)}
              aria-pressed={mode === item.key}
              className={cn(
                "rounded-xl px-4 py-3 text-left transition-colors",
                mode === item.key
                  ? "bg-surface text-fg shadow-sm ring-1 ring-line"
                  : "text-muted hover:text-fg",
              )}
            >
              <span className="block text-sm font-bold">{item.title}</span>
              <span className="mt-0.5 block text-[11px] text-subtle">{item.desc}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 overflow-hidden rounded-3xl border border-line bg-surface">
          {/* Header */}
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-elevated/60 px-4 py-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent">
              <img src="/bot-avatar.svg" alt="" className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-fg">
                {mode === "companion" ? "Dangme companion" : "General conversation"}
              </p>
              <p className="truncate text-[11px] text-muted">
                {mode === "companion"
                  ? "Ask for a Dangme word or phrase."
                  : "Pick your languages below — Dangme always uses the translator"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings((value) => !value)}
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
              aria-expanded={showSettings}
            >
              AI settings
            </button>
          </div>

          {showSettings && (
            <div className="flex flex-wrap items-center gap-2 border-b border-line bg-elevated/30 px-4 py-2.5 text-xs text-muted">
              <span className={cn("h-1.5 w-1.5 rounded-full", signedIn ? "bg-kente-500" : "bg-gold-500")} />
              <span className="font-semibold text-fg">{providerLabel}</span>
              <span className="hidden sm:inline">·</span>
              <span className="min-w-0 flex-1">
                Plain English chat can use your own Puter account; Dangme and translations always use the backend.
              </span>
              {signedIn ? (
                <Button variant="ghost" size="sm" onClick={() => void signOutPuter()}>Sign out</Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => void signIn()} disabled={!aiAvailable}>
                  Connect Puter
                </Button>
              )}
            </div>
          )}

          {notice && (
            <div
              className={cn(
                "mx-4 mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-semibold",
                notice.tone === "error"
                  ? "border-danger-500/30 bg-danger-500/10 text-danger-500"
                  : "border-kente-500/30 bg-kente-500/10 text-kente-600 dark:text-kente-400",
              )}
            >
              {notice.text}
            </div>
          )}

          {/* Messages */}
          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            aria-label="Conversation"
            className="h-[clamp(320px,58dvh,560px)] space-y-4 overflow-y-auto px-3 py-4 sm:px-5"
          >
            {messages.length === 0 && !busy && (
              <div className="flex h-full items-center justify-center">
                <div className="max-w-lg text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-elevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/bot-avatar.svg" alt="" className="h-8 w-11 object-contain" />
                  </div>
                  <p className="dialect text-xl font-semibold text-accent">
                    {greeting.dangme}
                    {who ? ` ${who}!` : ""}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-fg">
                    {greeting.english}
                    {who ? `, ${who}` : ""}.
                  </p>

                  {mode === "companion" ? (
                    <div className="mt-5">
                      <p className="text-xs font-bold text-subtle">Try asking</p>
                      <div className="mt-2 flex flex-wrap justify-center gap-2">
                        {[
                          "How do you say I love you in Dangme?",
                          "How do you say good morning in Dangme?",
                          "Translate 'thank you' to Dangme",
                        ].map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void send(prompt)}
                            className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-xs leading-relaxed text-muted">
                      Choose the language you type and the language Buddy replies in.
                    </p>
                  )}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={cn("flex items-end gap-2.5", message.role === "user" && "flex-row-reverse")}
              >
                {message.role === "user" ? (
                  <UserAvatar initial={userName} />
                ) : (
                  <BotAvatar error={message.role === "error"} />
                )}
                <div className={cn("max-w-[82%]", message.role === "user" && "text-right")}>
                  <div
                    className={cn(
                      "whitespace-pre-wrap break-words rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere]",
                      message.role === "user"
                        ? "rounded-br-md border-clay-500/25 bg-clay-500/10 text-fg"
                        : message.role === "error"
                          ? "rounded-bl-md border-danger-500/30 bg-danger-500/10 text-danger-500"
                          : "rounded-bl-md border-line bg-elevated text-fg",
                    )}
                  >
                    {message.text}
                  </div>

                  {message.english && (
                    <details className="mt-1 text-left">
                      <summary className="cursor-pointer text-[11px] font-semibold text-accent">
                        English version
                      </summary>
                      <p className="mt-1 whitespace-pre-wrap text-[11px] italic leading-relaxed text-muted">
                        {message.english}
                      </p>
                    </details>
                  )}
                  {message.hint && (
                    <p className="mt-1 text-[11px] italic text-muted">{message.hint}</p>
                  )}
                  {message.meta && (
                    <p className="mt-1 text-[11px] text-muted">{message.meta}</p>
                  )}

                  {message.role === "bot" && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyMessage(message.text)}
                        className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
                      >
                        Copy
                      </button>
                      {(
                        <button
                          type="button"
                          onClick={() => void listenToReply(message)}
                          disabled={generatingId !== null}
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
                        >
                          {generatingId === message.id ? (
                            <Loader size="xs" label="Preparing…" />
                          ) : playingId === message.id ? (
                            <>▶ Playing…</>
                          ) : (
                            <>Listen</>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {message.role === "error" && lastPrompt && (
                    <button
                      type="button"
                      onClick={() => void send(lastPrompt)}
                      disabled={busy}
                      className="mt-2 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-fg transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
                    >
                      Try again
                    </button>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex items-end gap-2.5">
                <BotAvatar />
                <div className="rounded-2xl rounded-bl-md border border-line bg-elevated px-4 py-3">
                  <Loader size="sm" label="Thinking…" className="text-muted" />
                </div>
              </div>
            )}
          </div>

          {/* Language / mode bar */}
          {mode === "general" ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
              <span className="text-[10px] font-bold text-subtle">Language</span>
              <select
                value={inputLang}
                onChange={(event) => setInputLang(event.target.value as LanguageChoice)}
                aria-label="I type in"
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg focus:border-accent focus:outline-none"
              >
                <option value="auto">Auto-detect input</option>
                <option value="english">I type in English</option>
                <option value="dangme">I type in Dangme</option>
              </select>
              <button
                type="button"
                onClick={swapLanguages}
                aria-label="Swap input and reply languages"
                title="Swap languages"
                className="grid h-8 w-8 place-items-center rounded-full border border-line text-muted transition-colors hover:border-accent hover:text-accent"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 16H3m0 0 3-3m-3 3 3 3M17 8h4m0 0-3-3m3 3-3 3" />
                </svg>
              </button>
              <select
                value={respLang}
                onChange={(event) => setRespLang(event.target.value as LanguageChoice)}
                aria-label="Buddy replies in"
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg focus:border-accent focus:outline-none"
              >
                <option value="auto">Reply matches my message</option>
                <option value="english">Reply in English</option>
                <option value="dangme">Reply in Dangme</option>
              </select>
              <span className="ml-auto hidden text-[11px] text-subtle sm:inline">
                Check important translations with a speaker or teacher.
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 border-t border-line px-4 py-2">
              <span className="text-[11px] font-semibold text-muted">🌍 English ↔ Dangme</span>
              <span className="ml-auto text-[11px] text-subtle">Auto-detect · Dangme translator</span>
            </div>
          )}

          {/* Composer */}
          <div className="border-t border-line px-3 py-3 sm:px-4 sm:py-4">
            <div className="flex items-end gap-2 sm:gap-3">
              <textarea
                ref={inputRef}
                value={input}
                onChange={onInputChange}
                onKeyDown={onKeyDown}
                rows={2}
                placeholder={
                  inputLang === "dangme"
                    ? "Type in Dangme…"
                    : mode === "companion"
                      ? "Ask for a Dangme word or phrase…"
                      : "Type a message…"
                }
                className="max-h-52 min-h-[64px] flex-1 resize-none rounded-2xl border border-line bg-surface px-4 py-3.5 text-base leading-relaxed text-fg placeholder:text-muted focus:border-accent focus:outline-none sm:min-h-[76px] sm:px-5 sm:text-lg"
              />
              <button
                type="button"
                onClick={() => { if (input.trim()) { void ttsClip(input.trim(), "adult-female").then(c => { const a = document.createElement("audio"); a.src = c.url; a.play().catch(() => {}); }); } }}
                aria-label="Speak typed message"
                className="!h-12 shrink-0 !rounded-2xl border border-line bg-surface text-muted hover:text-accent transition-colors flex items-center justify-center"
                title="Listen"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg>
              </button>
              <Button
                onClick={() => void send()}
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="!h-12 !w-12 shrink-0 !rounded-2xl !px-0 sm:!h-14 sm:!w-14"
              >
                {busy ? (
                  <Loader size="sm" className="!border-white/35 !border-t-white" />
                ) : (
                  <SendIcon />
                )}
              </Button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKeyboard((value) => !value)}
                aria-expanded={showKeyboard}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors",
                  showKeyboard
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
                )}
              >
                Ω Dangme keys
              </button>
              <span className="text-[11px] text-subtle">
                Enter to send · Shift + Enter for a new line
              </span>
            </div>

            {showKeyboard && (
              <div className="mt-2 flex flex-wrap gap-1 border-t border-line pt-2">
                {VOWELS.map((vowel) => {
                  const shown = upperVowels ? vowel.toUpperCase() : vowel;
                  return (
                    <button
                      key={vowel}
                      type="button"
                      onClick={() => insertVowel(shown)}
                      className="h-9 min-w-9 rounded-lg border border-line bg-surface px-1 text-base text-fg transition-colors hover:border-accent hover:bg-elevated hover:text-accent"
                    >
                      {shown}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setUpperVowels(!upperVowels)}
                  aria-pressed={upperVowels}
                  title={upperVowels ? "Insert lowercase" : "Insert uppercase"}
                  className={cn(
                    "h-9 rounded-lg border px-2 text-xs font-bold transition-colors",
                    upperVowels ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-accent hover:text-accent",
                  )}
                >
                  {upperVowels ? "aA" : "Aa"}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <p>Replies are AI-generated. Check important wording with a speaker or teacher.</p>
        </div>

        <audio
          ref={audioRef}
          onEnded={() => setPlayingId(null)}
          onPause={() => setPlayingId(null)}
          className="hidden"
        />
      </main>
    </div>
  );
}
