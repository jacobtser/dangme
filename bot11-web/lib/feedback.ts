/**
 * Small, friendly "your work is ready" alerts.
 *
 * These bring the legacy `showToast()` behaviour into the Next.js app: when a
 * translation, a spoken clip or a generated WAV arrives, the learner gets a
 * confirmation plus a short Dangme word of encouragement. The messages are
 * deliberately short so they celebrate the result without covering it.
 */

export const TOAST_EVENT = "dangme:toast";

export type ToastTone = "success" | "info" | "error";

export type ToastPayload = {
  title: string;
  body?: string;
  /** A Dangme line shown in the accent colour. */
  dangme?: string;
  tone?: ToastTone;
  /** Small emoji or symbol shown in the leading tile. */
  icon?: string;
  /** How long the notice stays on screen, in milliseconds. */
  duration?: number;
};

type Praise = { dangme: string; english: string };

/**
 * Encouragement taken from the project's own dictionary and the legacy game
 * feedback ("E nyã tá!" is the original app's praise line). Rotating them
 * keeps repeated actions from feeling mechanical.
 */
const PRAISE: Praise[] = [
  { dangme: "E nyã tá!", english: "It is done!" },
];

let praiseIndex = 0;

function nextPraise(): Praise {
  const praise = PRAISE[praiseIndex % PRAISE.length];
  praiseIndex += 1;
  return praise;
}

/** Show one of the ready-to-use notices from anywhere in the client app. */
export function notify(input: ToastPayload | string): void {
  if (typeof window === "undefined") return;
  const detail: ToastPayload =
    typeof input === "string" ? { title: input, tone: "info" } : input;
  window.dispatchEvent(new CustomEvent<ToastPayload>(TOAST_EVENT, { detail }));
}

export function translationReady(from: string, to: string): ToastPayload {
  const praise = nextPraise();
  return {
    tone: "success",
    icon: "✅",
    title: "Translation complete!",
    body: `${from} → ${to} is ready. ${praise.english}`,
    dangme: praise.dangme,
    duration: 5200,
  };
}

export function audioReady(language: string, title = "Audio ready!"): ToastPayload {
  const praise = nextPraise();
  return {
    tone: "success",
    icon: "🔊",
    title,
    body: `${language} audio is ready. Press play, listen once, then say it out loud.`,
    dangme: praise.dangme,
    duration: 5200,
  };
}

export function speechReady(voiceLabel: string): ToastPayload {
  const praise = nextPraise();
  return {
    tone: "success",
    icon: "🎙️",
    title: "Speech generated successfully!",
    body: `${voiceLabel} is ready — replay it or download the WAV.`,
    dangme: praise.dangme,
    duration: 5600,
  };
}

export function chatReady(): ToastPayload {
  const praise = nextPraise();
  return {
    tone: "success",
    icon: "💬",
    title: "Reply ready!",
    body: "Read it once, then try saying it in Dangme.",
    dangme: praise.dangme,
    duration: 4200,
  };
}

export function copyReady(label = "Text"): ToastPayload {
  return {
    tone: "info",
    icon: "📋",
    title: "Copied!",
    body: `${label} is on your clipboard.`,
    duration: 3200,
  };
}

export function downloadReady(): ToastPayload {
  return {
    tone: "success",
    icon: "⬇️",
    title: "Download started",
    body: "Your WAV is on its way. Keep it for practice offline.",
    duration: 3800,
  };
}
