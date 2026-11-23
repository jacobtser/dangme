"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Badge, Button, Card, cn } from "@/components/ui";
import { copyReady, notify } from "@/lib/feedback";

/* ---------------------------------------------------------------- Data --- */

type VowelGroup = { base: string; variants: string[] };

const DANGME_VOWELS: VowelGroup[] = [
  { base: "A", variants: ["A", "À", "Á", "Ã", "Ã̀", "Ã́", "Ā", "Ã̄"] },
  { base: "E", variants: ["E", "È", "É", "Ē"] },
  { base: "Ɛ", variants: ["Ɛ", "Ɛ̀", "Ɛ́", "Ɛ̃", "Ɛ̃̀", "Ɛ̃́", "Ɛ̄", "Ɛ̃̄"] },
  { base: "I", variants: ["I", "Ì", "Í", "Ĩ", "Ĩ̀", "Ĩ́", "Ī", "Ĩ̄"] },
  { base: "O", variants: ["O", "Ò", "Ó", "Ō"] },
  { base: "Ɔ", variants: ["Ɔ", "Ɔ̀", "Ɔ́", "Ɔ̃", "Ɔ̃̀", "Ɔ̃́", "Ɔ̄", "Ɔ̃̄"] },
  { base: "U", variants: ["U", "Ù", "Ú", "Ũ", "Ũ̀", "Ṹ", "Ū", "Ũ̄"] },
];

const QWERTY_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M", "Ɛ", "Ɔ"],
];

const NUMBERS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const SYMBOLS = ["?", "!", "'", "\"", ":", ";", "/", "\\", "_", "=", "@", "#", "~", "%", "&", "*", "-", "+", "(", ")", ",", "."];
const CURRENCY = ["₵", "₦", "₣", "R", "$", "€", "£", "¢"];

type Suggestion = { d: string; e: string; t?: string; w?: number; _dl?: string; _el?: string };
type SuggestionFile = { version: number; count: number; entries: Suggestion[]; full_count?: number };

const KEYMAN_PLATFORMS = [
  {
    platform: "Android",
    emoji: "🤖",
    packageUrl: "/keyboard/dangme-android.kmp",
    keymanUrl: "https://play.google.com/store/apps/details?id=com.tavultesoft.keyman",
    keymanLabel: "Get Keyman for Android",
    steps: [
      "Install Keyman from Google Play.",
      "Download the Dangme package below and open it with Keyman.",
      "Enable Keyman in Android settings, then pick Dã́ngme.",
    ],
  },
  {
    platform: "iOS",
    emoji: "🍎",
    packageUrl: "/keyboard/dangme-ios.kmp",
    keymanUrl: "https://apps.apple.com/app/keyman/id359510111",
    keymanLabel: "Get Keyman for iOS",
    steps: [
      "Install Keyman from the App Store.",
      "Download the Dangme package in Safari and open it in Keyman.",
      "Add the Keyman keyboard in Settings → General → Keyboard.",
    ],
  },
  {
    platform: "Windows",
    emoji: "🪟",
    packageUrl: "/keyboard/dangme-windows.kmp",
    keymanUrl: "https://keyman.com/downloads/",
    keymanLabel: "Get Keyman for Windows",
    steps: [
      "Install Keyman for Windows.",
      "Download the Dangme package and open it — Keyman installs it locally.",
      "Switch to Dã́ngme with the Keyman language menu or Win + Space.",
    ],
  },
];

const isLetter = (value: string) => value.toUpperCase() !== value.toLowerCase();

/* --------------------------------------------------------------- Key --- */

function Key({
  label,
  onPress,
  wide,
  active,
  action,
  ariaLabel,
}: {
  label: string;
  onPress: () => void;
  wide?: boolean;
  active?: boolean;
  action?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={ariaLabel || label}
      className={cn(
        "grid min-h-11 min-w-0 flex-1 place-items-center rounded-xl border px-1 text-base font-semibold transition-all active:scale-95 sm:min-h-12 sm:text-lg shadow-sm",
        wide && "flex-[3] px-4",
        action
          ? "border-line-strong bg-elevated/80 text-fg hover:border-accent hover:text-accent hover:shadow"
          : "border-line bg-surface/90 text-fg hover:border-accent hover:bg-elevated hover:-translate-y-[1px]",
        active && "border-accent bg-accent-soft text-accent shadow-[0_0_0_1px_var(--accent)]",
      )}
    >
      <span className="truncate">{label}</span>
    </button>
  );
}

function normQuery(s: string) {
  return s.toLowerCase().trim();
}

function getCurrentToken(text: string, caret: number) {
  const left = text.slice(0, caret);
  const right = text.slice(caret);
  const leftMatch = left.match(/([^\s\n\r]*)$/);
  const rightMatch = right.match(/^([^\s\n\r]*)/);
  const start = caret - (leftMatch?.[1]?.length || 0);
  const end = caret + (rightMatch?.[1]?.length || 0);
  const token = text.slice(start, end);
  return { token, start, end };
}

/* -------------------------------------------------------------- Page --- */

export default function KeyboardPage() {
  const [text, setText] = useState("");
  const [shift, setShift] = useState(false);
  const [caps, setCaps] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestMeta, setSuggestMeta] = useState<{ count: number; full?: number } | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(true);
  const [caret, setCaret] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/keyboard/suggestions.json", { cache: "force-cache" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as SuggestionFile;
        if (!alive) return;
        const entries = (data.entries || []).map((e) => ({
          ...e,
          _dl: (e.d || "").toLowerCase(),
          _el: (e.e || "").toLowerCase(),
        }));
        setSuggestions(entries);
        setSuggestMeta({ count: data.count || entries.length, full: data.full_count });
      } catch {
        if (alive) setSuggestMeta(null);
      } finally {
        if (alive) setSuggestLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const displayChar = useCallback(
    (value: string) => (isLetter(value) ? (caps || shift ? value.toUpperCase() : value.toLowerCase()) : value),
    [caps, shift],
  );

  const focusAt = useCallback((position: number) => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    try {
      el.setSelectionRange(position, position);
    } catch {}
    setCaret(position);
  }, []);

  const updateCaret = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    setCaret(el.selectionStart ?? el.value.length);
  }, []);

  const insertText = useCallback(
    (raw: string, exact = false) => {
      const el = textareaRef.current;
      const current = el?.value ?? text;
      const start = el?.selectionStart ?? current.length;
      const end = el?.selectionEnd ?? start;
      const character = !exact && isLetter(raw) ? (caps || shift ? raw.toUpperCase() : raw.toLowerCase()) : raw;
      const next = current.slice(0, start) + character + current.slice(end);
      const pos = start + character.length;
      setText(next);
      if (!exact && shift && !caps && isLetter(raw)) setShift(false);
      requestAnimationFrame(() => focusAt(pos));
    },
    [caps, shift, text, focusAt],
  );

  const backspace = useCallback(() => {
    const el = textareaRef.current;
    const current = el?.value ?? text;
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? start;
    if (start !== end) {
      const next = current.slice(0, start) + current.slice(end);
      setText(next);
      requestAnimationFrame(() => focusAt(start));
      return;
    }
    if (start > 0) {
      const next = current.slice(0, start - 1) + current.slice(start);
      setText(next);
      requestAnimationFrame(() => focusAt(start - 1));
    }
  }, [text, focusAt]);

  const clearText = useCallback(() => {
    setText("");
    requestAnimationFrame(() => focusAt(0));
  }, [focusAt]);

  const copyText = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      notify(copyReady("Dangme text"));
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Could not copy", body: "Select the text and copy it manually." });
    }
  }, [text]);

  const currentToken = useMemo(() => getCurrentToken(text, caret), [text, caret]);

  const filteredSuggestions = useMemo(() => {
    const q = normQuery(currentToken.token);
    if (!q || suggestions.length === 0) return [] as { s: Suggestion; m: "d" | "e" }[];
    const out: { s: Suggestion; m: "d" | "e"; score: number }[] = [];
    const max = 24;
    for (let i = 0; i < suggestions.length && out.length < max * 3; i++) {
      const s = suggestions[i];
      const dl = s._dl || "";
      const el = s._el || "";
      let m: "d" | "e" | null = null;
      let score = 100;
      if (dl.startsWith(q)) { m = "d"; score = 0 + (s.t === "w" ? 0 : s.t === "p" ? 1 : 2) * 10 + Math.min(dl.length, 50); }
      else if (el.startsWith(q)) { m = "e"; score = 1 + (s.t === "w" ? 0 : s.t === "p" ? 1 : 2) * 10 + Math.min(el.length, 50); }
      else if (dl.includes(q)) { m = "d"; score = 50 + Math.min(dl.indexOf(q), 20) + (s.t === "s" ? 5 : 0); }
      else if (el.includes(q)) { m = "e"; score = 51 + Math.min(el.indexOf(q), 20) + (s.t === "s" ? 5 : 0); }
      if (m) out.push({ s, m, score });
    }
    out.sort((a, b) => a.score - b.score || a.s.d.length - b.s.d.length);
    const seen = new Set<string>();
    const uniq: { s: Suggestion; m: "d" | "e" }[] = [];
    for (const item of out) {
      const k = item.s._dl + "\u0001" + item.s._el;
      if (seen.has(k)) continue;
      seen.add(k);
      uniq.push({ s: item.s, m: item.m });
      if (uniq.length >= max) break;
    }
    return uniq;
  }, [currentToken.token, suggestions]);

  const applySuggestion = useCallback((s: Suggestion, matched: "d" | "e") => {
    const insert = matched === "e" ? s.e : s.d;
    const { start, end } = currentToken;
    const needsSpace = !text[end] || !/\s/.test(text[end]);
    const suffix = text[end] ? "" : (needsSpace ? " " : "");
    const next = text.slice(0, start) + insert + suffix + text.slice(end);
    const pos = start + insert.length + suffix.length;
    setText(next);
    requestAnimationFrame(() => focusAt(pos));
  }, [currentToken, text, focusAt]);

  const recentMeaning = useMemo(() => {
    if (filteredSuggestions.length > 0) return filteredSuggestions[0];
    const q = normQuery(currentToken.token);
    if (!q) return null;
    const found = suggestions.find((s) => s._dl === q || s._el === q);
    if (found) return { s: found, m: found._dl === q ? "d" as const : "e" as const };
    return null;
  }, [filteredSuggestions, currentToken.token, suggestions]);

  return (
    <div className="min-h-dvh">
      <SiteNav active="keyboard" />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-accent">Keyboard</p>
            <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">Dã́ngme Keyboard</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
              Type with tone/vowel keys, get word &amp; sentence suggestions from the full Dangme⇄English data,
              and see faint translations/meanings as you type.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="gold">Suggestions</Badge>
            <Badge tone="neutral">Light &amp; dark</Badge>
            <Badge tone="neutral">All tones</Badge>
          </div>
        </div>

        <Card className="mt-7 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 bg-gradient-to-r from-surface to-elevated/40">
            <div>
              <p className="text-sm font-semibold text-fg">Type in Dã́ngme or English</p>
              <p className="text-xs text-muted">
                {caps ? "Caps lock is on" : shift ? "Shift is on for the next letter" : "Lowercase"} · suggestions narrow as you type
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={copyText} disabled={!text}>Copy</Button>
              <Button variant="ghost" size="sm" onClick={clearText} disabled={!text}>Clear</Button>
            </div>
          </div>

          <div className="border-b border-line bg-surface/70 px-3 py-2">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-subtle">Suggestions (word/sentence + faint meaning)</p>
              <p className="text-[10px] text-muted">
                {suggestLoading ? "Loading data…" : suggestMeta ? `${(suggestMeta.full || suggestMeta.count).toLocaleString()} entries indexed` : "Suggestions unavailable"}
              </p>
            </div>
            {filteredSuggestions.length > 0 ? (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {filteredSuggestions.map(({ s, m }, idx) => (
                  <button
                    key={`${s._dl}-${s._el}-${idx}`}
                    type="button"
                    onClick={() => applySuggestion(s, m)}
                    className="min-w-[140px] max-w-[260px] shrink-0 rounded-xl border border-line bg-elevated/60 px-3 py-2 text-left transition-all hover:border-accent hover:bg-accent-soft/30 hover:-translate-y-[1px]"
                    title={`${s.d} — ${s.e}`}
                  >
                    <span className="block truncate text-sm font-semibold text-fg">{m === "e" ? s.e : s.d}</span>
                    <span className="block truncate text-xs text-muted/80 italic">{m === "e" ? s.d : s.e}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-line bg-elevated/30 px-3 py-3 text-xs text-muted">
                {suggestLoading ? "Preparing suggestions from full corpus data…" : currentToken.token ? "No matches yet — keep typing or use tone keys." : "Start typing to see suggestions from the full Dangme⇄English data."}
              </div>
            )}
            {recentMeaning && (
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-accent-soft/20 px-3 py-1.5 text-xs">
                <span className="font-semibold text-fg">{recentMeaning.s.d}</span>
                <span className="text-muted">→</span>
                <span className="text-muted/90 italic">{recentMeaning.s.e}</span>
                <span className="ml-auto text-[10px] uppercase tracking-wide text-subtle">meaning</span>
              </div>
            )}
          </div>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(event) => { setText(event.target.value); setCaret(event.target.selectionStart ?? event.target.value.length); }}
            onSelect={updateCaret}
            onKeyUp={updateCaret}
            onClick={updateCaret}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            lang="ada"
            className="min-h-[180px] w-full resize-y border-0 bg-surface/60 p-4 text-base leading-8 text-fg outline-none focus:bg-surface sm:min-h-[220px]"
            rows={8}
            placeholder="Kã́ nɔ́ɔ́…  (type here — suggestions appear above)"
            aria-label="Dangme text editor"
          />
          <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-muted">
            <span>{text.length} characters</span>
            <span className="hidden sm:inline">Tap a suggestion to insert it with its meaning.</span>
          </div>
        </Card>

        <Card className="mt-6 p-4 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-accent">On-screen keyboard</p>
              <p className="mt-0.5 text-xs text-muted">Tone/vowel keys, symbols, and suggestion-aware typing.</p>
            </div>
            <div className="flex gap-1.5">
              <Button variant={shift ? "primary" : "secondary"} size="sm" onClick={() => { setShift((v) => !v); setCaps(false); }}>Shift</Button>
              <Button variant={caps ? "primary" : "secondary"} size="sm" onClick={() => { setCaps((v) => !v); setShift(false); }}>Caps</Button>
            </div>
          </div>

          <div className="space-y-2">
            {QWERTY_ROWS.map((row, index) => (
              <div key={index} className="flex gap-1.5 sm:gap-2">
                {index === 1 && <span className="w-3 sm:w-5" aria-hidden />}
                {row.map((char) => (
                  <Key key={char} label={displayChar(char)} onPress={() => insertText(char)} ariaLabel={`Insert ${displayChar(char)}`} />
                ))}
                {index === 1 && <span className="w-3 sm:w-5" aria-hidden />}
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-subtle">Dangme vowels, tones &amp; nasalisation</p>
            <div className="space-y-3">
              {DANGME_VOWELS.map((group) => (
                <div key={group.base} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-6 shrink-0 text-xs font-bold text-muted">{displayChar(group.base)}</span>
                  {group.variants.map((char) => (
                    <Key key={char} label={displayChar(char)} onPress={() => insertText(char)} ariaLabel={`Insert ${displayChar(char)}`} />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-subtle">Numbers</p>
            <div className="flex gap-1.5 sm:gap-2">
              {NUMBERS.map((number) => (
                <Key key={number} label={number} onPress={() => insertText(number)} />
              ))}
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-subtle">Symbols &amp; currency</p>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {CURRENCY.map((char) => (<Key key={char} label={char} onPress={() => insertText(char, true)} />))}
              {SYMBOLS.map((char) => (<Key key={char} label={char} onPress={() => insertText(char)} />))}
            </div>
          </div>

          <div className="mt-5 grid gap-2 border-t border-line pt-4 sm:grid-cols-[auto_auto_1fr_auto_auto]">
            <Key label="Shift" onPress={() => { setShift((v) => !v); setCaps(false); }} active={shift} action />
            <Key label="Caps" onPress={() => { setCaps((v) => !v); setShift(false); }} active={caps} action />
            <Key label="Space" onPress={() => insertText(" ")} wide action />
            <Key label="Enter" onPress={() => insertText("\n")} action />
            <Key label="⌫" onPress={backspace} action ariaLabel="Backspace" />
          </div>
        </Card>

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-accent">System-wide</p>
              <h2 className="mt-1 text-2xl font-extrabold text-fg">Install on your device</h2>
              <p className="mt-1 text-sm text-muted">
                Separate packages for Android, iOS and Windows. No Keyman Cloud account is needed — the package installs locally.
              </p>
            </div>
            <Link href="/keyboard-app/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition-colors hover:border-accent hover:text-accent">
              Open web keyboard <span aria-hidden>↗</span>
            </Link>
          </div>

          <Card className="mt-4 flex flex-col gap-4 border-accent/40 bg-accent-soft/30 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-xl text-white" aria-hidden>📱</span>
              <div>
                <h3 className="font-extrabold text-fg">Android APK v1.4.1 — ready to install</h3>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                  The native Dã́ngme keyboard with the real cowry icon, light/dark themes, narrowing Dangme⇄English suggestions with faint meanings, ɛ and ɔ always on the main keyboard, long-press/slide variations for all 7 vowels, a ?123 page with every vowel variation, punctuation and standard currency symbols (₵ ₦ ₣ R $ € £ ¢), and a 😀 button that opens a full categorized emoji page. v1.4.1 removes the blank band under the special vowels, fixes clipped symbols, adds theme/photo/transparent-background settings behind a ⚙ gear, and puts backspace on every page with long-press to clear all. 1.9 MB, signed for sideloading.
                </p>
              </div>
            </div>
            <a href="/download/DangmeKeyboard-1.4.1.apk" download className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-5 py-3 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-transform hover:-translate-y-0.5">
              Download APK <span aria-hidden>↓</span>
            </a>
          </Card>

          <Card className="mt-4 flex flex-col gap-4 border-accent/40 bg-accent-soft/30 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-xl text-white" aria-hidden>🍏</span>
              <div>
                <h3 className="font-extrabold text-fg">iOS v1.3 — unsigned build</h3>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                  The same keyboard features as the Android app, built for iPhone and iPad: emoji Recents/skin tones/ZWJ, a pinned bottom row, 44pt targets and input-type-aware return keys. Install with Sideloadly or AltStore and your Apple ID (free signing expires after 7 days). Then enable Dã́ngme Keyboard in Settings → General → Keyboard → Keyboards. The final SHA-256 is published in the v1.3 release/changelog.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-center gap-2">
              <a href="https://github.com/jacobtser/Dangme-keyboard/releases/tag/ios-v1.3" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-5 py-3 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-transform hover:-translate-y-0.5">
                iOS v1.3 release <span aria-hidden>↗</span>
              </a>
              <a href="/download/DangmeKeyboard-unsigned.ipa" download className="text-[11px] text-muted underline hover:text-accent">
                Local unsigned IPA fallback
              </a>
            </div>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {KEYMAN_PLATFORMS.map((platform) => (
              <Card key={platform.platform} className="flex h-full flex-col p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-elevated text-xl" aria-hidden>{platform.emoji}</span>
                  <div>
                    <h3 className="text-lg font-extrabold text-fg">{platform.platform}</h3>
                    <p className="text-xs text-muted">Keyman keyboard package</p>
                  </div>
                </div>
                <ol className="mt-4 flex-1 space-y-2">
                  {platform.steps.map((step, index) => (
                    <li key={step} className="flex gap-2 text-xs leading-relaxed text-muted">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-elevated text-[10px] font-bold text-accent">{index + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <div className="mt-5 flex flex-col gap-2">
                  <a href={platform.packageUrl} download className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-transform hover:-translate-y-0.5">
                    Download keyboard <span aria-hidden>↓</span>
                  </a>
                  <a href={platform.keymanUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-fg transition-colors hover:border-accent hover:text-accent">
                    {platform.keymanLabel} <span aria-hidden>↗</span>
                  </a>
                </div>
              </Card>
            ))}
          </div>

          <Card className="mt-4 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-xl" aria-hidden>⌨️</span>
              <div>
                <h3 className="font-extrabold text-fg">Installable web keyboard</h3>
                <p className="text-xs text-muted">A standalone keyboard app for Android, iOS and Windows. Install it from the browser; it opens without signing in and keeps working offline after the first load.</p>
              </div>
            </div>
            <Link href="/keyboard-app/" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-fg transition-colors hover:border-accent hover:text-accent">
              Open keyboard app <span aria-hidden>↗</span>
            </Link>
          </Card>
        </section>
      </main>
    </div>
  );
}
