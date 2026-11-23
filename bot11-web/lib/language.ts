/**
 * Client-side language help for the chat page.
 *
 * "Auto" is the default: the page detects whether the learner typed English or
 * Dangme, and replies in that same language. The backend does the same check
 * again, so API clients that omit `auto` still get consistent behaviour.
 */

export type ChatLanguage = "english" | "dangme";
export type LanguageChoice = ChatLanguage | "auto";

export function isChatLanguage(value: string): value is ChatLanguage {
  return value === "english" || value === "dangme";
}

const DANGME_MARKERS = /[áãã́ã̄āéɛɛ́ɛ̃́ɛ̄ɛ̃̄íīĩĩ́ĩ̄óōɔɔ́ɔ̃ɔ̃́ɔ̃̄úũũ̄ɔ̄]/i;

// Distinctive Dangme words only — ambiguous English lookalikes such as "do",
// "we", "la" and "nu" are deliberately excluded.
const DANGME_WORDS = new Set([
  "ngɛ",
  "kɛ",
  "nɛ",
  "lɛ",
  "sɔle",
  "tsɔɔ",
  "hã",
  "gbe",
  "tsɛ",
  "kpe",
  "fɔ",
  "nyũ",
  "tsũ",
  "mã",
  "hĩ",
  "muɔ",
  "jokuɛ",
  "nyɛmi",
  "weku",
  "huno",
  "kɔni",
  "kpakpa",
  "tsuo",
  "agbo",
  "sika",
  "nyu",
  "tso",
  "ngo",
  "hla",
  "ngma",
  "kpá",
  "gba",
  "ngmlɔ",
]);

export function detectChatLanguage(text: string): ChatLanguage {
  const value = (text || "").trim();
  if (!value) return "english";
  if (DANGME_MARKERS.test(value)) return "dangme";

  const words = value.toLocaleLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length === 0) return "english";
  const hits = words.filter((word) => DANGME_WORDS.has(word)).length;
  return hits >= 1 && hits / words.length >= 0.3 ? "dangme" : "english";
}

export function resolveInputLanguage(choice: LanguageChoice, text: string): ChatLanguage {
  return choice === "auto" ? detectChatLanguage(text) : choice;
}

export function resolveResponseLanguage(
  choice: LanguageChoice,
  effectiveInput: ChatLanguage,
): ChatLanguage {
  return choice === "auto" ? effectiveInput : choice;
}
