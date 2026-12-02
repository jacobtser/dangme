/**
 * Device-level preferences: preferred dialect, audio equaliser and the
 * one-time headset prompt.
 *
 * Kept in localStorage so the settings work offline and never block a page on
 * a network call. The preferred dialect is also saved to the learner's profile
 * by the settings page; this store is the fast local copy the translator reads.
 */

export type EqualizerPreset = "flat" | "speech" | "warm" | "bass" | "custom";

export type EqualizerSettings = {
  enabled: boolean;
  preset: EqualizerPreset;
  /** Gain in decibels, roughly -12 to +12. */
  low: number;
  mid: number;
  high: number;
};

export type Preferences = {
  /** One of `DIALECTS[].id`, or "" when the learner has not chosen yet. */
  dialect: string;
  eq: EqualizerSettings;
  /** The headset/tuning prompt is shown once until this is true. */
  audioPromptSeen: boolean;
};

export const PREFERENCES_KEY = "kwenoki.preferences.v1";
export const PREFERENCES_EVENT = "kwenoki:preferences";

export const EQ_PRESETS: Record<Exclude<EqualizerPreset, "custom">, EqualizerSettings> = {
  flat: { enabled: false, preset: "flat", low: 0, mid: 0, high: 0 },
  speech: { enabled: true, preset: "speech", low: -2, mid: 4, high: 2 },
  warm: { enabled: true, preset: "warm", low: 4, mid: 1, high: -2 },
  bass: { enabled: true, preset: "bass", low: 7, mid: 0, high: -1 },
};

export const DEFAULT_PREFERENCES: Preferences = {
  dialect: "",
  eq: { ...EQ_PRESETS.speech },
  audioPromptSeen: false,
};

function clamp(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(-12, Math.min(12, Math.round(number * 10) / 10));
}

function normalizeEq(value: unknown): EqualizerSettings {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<EqualizerSettings>;
  const preset: EqualizerPreset =
    raw.preset === "flat" || raw.preset === "speech" || raw.preset === "warm" || raw.preset === "bass" || raw.preset === "custom"
      ? raw.preset
      : "speech";
  const base = preset === "custom" ? DEFAULT_PREFERENCES.eq : EQ_PRESETS[preset];
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : base.enabled,
    preset,
    low: clamp(raw.low, base.low),
    mid: clamp(raw.mid, base.mid),
    high: clamp(raw.high, base.high),
  };
}

export function readPreferences(): Preferences {
  if (typeof window === "undefined") return { ...DEFAULT_PREFERENCES, eq: { ...DEFAULT_PREFERENCES.eq } };
  try {
    const raw = window.localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES, eq: { ...DEFAULT_PREFERENCES.eq } };
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      dialect: typeof parsed.dialect === "string" ? parsed.dialect : "",
      eq: normalizeEq(parsed.eq),
      audioPromptSeen: parsed.audioPromptSeen === true,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES, eq: { ...DEFAULT_PREFERENCES.eq } };
  }
}

export function writePreferences(next: Preferences): Preferences {
  const normalized: Preferences = {
    dialect: typeof next.dialect === "string" ? next.dialect : "",
    eq: normalizeEq(next.eq),
    audioPromptSeen: next.audioPromptSeen === true,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(normalized));
    } catch {
      // Storage blocked: the in-memory caller still updates for this page.
    }
    window.dispatchEvent(new CustomEvent(PREFERENCES_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function updatePreferences(patch: Partial<Preferences>): Preferences {
  return writePreferences({ ...readPreferences(), ...patch });
}

export function setEqualizer(eq: EqualizerSettings): Preferences {
  return updatePreferences({ eq });
}

export function resetEqualizer(): Preferences {
  return updatePreferences({ eq: { ...EQ_PRESETS.flat } });
}

/** Read the saved equaliser without touching storage during server rendering. */
export function currentEqualizer(): EqualizerSettings {
  return readPreferences().eq;
}
