/**
 * One Web Audio equaliser for every sound the app plays.
 *
 * TTS, orature, game prompts and Study pronunciations all create their own
 * `<audio>` elements. Rather than asking every screen to opt in, the runtime
 * patches `HTMLMediaElement.play` once and routes each same-origin element
 * through a three-band shelf/peak chain. Cross-origin audio is deliberately
 * left alone: without CORS, routing it through Web Audio would silence it.
 *
 * The settings page owns the values; this module only applies them.
 */

import { currentEqualizer, PREFERENCES_EVENT, type EqualizerSettings } from "@/lib/preferences";

type Chain = {
  low: BiquadFilterNode;
  mid: BiquadFilterNode;
  high: BiquadFilterNode;
};

let context: AudioContext | null = null;
const chains = new Set<Chain>();
const attached = new WeakSet<HTMLMediaElement>();
let installed = false;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (context) return context;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    context = new Ctor();
  } catch {
    context = null;
  }
  return context;
}

function sameOrigin(src: string): boolean {
  if (!src) return true;
  try {
    const url = new URL(src, window.location.href);
    return (
      url.origin === window.location.origin ||
      url.protocol === "blob:" ||
      url.protocol === "data:"
    );
  } catch {
    return false;
  }
}

function makeFilters(ctx: AudioContext): Chain {
  const low = ctx.createBiquadFilter();
  low.type = "lowshelf";
  low.frequency.value = 180;
  const mid = ctx.createBiquadFilter();
  mid.type = "peaking";
  mid.frequency.value = 1200;
  mid.Q.value = 1.1;
  const high = ctx.createBiquadFilter();
  high.type = "highshelf";
  high.frequency.value = 4500;
  low.connect(mid);
  mid.connect(high);
  high.connect(ctx.destination);
  return { low, mid, high };
}

function makeChain(ctx: AudioContext, source: MediaElementAudioSourceNode): Chain {
  const chain = makeFilters(ctx);
  source.connect(chain.low);
  return chain;
}

function shape(chain: Chain, eq: EqualizerSettings) {
  const on = eq.enabled;
  chain.low.gain.value = on ? eq.low : 0;
  chain.mid.gain.value = on ? eq.mid : 0;
  chain.high.gain.value = on ? eq.high : 0;
}

/** Apply the saved equaliser to every sound already routed through it. */
export function applyEqualizer(eq: EqualizerSettings = currentEqualizer()) {
  for (const chain of chains) shape(chain, eq);
}

/**
 * Route one audio element through the equaliser. Safe to call repeatedly; an
 * element is only ever connected once, and failures leave the audio untouched.
 */
export function attachEqualizer(element: HTMLMediaElement) {
  if (typeof window === "undefined" || attached.has(element)) return;
  const src = element.currentSrc || element.src;
  if (!sameOrigin(src)) return;
  const ctx = audioContext();
  if (!ctx) return;
  attached.add(element);
  try {
    const source = ctx.createMediaElementSource(element);
    const chain = makeChain(ctx, source);
    chains.add(chain);
    shape(chain, currentEqualizer());
  } catch {
    // Safari can refuse a source node twice, or when the element is cross-origin.
    // In that case the element keeps playing directly.
  }
}

/** Resume the shared context from a user gesture (autoplay policies). */
export function resumeAudio(): void {
  const ctx = audioContext();
  if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
}

/** True when this browser can shape media audio at all. */
export function equalizerSupported(): boolean {
  return typeof window !== "undefined" && Boolean(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
}

/**
 * Install the one-time runtime hooks. Called from the root layout; repeated
 * calls are no-ops, including across React strict-mode double mounts.
 */
/** Fired on `window` whenever any media starts, including detached `new Audio()`. */
export const AUDIO_PLAY_EVENT = "kwenoki:audio-play";

function announcePlay() {
  try {
    window.dispatchEvent(new Event(AUDIO_PLAY_EVENT));
  } catch {
    // Never let the tip break playback.
  }
}

export function installAudioRuntime() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const proto = window.HTMLMediaElement?.prototype;
  if (proto) {
    const originalPlay = proto.play;
    proto.play = function patchedPlay(this: HTMLMediaElement) {
      attachEqualizer(this);
      resumeAudio();
      announcePlay();
      return originalPlay.call(this);
    };
  }

  // A `play` event also catches elements started by code that captured the
  // original method before this runtime loaded.
  document.addEventListener(
    "play",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLMediaElement) {
        attachEqualizer(target);
        resumeAudio();
        announcePlay();
      }
    },
    true,
  );

  window.addEventListener(PREFERENCES_EVENT, () => applyEqualizer());
}

/** A short audible check that follows the current equaliser settings. */
export function previewEqualizer(eq: EqualizerSettings = currentEqualizer()): boolean {
  const ctx = audioContext();
  if (!ctx) return false;
  resumeAudio();
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const chain = makeFilters(ctx);
    chains.add(chain);
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(440, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
    oscillator.connect(gain);
    gain.connect(chain.low);
    shape(chain, { ...eq, enabled: true });
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.72);
    oscillator.addEventListener("ended", () => chains.delete(chain));
    return true;
  } catch {
    return false;
  }
}
