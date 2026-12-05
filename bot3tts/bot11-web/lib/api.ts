import { clearAllTasks } from "@/lib/backgroundTasks";
import { keepJson, savedJson } from "@/lib/offlineStudy";
// Client-side helpers for talking to the (proxied) Flask backend.
//
// Every failure funnels through `toError()` so the UI reads *why* something
// failed instead of a bare "Request failed (503)":
//   · Flask unreachable (Next's middleware answers 503) → BackendOfflineError
//     carrying the middleware's own "how to start it" instructions;
//   · redirect / HTML body / HTTP 401 → AuthError (session expired);
//   · anything else → Error carrying the server's own message.

/** The Flask session is gone: the backend answered with /login or an HTML page. */
export class AuthError extends Error {}

/** The translation endpoint's per-minute limiter rejected a request. */
export class RateLimitError extends Error {
  readonly retryAfterMs?: number;

  constructor(message: string, retryAfterMs?: number) {
    super(message);
    this.name = "RateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

/** The Flask backend behind the Next proxy (see next.config.mjs) isn't reachable. */
export class BackendOfflineError extends Error {}

const SESSION_EXPIRED = "Your session has expired — please sign in again.";

function offlineHint(): string {
  if (typeof window !== "undefined" && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)) {
    return "The app server is starting up or temporarily unavailable. Please wait a moment and try again.";
  }
  return "The app server isn't running. Start it by double-clicking start-app.bat in the project root (the folder that contains app.py), wait for \"Running on http://127.0.0.1:10000\", then try again.";
}

const GENERIC_FALLBACK = "Could not complete that request — please try again.";

/** True when the failure is "the backend is down" (so the UI can show the fix). */
export function isOffline(error: unknown): error is BackendOfflineError {
  return error instanceof BackendOfflineError;
}

/** Turn any thrown value into a message that is safe to show a user. */
export function errorMessage(error: unknown, fallback = GENERIC_FALLBACK): string {
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  return fallback;
}

type Parsed = {
  status: number;
  ok: boolean;
  redirected: boolean;
  json: Record<string, unknown> | null;
  /** Body text, for the non-JSON error pages Flask/Werkzeug render (e.g. CSRF). */
  text: string | null;
  /** Retry-After header, normalised to milliseconds when it is parseable. */
  retryAfterMs?: number;
};

function retryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, Math.min(60_000, seconds * 1000));
  const when = Date.parse(header);
  if (!Number.isFinite(when)) return undefined;
  return Math.max(0, Math.min(60_000, when - Date.now()));
}

/** Read a response once: JSON when it is JSON, otherwise the body text. */
async function parse(r: Response): Promise<Parsed> {
  const isJson = (r.headers.get("content-type") || "").toLowerCase().includes("application/json");
  let json: Record<string, unknown> | null = null;
  let text: string | null = null;
  if (isJson) {
    try {
      const data: unknown = await r.json();
      if (data && typeof data === "object") json = data as Record<string, unknown>;
    } catch {
      json = null;
    }
  } else {
    try {
      text = (await r.text()).slice(0, 4000) || null;
    } catch {
      text = null;
    }
  }
  return {
    status: r.status,
    ok: r.ok,
    redirected: r.redirected,
    json,
    text,
    retryAfterMs: retryAfterMs(r.headers.get("retry-after")),
  };
}

/** Pull the sentence out of Werkzeug's `<p>…</p>` error page. */
function htmlSentence(text: string | null): string | null {
  const match = text?.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
  if (!match) return null;
  const sentence = match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return sentence || null;
}

/** The most human-readable explanation a response offers, if any. */
function messageOf(p: Parsed): string | null {
  for (const key of ["message", "error_description", "detail", "error"]) {
    const value = p.json?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return htmlSentence(p.text);
}

/** Next's middleware answers 503 with `{error:"backend_offline"}` when Flask is down. */
function isOfflineResponse(p: Parsed): boolean {
  return p.status === 503 || p.json?.error === "backend_offline";
}

function mentionsCsrf(p: Parsed): boolean {
  if (p.status !== 400 && p.status !== 403) return false;
  return /csrf|token is (invalid|missing|expired)/i.test(messageOf(p) || "");
}

/** Build the error a person should actually read from a failed response. */
function toError(p: Parsed, fallback: string): Error {
  if (isOfflineResponse(p)) {
    // Only the middleware's JSON carries the actionable "start it like this" text.
    return new BackendOfflineError((p.json && messageOf(p)) || offlineHint());
  }
  if (mentionsCsrf(p)) {
    return new Error("The security token expired — please reload the page and try again.");
  }
  if (p.status === 429) {
    return new RateLimitError(
      messageOf(p) || "You're doing that too quickly — wait a few seconds and try again.",
      p.retryAfterMs,
    );
  }
  if (p.status === 401 || p.status === 403) return new AuthError(SESSION_EXPIRED);
  if (p.json) return new Error(messageOf(p) || `${fallback} (HTTP ${p.status})`);
  if (p.status === 404) return new Error("That server feature is missing — the backend may be out of date.");
  if (p.redirected || p.status < 500) return new AuthError(SESSION_EXPIRED);
  return new Error(`${fallback} — the server answered ${p.status}.`);
}

/** fetch() that reports a dead proxy the same way a dead Flask backend is reported. */
async function safeFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new BackendOfflineError(offlineHint());
  }
}

let csrfCache: string | null = null;
let csrfPending: Promise<string> | null = null;

/**
 * Fetch a session CSRF token (Flask-WTF). Works as both a header and a form field.
 * Concurrent callers share one request, and `force` clears a stale token.
 */
export async function getCsrf(force = false): Promise<string> {
  if (force) csrfCache = null;
  if (csrfCache) return csrfCache;
  if (csrfPending) return csrfPending;

  csrfPending = (async () => {
    const p = await parse(await safeFetch("/bot11/api/csrf", { credentials: "include", cache: "no-store" }));
    if (!p.ok) throw toError(p, "Could not load the security token");
    const raw = p.json?.csrf_token;
    const token = typeof raw === "string" ? raw.trim() : "";
    if (!token) throw new Error("Could not load the security token — please reload the page.");
    csrfCache = token;
    return token;
  })();

  try {
    return await csrfPending;
  } finally {
    csrfPending = null;
  }
}

/**
 * POST with the CSRF header. A rejected token (Flask restarted, session
 * rotated under us) invalidates the cache and is retried exactly once.
 */
async function csrfPost(url: string, payload: unknown, retried = false): Promise<Response> {
  const csrf = await getCsrf();
  const r = await safeFetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
    body: JSON.stringify(payload),
  });

  if (!retried && (r.status === 400 || r.status === 403)) {
    const probe = await parse(r.clone());
    if (mentionsCsrf(probe)) {
      csrfCache = null;
      return csrfPost(url, payload, true);
    }
  }
  return r;
}

/**
 * POST a multi-part form with the CSRF header. `Content-Type` is deliberately
 * left for the browser to set so the multipart boundary is correct.
 */
async function csrfFormPost(url: string, form: FormData, retried = false): Promise<Response> {
  const csrf = await getCsrf();
  const r = await safeFetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRFToken": csrf },
    body: form,
  });

  if (!retried && (r.status === 400 || r.status === 403)) {
    const probe = await parse(r.clone());
    if (mentionsCsrf(probe)) {
      csrfCache = null;
      return csrfFormPost(url, form, true);
    }
  }
  return r;
}

export async function postJson<T = unknown>(url: string, body: unknown): Promise<T> {
  const p = await parse(await csrfPost(url, body));
  if (!p.ok || !p.json) throw toError(p, GENERIC_FALLBACK);
  return p.json as T;
}

/** POST a FormData body (file uploads) with the same CSRF handling as JSON. */
export async function postForm<T = unknown>(url: string, form: FormData): Promise<T> {
  const p = await parse(await csrfFormPost(url, form));
  if (!p.ok || !p.json) throw toError(p, GENERIC_FALLBACK);
  return p.json as T;
}

/**
 * Like postJson, but tolerates a JSON error body on 4xx responses so callers
 * can surface the server's own message (used by the currency endpoints).
 */
export async function postJsonRaw<T = unknown>(url: string, body: unknown): Promise<T> {
  const p = await parse(await csrfPost(url, body));
  if (!p.json) throw toError(p, GENERIC_FALLBACK);
  return p.json as T;
}

export async function getJson<T = unknown>(url: string): Promise<T> {
  const p = await parse(await safeFetch(url, { credentials: "include", cache: "no-store" }));
  if (!p.ok || !p.json) throw toError(p, GENERIC_FALLBACK);
  return p.json as T;
}

/** DELETE with the same CSRF handling as the POST helpers. */
async function csrfDelete(url: string, retried = false): Promise<Response> {
  const csrf = await getCsrf();
  const r = await safeFetch(url, {
    method: "DELETE",
    credentials: "include",
    headers: { "X-CSRFToken": csrf },
  });
  if (!retried && (r.status === 400 || r.status === 403)) {
    const probe = await parse(r.clone());
    if (mentionsCsrf(probe)) {
      csrfCache = null;
      return csrfDelete(url, true);
    }
  }
  return r;
}

export async function deleteJson<T = unknown>(url: string): Promise<T> {
  const p = await parse(await csrfDelete(url));
  if (!p.ok || !p.json) throw toError(p, GENERIC_FALLBACK);
  return p.json as T;
}

/** A synthesised clip: an `<audio>`-ready object URL plus the raw bytes. */
export type AudioClip = { url: string; blob: Blob; type: string };

/**
 * POST and receive raw audio (WAV).
 *
 * Returns the object URL *and* the blob so callers can play it and offer a
 * download. Remember to `URL.revokeObjectURL(clip.url)` when finished.
 */
async function audioPost(url: string, payload: unknown): Promise<AudioClip> {
  const fallback = "Audio not available for this text";
  const r = await csrfPost(url, payload);
  const ct = (r.headers.get("content-type") || "").toLowerCase();

  if (ct.startsWith("audio/") || ct.includes("octet-stream")) {
    const blob = await r.blob();
    if (blob.size > 0) {
      return { url: URL.createObjectURL(blob), blob, type: blob.type || "audio/wav" };
    }
    throw new Error(fallback);
  }

  const p = await parse(r);
  if (p.ok) throw new Error(fallback);
  throw toError(p, fallback);
}

/** Speak a single word and keep the raw audio (Study saves it for offline use). */
export async function pronounceClip(word: string): Promise<AudioClip> {
  return audioPost("/api/game/pronounce", { word });
}

/**
 * Study lists: fresh from the server when online; the copy saved inside the
 * app (Cache Storage, never a file on the device) when offline.
 */
async function studyJson<T>(url: string): Promise<T> {
  try {
    const data = await getJson<T>(url);
    void keepJson(url, data).catch(() => {});
    return data;
  } catch (error) {
    const saved = await savedJson<T>(url).catch(() => null);
    if (saved) return saved;
    throw error;
  }
}

/** Speak a single word (recorded corpus). Returns an object URL for `<audio>`. */
export async function pronounce(word: string): Promise<string> {
  return (await audioPost("/api/game/pronounce", { word })).url;
}

/**
 * Synthesise speech and keep the raw WAV too (used by the Text-to-Speech
 * studio, which plays, scrubs and downloads the clip).
 *
 * Numbers are handled by the backend's dedicated number engine
 * (`parse_and_generate_dangme_number_wav` / `generate_wav_sequence`), which is
 * accurate for every figure — integers, teens, tens, hundreds, thousands,
 * decimals and negatives.
 */
export async function ttsClip(text: string, voiceType = "adult-female", speed = 1.0): Promise<AudioClip> {
  return audioPost("/tts", { text, voiceType, speed });
}

/** Default English neural voice: warm Nigerian English female. */
export const DEFAULT_ENGLISH_VOICE = "en-NG-EzinneNeural";

export type EnglishVoice = { key: string; label: string };

/**
 * Natural English speech (edge-tts / gTTS fallback). Kept separate from the
 * Dangme corpus engine so English never goes through Dangme phonetics.
 */
export async function englishTtsClip(
  text: string,
  voice = DEFAULT_ENGLISH_VOICE,
  speed = 1.0,
): Promise<AudioClip> {
  return audioPost("/api/tts/english", { text, voice, speed });
}

export async function englishTtsVoices(): Promise<{ success: boolean; default: string; voices: EnglishVoice[] }> {
  return getJson("/api/tts/english/voices");
}

/**
 * POST to the backend TTS endpoint and receive raw audio (WAV) as an object
 * URL. Used by the Study page for word and number audio.
 */
export async function tts(text: string, voiceType = "adult-female", speed = 1.0): Promise<string> {
  return (await ttsClip(text, voiceType, speed)).url;
}

export type TranslateResult = {
  success: boolean;
  original?: string;
  translated_text?: string;
  from_language?: string;
  to_language?: string;
  method?: string;
  model?: string;
  needs_review?: boolean;
  model_fallback?: string | null;
  /** The model's own estimate (0-1) that this is its best wording; null for corpus results. */
  confidence?: number | null;
  /** Other ways to say it: more corpus forms or the model's next-best translations. */
  alternatives?: TranslationAlternative[];
  error?: string;
};

export type TranslationAlternative = {
  text: string;
  confidence: number | null;
  source: "corpus" | "model";
};

export type TranslationModel = {
  id: string;
  label: string;
  from_language?: string | null;
  to_language?: string | null;
  needs_review?: boolean;
  /** Version 2 is marked recommended when its checkpoint is installed. */
  recommended?: boolean;
};

export type TranslationModelsResponse = {
  success: boolean;
  models: TranslationModel[];
  copy: {
    selector_label: string;
    default_label: string;
    review_notice: string;
    long_text_error: string;
  };
  max_chars: number;
};

/** Model choices configured on the server; "default" is always first. */
export function translationModels() {
  return getJson<TranslationModelsResponse>("/api/translate/models");
}

/**
 * Conservative client bound for one model request.
 *
 * The V2 server allows 120 source tokens including EOS.  Worst case, a
 * tokenizer emits one token per character; 110 characters plus EOS is 111
 * tokens, so no request can exceed the server limit.  The same bound keeps the
 * default CT2 path from translating a whole passage in one request, which can
 * exhaust the 512 MB backend.  This keeps the client dependency-free.
 */
export const V2_MAX_CHARS = 110;

const ABBREVIATION_END =
  /(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Mt|vs|etc|e\.g|i\.e|No|Nos|approx|min|sec|fig|chap|vol|Inc|Ltd|Co|U\.S|a\.m|p\.m)$/i;

/** Split on real sentence boundaries; keep decimals, initials and titles whole. */
export function splitSentences(text: string): string[] {
  const value = text.trim();
  if (!value) return [];
  const sentences: string[] = [];
  const push = (piece: string) => {
    const trimmed = piece.trim();
    if (trimmed) sentences.push(trimmed);
  };

  let start = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === "\n") {
      push(value.slice(start, i + 1));
      start = i + 1;
      continue;
    }
    if (char === "!" || char === "?" || char === "…") {
      push(value.slice(start, i + 1));
      start = i + 1;
      continue;
    }
    if (char !== ".") continue;

    const before = value.slice(Math.max(0, i - 24), i);
    const next = value[i + 1] ?? "";
    // 1.75 dollars / 3.14 — the dot belongs to the number.
    if (/\d$/.test(before) && /\d/.test(next)) continue;
    // Mr. / e.g. / U.S. / J. R. R. — the dot belongs to the abbreviation.
    if (ABBREVIATION_END.test(before)) continue;
    if (/(?:^|[\s(])[A-Z]$/.test(before)) continue;
    if (/(?:[A-Z]\.)+[A-Z]$/.test(before)) continue;
    // Ellipsis written as three dots: only break after the last dot.
    if (next === ".") continue;

    push(value.slice(start, i + 1));
    start = i + 1;
  }
  push(value.slice(start));
  return sentences.length ? sentences : [value];
}

/**
 * Keep each model request to one short sentence.  Long text becomes several
 * sequential calls; the server never runs a large translation batch inline.
 */
export function splitForModel(text: string, maxChars = V2_MAX_CHARS): string[] {
  const value = text.trim();
  if (!value) return [];
  const chunks: string[] = [];
  const push = (piece: string) => {
    const trimmed = piece.trim();
    if (trimmed) chunks.push(trimmed);
  };

  for (const sentence of splitSentences(value)) {
    if (sentence.length <= maxChars) {
      push(sentence);
      continue;
    }
    let current = "";
    for (const word of sentence.split(/\s+/)) {
      if (word.length > maxChars) {
        push(current);
        current = "";
        for (let i = 0; i < word.length; i += maxChars) {
          push(word.slice(i, i + maxChars));
        }
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > maxChars) {
        push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    push(current);
  }
  return chunks.length ? chunks : [value];
}

/** `/api/translate` allows 60 requests/minute; stay just under one per second. */
const CHUNK_PACE_MS = 1050;
const CHUNK_MAX_RATE_RETRIES = 3;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Post one chunk (Default or an opt-in V2 model), pacing calls and retrying
 * only a 429.  Each retry keeps the chunks already completed, so a limiter blip
 * cannot discard a partial result.
 */
function selectedDialect(): string {
  try {
    const raw = localStorage.getItem("kwenoki.preferences.v1");
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    return typeof parsed?.dialect === "string" ? parsed.dialect : "";
  } catch { return ""; }
}

async function postChunk(chunk: string, from: string, to: string, model?: string) {
  const dialect = selectedDialect();
  const payload: { text: string; from_language: string; to_language: string; model?: string; dialect?: string } = {
    text: chunk,
    from_language: from,
    to_language: to,
  };
  if (model) payload.model = model;
  if (dialect) payload.dialect = dialect;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await postJson<TranslateResult>("/api/translate", payload);
    } catch (error) {
      if (!(error instanceof RateLimitError) || attempt >= CHUNK_MAX_RATE_RETRIES) throw error;
      const backoff = error.retryAfterMs ?? 1500 * 2 ** attempt;
      await sleep(backoff);
    }
  }
}

/**
 * Recent translations kept on this device (most recent 400 chunks), so a
 * repeated phrase answers instantly and still works offline. Only successful
 * results are kept, keyed by model, direction and exact text.
 */
const TRANSLATION_CACHE_STORE = "kwenoki.translations.v2";
const TRANSLATION_CACHE_LIMIT = 400;
let translationCache: Map<string, TranslateResult> | null = null;
/** Bumped on sign-out/sign-in: requests started before it must not save. */
let translationCacheGeneration = 0;

function cacheStore(): Map<string, TranslateResult> {
  if (translationCache) return translationCache;
  translationCache = new Map();
  if (typeof window === "undefined") return translationCache;
  try {
    const raw = window.localStorage.getItem(TRANSLATION_CACHE_STORE);
    const entries: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(entries)) {
      for (const entry of entries) {
        if (!Array.isArray(entry) || typeof entry[0] !== "string") continue;
        const value = entry[1] as Partial<TranslateResult> | null;
        // Only a successful, non-empty result counts as a cache hit.
        if (value?.success === true && typeof value.translated_text === "string" && value.translated_text.trim()) {
          translationCache.set(entry[0], value as TranslateResult);
        }
      }
    }
  } catch {
    // A corrupt or blocked store just means no cache.
  }
  return translationCache;
}

function cacheSave(key: string, value: TranslateResult) {
  const store = cacheStore();
  store.delete(key);
  store.set(key, value);
  while (store.size > TRANSLATION_CACHE_LIMIT) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
  try {
    window.localStorage.setItem(TRANSLATION_CACHE_STORE, JSON.stringify(Array.from(store.entries())));
  } catch {
    // Storage full or disabled: the in-memory copy still helps this visit.
  }
}

async function cachedChunk(chunk: string, from: string, to: string, model: string) {
  const key = `${model}|${from}|${to}|${chunk.trim()}`;
  const hit = cacheStore().get(key);
  if (hit) return hit;
  const generation = translationCacheGeneration;
  const result =
    model === "default" ? await postChunk(chunk, from, to) : await postChunk(chunk, from, to, model);
  const sameAccount = generation === translationCacheGeneration;
  if (sameAccount && result.success && !result.model_fallback && (result.translated_text ?? "").trim()) {
    cacheSave(key, result);
  }
  return result;
}

export async function translate(text: string, from: string, to: string, model?: string) {
  const selected = model?.trim() || "default";
  const chunks = splitForModel(text);
  const sendChunk = (chunk: string) => cachedChunk(chunk, from, to, selected);

  if (chunks.length <= 1) {
    return sendChunk(chunks[0] ?? text);
  }

  const results: TranslateResult[] = [];
  for (const [index, chunk] of chunks.entries()) {
    const cached = cacheStore().has(`${selected}|${from}|${to}|${chunk.trim()}`);
    if (index && !cached) await sleep(CHUNK_PACE_MS);
    const result = await sendChunk(chunk);
    if (!result.success) return result;
    results.push(result);
  }
  const fallback = results.find((result) => result.model_fallback)?.model_fallback ?? null;
  const returnedModels = Array.from(
    new Set(results.map((result) => result.model ?? "default")),
  );
  const returnedReviewFlags = Array.from(
    new Set(results.map((result) => result.needs_review === true)),
  );
  // "mixed" is the explicit result when chunks disagree; it keeps the notice on.
  const aggregateModel = returnedModels.length === 1 ? returnedModels[0] : "mixed";
  const confidences = results.map((result) => result.confidence);
  const aggregateConfidence = confidences.every((value) => typeof value === "number")
    ? Math.min(...(confidences as number[]))
    : null;
  const needsReview = returnedReviewFlags.length === 1 ? returnedReviewFlags[0] : true;
  const methods = Array.from(new Set(results.map((result) => result.method).filter(Boolean)));
  // Whole-text alternatives: swap one sentence for one of its alternatives.
  const texts = results.map((result) => result.translated_text ?? "");
  const alternatives: TranslationAlternative[] = [];
  results.forEach((result, index) => {
    for (const alt of result.alternatives ?? []) {
      const swapped = texts.map((text, i) => (i === index ? alt.text : text)).join(" ");
      const others = confidences.filter((_, i) => i !== index);
      const confidence =
        typeof alt.confidence === "number" && others.every((value) => typeof value === "number")
          ? Math.min(alt.confidence, ...(others as number[]))
          : null;
      alternatives.push({ ...alt, text: swapped, confidence });
    }
  });
  return {
    success: true,
    original: text,
    translated_text: results.map((result) => result.translated_text ?? "").join(" "),
    from_language: from,
    to_language: to,
    method: methods.join(" + ") || `neural:${selected}`,
    model: aggregateModel,
    needs_review: needsReview,
    model_fallback: fallback,
    confidence: aggregateConfidence,
    alternatives: alternatives.slice(0, 6),
  } satisfies TranslateResult;
}

export type TranslationVariant = {
  text: string;
  source: string;
  dialect?: string | null;
};

export type TranslationFeedbackInput = {
  source_text: string;
  machine_translation?: string;
  suggested_translation?: string;
  source_language: string;
  target_language: string;
  model?: string;
  dialect?: string;
  reason?: string;
  note?: string;
};

/** Known dictionary and community-approved alternatives for one phrase. */
export function translationVariants(text: string, from: string, to: string) {
  const query = `text=${encodeURIComponent(text)}&from=${encodeURIComponent(
    from,
  )}&to=${encodeURIComponent(to)}`;
  return getJson<{ success: boolean; variants: TranslationVariant[] }>(
    `/api/translate/variants?${query}`,
  );
}

/** Save a correction or alternative so it can improve the models later. */
export function translationFeedback(body: TranslationFeedbackInput) {
  return postJson<{ success: boolean; error?: string }>(
    "/api/translate/feedback",
    body,
  );
}

export type TranslationFeedbackRow = TranslationFeedbackInput & {
  id: number;
  username: string;
  status: "pending" | "approved" | "rejected";
  created_at?: string | null;
};

/** Admin only: saved suggestions and flags, newest first, one page at a time. */
export function translationFeedbackList(status = "", offset = 0, limit = 50) {
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  if (status) params.set("status", status);
  return getJson<{
    success: boolean;
    feedback: TranslationFeedbackRow[];
    has_more: boolean;
    counts: Partial<Record<TranslationFeedbackRow["status"], number>>;
  }>(`/api/translate/feedback?${params.toString()}`);
}

/** Admin only: approved suggestions appear as alternatives for everyone. */
export function reviewTranslationFeedback(id: number, status: TranslationFeedbackRow["status"]) {
  return postJson<{ success: boolean; feedback: TranslationFeedbackRow }>(
    `/api/translate/feedback/${id}/review`,
    { status },
  );
}

/* ------------------------------------------------------ Community features */

export type AppNotification = {
  id: number;
  kind: string;
  title: string;
  body?: string | null;
  href?: string | null;
  created_at?: string | null;
  read_at?: string | null;
};

export function notifications() {
  return getJson<{
    success: boolean;
    unread: number;
    notifications: AppNotification[];
  }>("/api/notifications");
}

export function markNotificationsRead(payload: { id?: number; all?: boolean }) {
  return postJson<{ success: boolean; updated: number }>(
    "/api/notifications/read",
    payload,
  );
}

export type CommunityPerson = {
  id: number;
  username: string;
  name: string;
  avatar_url?: string | null;
  is_admin?: boolean;
  unread: number;
  last_message: string;
  last_at: string | null;
  last_mine: boolean;
};

export type DirectMessage = {
  id: number;
  body: string;
  sender_id: number;
  recipient_id: number;
  mine: boolean;
  created_at?: string | null;
  read_at?: string | null;
};

export function communityPeople() {
  return getJson<{ success: boolean; people: CommunityPerson[] }>("/api/people");
}

export function conversation(username: string, afterId = 0) {
  return getJson<{
    success: boolean;
    with: { id: number; username: string; name: string; avatar_url?: string | null };
    messages: DirectMessage[];
  }>(
    `/api/messages/${encodeURIComponent(username)}?after_id=${afterId}`,
  );
}

export function sendDirectMessage(username: string, body: string) {
  return postJson<{ success: boolean; message?: DirectMessage; error?: string }>(
    `/api/messages/${encodeURIComponent(username)}`,
    { body },
  );
}

export type StoryComment = {
  id: number;
  story_id: string;
  parent_id: number | null;
  body: string;
  deleted: boolean;
  author: { username: string; name: string; avatar_url?: string | null };
  created_at?: string | null;
  can_delete: boolean;
  replies?: StoryComment[];
};

export function storyComments(storyId: string) {
  return getJson<{ success: boolean; comments: StoryComment[] }>(
    `/api/orature/${encodeURIComponent(storyId)}/comments`,
  );
}

export function addStoryComment(
  storyId: string,
  body: string,
  parentId?: number | null,
) {
  return postJson<{ success: boolean; comment?: StoryComment; error?: string }>(
    `/api/orature/${encodeURIComponent(storyId)}/comments`,
    { body, parent_id: parentId ?? null },
  );
}

export function deleteStoryComment(commentId: number) {
  return deleteJson<{ success: boolean; error?: string }>(
    `/api/orature/comments/${commentId}`,
  );
}

export type StudyMaterial = {
  id: number;
  title: string;
  description?: string | null;
  kind: string;
  original_name?: string | null;
  mime_type?: string | null;
  visibility: "public" | "developers";
  status: "pending" | "approved" | "rejected";
  review_note?: string | null;
  uploader: { username: string; name: string };
  created_at?: string | null;
  reviewed_at?: string | null;
  file_url?: string | null;
  can_open: boolean;
};

export function studyMaterials(scope: "public" | "mine" | "review" = "public", status = "pending") {
  return getJson<{ success: boolean; materials: StudyMaterial[]; is_admin: boolean }>(
    `/api/materials?scope=${encodeURIComponent(scope)}&status=${encodeURIComponent(status)}`,
  );
}

export function uploadStudyMaterial(form: FormData) {
  return postForm<{ success: boolean; material?: StudyMaterial; error?: string }>(
    "/api/materials",
    form,
  );
}

export function reviewStudyMaterial(
  id: number,
  status: "approved" | "rejected" | "pending",
  note: string,
) {
  return postJson<{ success: boolean; material?: StudyMaterial; error?: string }>(
    `/api/materials/${id}/review`,
    { status, note },
  );
}

export function deleteStudyMaterial(id: number) {
  return deleteJson<{ success: boolean; error?: string }>(`/api/materials/${id}`);
}

export type SpeechTranscription = {
  success: boolean;
  /** The English words the backend heard in the recording. */
  text?: string;
  language?: string;
  model?: string;
  error?: string;
};

/**
 * Transcribe a short English microphone recording.
 *
 * The browser records the clip with MediaRecorder, and the backend forwards it
 * to Groq Whisper. This helper stops at speech-to-text: callers send the
 * returned text through `translate()` so the trained English→Dangme model and
 * the proper-noun guard are used exactly as they are for typed input.
 */
export function transcribeAudio(audio: Blob, language = "en") {
  const type = (audio.type || "").toLowerCase();
  const extension = type.includes("ogg")
    ? "ogg"
    : type.includes("mp4")
      ? "m4a"
      : type.includes("wav")
        ? "wav"
        : "webm";
  const form = new FormData();
  form.append("audio", audio, `voice-note.${extension}`);
  form.append("language", language);
  return postForm<SpeechTranscription>("/api/speech/transcribe", form);
}

export type LookTellResult = {
  success: boolean;
  mode?: "object" | "text";
  /** English object name returned by the vision model. */
  label?: string;
  english_label?: string;
  /** The object name translated through the Dangme pipeline. */
  dangme_label?: string;
  /** Text recognised in text mode. */
  text?: string;
  english_text?: string;
  dangme_text?: string;
  translation_method?: string;
  error?: string;
};

/**
 * Identify an object, or read text, from a camera frame.
 *
 * The image is uploaded as multipart form data; the backend owns the vision and
 * translation keys so none are exposed to the browser. In text mode,
 * `translate` also asks for a Dangme version of the recognised text.
 */
export function lookTell(
  image: Blob,
  options?: { mode?: "object" | "text"; translate?: boolean },
) {
  const form = new FormData();
  form.append("image", image, "look-tell.jpg");
  if (options?.mode) form.append("mode", options.mode);
  if (options?.translate) form.append("translate", "1");
  return postForm<LookTellResult>("/api/look-tell", form);
}

export type ChatResult = {
  success: boolean;
  routed?: boolean;
  answer?: string;
  formatted_answer?: string;
  english_response?: string;
  input_language?: string;
  response_language?: string;
  input_translation_method?: string | null;
  response_translation_method?: string | null;
  translation_method?: string | null;
  original?: string;
  translated_text?: string;
  from_language?: string;
  to_language?: string;
  provider?: string;
  reason?: string;
  source?: string;
  error?: string;
};

/**
 * Ask the Dangme language chatbot (backend fallback).
 *
 * The backend translates Dangme input to English before calling the AI and
 * translates the English answer back to Dangme when requested, mirroring the
 * main app's `/api/chat` behaviour. The chat page tries Puter.js (user-pays)
 * first and only falls back to this endpoint.
 */
export function chat(
  message: string,
  inputLanguage: string,
  responseLanguage: string,
  context?: string,
) {
  return postJsonRaw<ChatResult>("/api/chat", {
    message,
    input_language: inputLanguage,
    response_language: responseLanguage,
    ...(context ? { context } : {}),
  });
}

/**
 * Translation preflight for the chat page.
 *
 * Returns `routed: false` for ordinary conversation. When the learner asks for
 * a translation, `routed: true` and the answer comes from `/api/translate`'s
 * translation service — never from the AI.
 */
export function chatRoute(
  message: string,
  inputLanguage: string,
  responseLanguage: string,
  context?: string,
) {
  return postJsonRaw<ChatResult>("/api/chat/route", {
    message,
    input_language: inputLanguage,
    response_language: responseLanguage,
    ...(context ? { context } : {}),
  });
}

export type VocabQuestion = {
  success: boolean;
  dangme: string;
  correct_answer: string;
  options: string[];
  error?: string;
};

export function vocabQuestion(difficulty = "medium") {
  return getJson<VocabQuestion>(`/api/vocab-game/question?difficulty=${difficulty}`);
}

export function vocabCheck(answer: string, correct_answer: string, dangme: string, difficulty = "medium") {
  return postJson<{ success: boolean; correct: boolean; points: number }>("/api/vocab-game/check", {
    answer,
    correct_answer,
    dangme,
    difficulty,
  });
}

/* ---------------------------------------------------------------- Picture */

export type PictureOption = { english: string; dangme: string; image_url: string };
export type PictureQuestion = {
  success: boolean;
  mode: "p2w" | "w2p";
  dangme: string;
  english: string;
  category?: string;
  category_key?: string;
  image_url?: string;
  options: string[] | PictureOption[];
  correct_index: number;
  exclude_key: string;
  error?: string;
};
export type PictureCategory = {
  key: string;
  label: string;
  dangme?: string;
  count: number;
  emoji: string;
  color: string;
  image_url: string | null;
};

export const pictureCategories = () => studyJson<{ success: boolean; categories: PictureCategory[] }>("/api/picture-game/categories");
export const pictureQuestion = async (mode: "p2w" | "w2p" = "p2w", categories = "all"): Promise<PictureQuestion> => {
  const r = await getJson<{ success: boolean; question?: PictureQuestion } & Partial<PictureQuestion>>(
    `/api/picture-game/question?mode=${mode}&categories=${encodeURIComponent(categories)}`
  );
  return (r.question ?? (r as unknown as PictureQuestion));
};
export const pictureCheck = (answer: string, question_key: string) =>
  postJson<{ success: boolean; is_correct: boolean; correct_answer: string }>("/api/picture-game/check", { answer, question_key });

/* ----------------------------------------------------------------- Number */

export type NumberQuestion = {
  success: boolean;
  number: number;
  dangme: string;
  english: string;
  prompt_display: string;
  prompt_audio_text?: string;
  prompt_audio_lang?: "dangme" | "english";
  correct_answer: string;
  options: string[];
  level: number;
  mode: string;
  instructions?: string;
  multiplier: number;
  error?: string;
};

export const numberQuestion = (mode = "visual_english_to_dangme", level = 1) =>
  getJson<NumberQuestion>(`/api/number-game/question?mode=${mode}&level=${level}`);
export const numberCheck = (answer: string, correct_answer: string, level: number, multiplier: number, mode: string) =>
  postJson<{ success: boolean; is_correct: boolean; correct_answer: string; score: number; streak: number }>(
    "/api/number-game/check",
    { answer, correct_answer, level, multiplier, mode }
  );

/* ------------------------------------------------------------------- Math */

export type MathQuestion = {
  success: boolean;
  question: string;
  correct_answer: string;
  options: string[];
  level: number;
  operation: string;
  display: string;
  answer: number;
  error?: string;
};

export const mathQuestion = (level = 1, display: "english" | "dangme" = "english") =>
  getJson<MathQuestion>(`/api/math-game/question?level=${level}&display=${display}`);
export const mathCheck = (selected: string, correct: string, level: number) =>
  postJson<{ success: boolean; is_correct: boolean; correct_answer: string; score: number; streak: number; current_level: number; level_up: boolean }>(
    "/api/math-game/check",
    { selected, correct, level }
  );

/* ----------------------------------------------------------------- Boggle */

export type BoggleBoard = { success: boolean; board: string[][]; size: number; possible_count: number; error?: string };
export const boggleGenerate = (size = 4) => postJson<BoggleBoard>("/api/boggle/generate", { size });
export const boggleCheck = (word: string) =>
  postJson<{ is_valid: boolean; score: number; reason?: string }>("/api/boggle/check", { word });

/* ----------------------------------------------------------------- Memory */

export type MemoryCard = { id: number; type: "dangme" | "english"; content: string; pair_id: number };
export type MemoryBoard = { success: boolean; cards: MemoryCard[]; total_pairs: number; total_cards: number };
export const memoryBoard = (pairs = 6) => getJson<MemoryBoard>(`/api/memory/board?pairs=${pairs}`);

export type WordMatchPair = { dangme: string; english: string; category?: string };
export type WordMatchBoard = { success: boolean; mode: string; category: string; pairs: WordMatchPair[]; categories: PictureCategory[] };
export const wordMatchBoard = (mode: "concrete" | "words" = "concrete", category = "all", pairs = 6) =>
  getJson<WordMatchBoard>(`/api/word-match/board?mode=${encodeURIComponent(mode)}&category=${encodeURIComponent(category)}&pairs=${pairs}`);

/* ---------------------------------------------------------------- Hangman */

export type HangmanQuestion = {
  success: boolean;
  word: string;
  display: string;
  hint: string;
  word_length: number;
  max_wrong: number;
  difficulty: string;
  error?: string;
};
export const hangmanQuestion = (difficulty = "medium") =>
  getJson<HangmanQuestion>(`/api/hangman/question?difficulty=${difficulty}`);
export const hangmanGuess = (word: string, guess: string, current_display: string) =>
  postJson<{ is_correct_guess: boolean; display: string }>("/api/hangman/guess", { word, guess, current_display });

export type SpellingQuestion = {
  success: boolean;
  word: string;
  english: string;
  phonics: string[];
  length: number;
  difficulty: string;
  level: number;
  hint_cost: number;
  error?: string;
};
export const spellingQuestion = (difficulty = "medium", level = 1) =>
  getJson<SpellingQuestion>(`/api/spelling/question?difficulty=${difficulty}&level=${level}`);
export const spellingCheck = (answer: string, correct_answer: string) =>
  postJson<{ is_correct: boolean; correct_answer: string }>("/api/spelling/check", { answer, correct_answer });

/* --------------------------------------------------------------- Currency */

export type CurrencyQuestion = {
  success: boolean;
  question: string;
  correct_answer: string;
  options: string[];
  level: number;
  error?: string;
};
export const currencyQuestion = (level = 1, format = "numerals") =>
  getJson<CurrencyQuestion>(`/api/currency/game/question?level=${level}&format=${format}`);
export const currencyCheck = (answer: string, correct_answer: string, level: number, format = "numerals") =>
  postJson<{ success: boolean; is_correct: boolean; correct_answer: string; score: number; streak: number; level_up: boolean }>(
    "/api/currency/game/check",
    { answer, correct_answer, level, format }
  );

/* ------------------------------------------------------------- Leaderboard */

export type LeaderRow = {
  rank: number;
  username: string;
  avatar_url?: string | null;
  total_score: number;
  plays: number;
  avg_accuracy: number;
  /** True when this player is a Student (only Students can be messaged). */
  is_student?: boolean;
  best_score: number;
  last_played: string | null;
};

export type Leaderboard = {
  success: boolean;
  overall?: LeaderRow[];
  per_game: Record<string, LeaderRow[]>;
  current_user: string;
  error?: string;
};

/** Overall standings + per-game tables (single call returns both). */
export const leaderboard = (game = "overall", limit = 50) =>
  getJson<Leaderboard>(`/api/leaderboard?game=${encodeURIComponent(game)}&limit=${limit}`);

export type UserStats = {
  success: boolean;
  username: string;
  overall: {
    total_plays: number;
    total_score: number;
    avg_accuracy: number;
    games_unlocked: number;
  };
  error?: string;
};

/** The signed-in player's own aggregate stats. */
export const myStats = () => getJson<UserStats>("/api/leaderboard/user");

export type GameSessionResult = {
  success: boolean;
  id?: number;
  level?: number;
  auto?: boolean;
  level_up?: boolean;
  promoted_to?: number | null;
  accuracy?: number;
  error?: string;
};

/**
 * Record one completed round so it feeds the leaderboard, teacher dashboard
 * and the persisted 1–5 level. Best-effort: a failure must never break
 * gameplay. Await the result when you want to show a level-up message.
 */
export function recordSession(
  game_type: string,
  score: number,
  total_questions = 1,
  correct_answers: number | null = null,
  options?: { level?: number; auto?: boolean },
): Promise<GameSessionResult> {
  const correct = correct_answers === null ? (score > 0 ? 1 : 0) : correct_answers;
  return postJson<GameSessionResult>("/api/game/session", {
    game_type,
    score: Math.max(0, Math.round(score)),
    total_questions,
    correct_answers: correct,
    ...(options?.level ? { level: options.level } : {}),
    ...(options && typeof options.auto === "boolean" ? { auto: options.auto } : {}),
  }).catch(() => ({ success: false }));
}

/* ------------------------------------------------------------- Game levels */

export type GameLevel = {
  success: boolean;
  game_type: string;
  level: number;
  auto: boolean;
  best_score?: number;
  plays?: number;
  max_level: number;
  error?: string;
};

/** The signed-in learner's saved level for one game (defaults to 1 / auto). */
export const gameLevel = (gameType: string) =>
  getJson<GameLevel>(`/api/game-level?game_type=${encodeURIComponent(gameType)}`);

/** Every saved level, keyed by game type. */
export const gameLevels = () =>
  getJson<{ success: boolean; max_level: number; levels: Record<string, { level: number; auto: boolean }> }>(
    "/api/game-levels",
  );

/** Pin a level, or set `auto: true` to let strong rounds promote the learner. */
export const setGameLevel = (gameType: string, level: number, auto = false) =>
  postJson<GameLevel>("/api/game-level", { game_type: gameType, level, auto });

/** Clear the Flask session and return to the landing page. */
export function signOut(): void {
  forgetPersonalWork();
  // GET /auth/logout proxies through to Flask's /logout, which clears the
  // session and redirects home.
  window.location.href = "/auth/logout";
}

/** Drop this browser's unfinished/finished tasks and cached translations. */
export function forgetPersonalWork(): void {
  clearAllTasks();
  translationCache = null;
  translationCacheGeneration += 1;
  try {
    window.localStorage.removeItem(TRANSLATION_CACHE_STORE);
    // Speech page history (what was typed to be spoken).
    window.localStorage.removeItem("dangme-speech-history");
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/* --------------------------------------------------------------- Session */

export type CurrentUser = {
  id: number;
  username: string;
  full_names?: string[];
  is_admin?: boolean;
  avatar_url?: string | null;
  user_type?: "student" | "general" | "professional";
  role_chosen?: boolean;
  gender?: string;
  age_range?: string;
  education_level?: string;
  school?: string;
  program?: string;
  dangme_area?: string;
  dialect?: string;
  bio?: string;
};

/** The signed-in user (throws AuthError when the session has expired). */
export const currentUser = () => getJson<CurrentUser>("/api/user");

export type ProfileInput = {
  gender?: string;
  age_range?: string;
  education_level?: string;
  school?: string;
  program?: string;
  dangme_area?: string;
  dialect?: string;
  bio?: string;
};

export type ProfileResponse = {
  success: boolean;
  profile: CurrentUser;
};

export const getProfile = () => getJson<ProfileResponse>("/api/user/profile");

export function saveProfile(body: ProfileInput) {
  return postJson<ProfileResponse>("/api/user/profile", body);
}

export type RoleResponse = {
  success: boolean;
  user_type: "student" | "general" | "professional";
  role_chosen?: boolean;
};

export const getRole = () =>
  getJson<{ user_type: "student" | "general" | "professional"; role_chosen: boolean }>(
    "/api/user/role",
  );

export const chooseRole = (user_type: "student" | "general" | "professional") =>
  postJson<RoleResponse>("/api/user/role", { user_type });

/* ----------------------------------------------------------------- Study */

export type PhoneticItem = { label: string; play: string };
export type PhoneticGroup = { onset: string; items: PhoneticItem[] };

/** Recorded syllables grouped by their onset (from the audio corpus). */
export const studyPhonetics = () =>
  getJson<{ success: boolean; groups: PhoneticGroup[]; count: number }>("/api/study/phonetics");

export type NumberWords = {
  success: boolean;
  number: string | number;
  dangme: string;
  english: string;
  error?: string;
};

/** Turn a single number (e.g. "42" or "3.14") into Dangme words. */
export const studyNumber = (value: string) =>
  getJson<NumberWords>(`/api/study/number-translate?number=${encodeURIComponent(value)}`);

export type NumberRangeRow = { number: number; dangme: string };

/** Turn a contiguous number range into Dangme words (max span 1000). */
export const studyNumberRange = (start: number, end: number) =>
  getJson<{ success: boolean; results: NumberRangeRow[]; error?: string }>(
    `/api/study/number-translate-range?start=${start}&end=${end}`
  );

/* ----------------------------------------------- Currency (study tables) */

export type CurrencyUnit = {
  name: string;
  cowries: number;
  dangme: string;
  note: string;
  category: string;
  cat_key: string;
};

export const currencyUnits = () =>
  studyJson<{
    units: CurrencyUnit[];
    categories: Record<string, string>;
    cat_colors: Record<string, string>;
  }>("/api/currency/units");

export type CurrencyConversion = {
  success?: boolean;
  result: number;
  amount: number;
  from: string;
  to: string;
  total_cowries: number;
  from_category?: string;
  to_category?: string;
  error?: string;
};

export const currencyConvert = (amount: number, from: string, to: string) =>
  postJsonRaw<CurrencyConversion>("/api/currency/convert", { amount, from, to });

export type CurrencyRow = {
  name: string;
  value: number;
  dangme: string;
  note: string;
  category?: string;
  cat_key?: string;
  strings?: number;
  cowries?: number;
};

export type CurrencyShow = {
  amount: number;
  unit: string;
  dangme_label?: string;
  total_cowries: number;
  rows: CurrencyRow[];
  string_rows: CurrencyRow[];
  summary: {
    cowries: number;
    age: number;
    meu: number;
    strings: number;
    pence: number;
    shillings: number;
    pounds: number;
  };
  error?: string;
};

/** Break an amount down into every historic unit (shells, strings, pence…). */
export const currencyShow = (amount: number, unit: string) =>
  postJsonRaw<CurrencyShow>("/api/currency/show", { amount, unit });

export type CurrencyTable = {
  units: {
    name: string;
    cowries: number;
    dangme: string;
    note: string;
    category: string;
    cat_key: string;
  }[];
  string_mults: { name: string; strings: number; cowries: number; note: string }[];
  categories: Record<string, string>;
  cat_colors: Record<string, string>;
};

export const currencyTable = () => studyJson<CurrencyTable>("/api/currency/table");

/* ------------------------------------------------- Picture nouns (study) */

export type PictureNoun = {
  dangme: string;
  english: string;
  category: string;
  category_key: string;
  category_dangme?: string;
  key: string;
  image_url: string;
};

export const pictureNouns = () =>
  studyJson<{ success: boolean; nouns: PictureNoun[] }>("/api/picture-game/nouns");

/* ------------------------------------------------------ Orature (stories) */

export type OratureMedia = {
  audio?: string;
  transcript_dangme?: string;
  transcript_english?: string;
  subtitles_dangme?: string;
  subtitles_english?: string;
};

export type OratureLanguage = "dangme" | "english";

export type TranscriptStatus = "final" | "draft" | "pending" | "missing";

export type OratureTranscript = {
  status: TranscriptStatus;
  available?: boolean;
  /** Transcript text — only returned by the single-story endpoint. */
  text?: string;
  /** Optional timed transcript (SRT) — single-story response only. */
  timed?: string;
};

/** Public story metadata; provenance lives in data/orature_provenance.json. */
export type OratureStory = {
  id: string;
  title: string;
  title_dangme?: string;
  storyteller?: string;
  tags: string[];
  moral?: string;
  media: OratureMedia;
  transcripts: Record<OratureLanguage, OratureTranscript>;
};

export type OratureStoryDetail = OratureStory;

/** The full Kenney Nyanya story collection (manifest metadata only). */
export const oratureStories = () =>
  getJson<{ success: boolean; count: number; stories: OratureStory[] }>("/api/orature/stories");

/** One story together with its transcript text. */
export const oratureStory = (id: string) =>
  getJson<{ success: boolean; story: OratureStoryDetail; error?: string }>(
    `/api/orature/story/${encodeURIComponent(id)}`,
  );

/* ============================================================ More games ==
 * Endpoints ported from the main Flask app. Every response carries
 * `success` (except the small check endpoints) so the shared quiz UI can use
 * one error path.
 */

export type OptionQuestion = {
  success: boolean;
  options: string[];
  correct_answer: string;
  error?: string;
};

const q = (value: string) => encodeURIComponent(value);

/* ------------------------------------------------------------- Scramble */

export type ScrambleQuestion = OptionQuestion & {
  scrambled: string;
  english: string;
  difficulty: string;
};
export const scrambleQuestion = (difficulty = "medium", level = 1) =>
  getJson<ScrambleQuestion>(`/api/scramble/question?difficulty=${difficulty}&level=${level}`);
export const scrambleCheck = (answer: string, correct_answer: string) =>
  postJson<{ is_correct: boolean }>("/api/scramble/check", { answer, correct_answer });

/* --------------------------------------------------------------- Typing */

export type TypingQuestion = {
  success: boolean;
  words: string[];
  total_words: number;
  difficulty: string;
  error?: string;
};
export const typingQuestion = (difficulty = "medium") =>
  getJson<TypingQuestion>(`/api/typing/question?difficulty=${difficulty}`);

/* ----------------------------------------------------------- Word ladder */

export type WordLadderQuestion = {
  success: boolean;
  start_word: string;
  target_word: string;
  start_english?: string;
  target_english?: string;
  diff_index: number;
  steps: number;
  difficulty: string;
  error?: string;
};
export const wordLadderQuestion = (difficulty = "medium") =>
  getJson<WordLadderQuestion>(`/api/wordladder/question?difficulty=${difficulty}`);
export const wordLadderCheck = (current: string, next_word: string) =>
  postJson<{ valid_step: boolean; reason?: string }>("/api/wordladder/check", { current, next_word });

/* ------------------------------------------------------------ Flashcards */

export type FlashcardQuestion = OptionQuestion & {
  prompt: string;
  direction: "dangme_to_english" | "english_to_dangme";
  word: string;
  card?: Record<string, unknown>;
};
export const flashcardQuestion = () => getJson<FlashcardQuestion>("/api/flashcard/question");
export const flashcardReview = (word: string, quality: number) =>
  postJson<{ success: boolean; next_review?: string; error?: string }>("/api/flashcard/review", {
    word,
    quality,
  });

/* --------------------------------------------------------- Time & seasons */

export type TimeQuestion = OptionQuestion & {
  question: string;
  category: string;
  difficulty: string;
  english?: string;
  dangme?: string;
  /** Counterpart for each option: English when options are Dangme, and vice versa. */
  option_translations?: Record<string, string>;
};
export const timeQuestion = (
  category = "mixed",
  difficulty = "medium",
  direction = "english_to_dangme",
) =>
  getJson<TimeQuestion>(
    `/api/time-game/question?category=${q(category)}&difficulty=${q(difficulty)}&direction=${q(direction)}`,
  );
export const timeCheck = (answer: string, correct_answer: string) =>
  postJson<{ success: boolean; is_correct: boolean; score: number; streak: number }>(
    "/api/time-game/check",
    { answer, correct_answer },
  );

/* ------------------------------------------------------- Sentence builder */

export type SentenceQuestion = {
  success: boolean;
  scrambled_words: string[];
  correct_answer: string;
  english: string;
  word_count: number;
  difficulty: string;
  /** English gloss for each Dangme word the dictionary knows; blanks omitted. */
  word_glosses?: Record<string, string>;
  error?: string;
};
export const sentenceQuestion = (difficulty = "medium") =>
  getJson<SentenceQuestion>(`/api/sentence/question?difficulty=${difficulty}`);
export const sentenceCheck = (answer: string, correct_answer: string) =>
  postJson<{ is_correct: boolean }>("/api/sentence/check", { answer, correct_answer });

/* ----------------------------------------------------------- Fill blank */

export type FillBlankQuestion = OptionQuestion & {
  sentence: string;
  missing_word: string;
  english: string;
  difficulty: string;
};
export const fillBlankQuestion = (difficulty = "medium") =>
  getJson<FillBlankQuestion>(`/api/fillblank/question?difficulty=${difficulty}`);
export const fillBlankCheck = (answer: string, correct_answer: string) =>
  postJson<{ is_correct: boolean }>("/api/fillblank/check", { answer, correct_answer });

/* -------------------------------------------------------- Minimal pairs */

export type MinimalPairsQuestion = OptionQuestion & {
  prompt_word: string;
  description: string;
  english: string;
  family_root: string;
  all_members: string[];
  difficulty: string;
};
export const minimalPairsQuestion = (difficulty = "medium", level = 1) =>
  getJson<MinimalPairsQuestion>(`/api/minimalpairs/question?difficulty=${difficulty}&level=${level}`);
export const minimalPairsCheck = (answer: string, correct_answer: string) =>
  postJson<{ is_correct: boolean }>("/api/minimalpairs/check", { answer, correct_answer });

/* --------------------------------------------------------------- Antonym */

export type AntonymQuestion = OptionQuestion & {
  prompt?: string;
  prompt_english?: string;
  correct_english?: string;
  word?: string;
  meanings?: string;
  mode: "antonym" | "homonym";
  difficulty: string;
};
export const antonymQuestion = (mode = "antonym", difficulty = "medium") =>
  getJson<AntonymQuestion>(`/api/antonym/question?mode=${q(mode)}&difficulty=${q(difficulty)}`);

/* ----------------------------------------------------------- Preposition */

export type PrepositionQuestion = OptionQuestion & {
  sentence: string;
  translation: string;
  prep_meaning: string;
  difficulty: string;
};
export const prepositionQuestion = (difficulty = "medium") =>
  getJson<PrepositionQuestion>(`/api/preposition/question?difficulty=${difficulty}`);
export const prepositionCheck = (answer: string, correct_answer: string) =>
  postJson<{ is_correct: boolean }>("/api/preposition/check", { answer, correct_answer });

/* --------------------------------------------------------- Marketplace */

export type MarketplaceOption = { text: string; is_correct?: boolean; feedback?: string };
export type MarketplaceQuestion = {
  success: boolean;
  title: string;
  context: string;
  options: MarketplaceOption[];
  correct_answer: string;
  difficulty: string;
  error?: string;
};
export const marketplaceQuestion = (difficulty = "medium") =>
  getJson<MarketplaceQuestion>(`/api/marketplace/question?difficulty=${difficulty}`);
export const marketplaceCheck = (answer: string) =>
  postJson<{ is_correct: boolean; feedback: string }>("/api/marketplace/check", { answer });

/* ------------------------------------------------------- Word families */

export type WordFamilyQuestion = OptionQuestion & {
  word: string;
  english: string;
  theme: string;
  theme_label: string;
  difficulty: string;
};
export type WordFamilyTheme = { label: string; count: number };
export const wordFamilyThemes = () =>
  getJson<{ success: boolean; themes: Record<string, WordFamilyTheme> }>(
    "/api/wordfamilies/themes",
  );
export const wordFamilyQuestion = (theme = "food", difficulty = "medium") =>
  getJson<WordFamilyQuestion>(
    `/api/wordfamilies/question?theme=${q(theme)}&difficulty=${q(difficulty)}`,
  );

/* ------------------------------------------------------------- Compound */

export type CompoundQuestion = OptionQuestion & {
  word: string;
  question: string;
  root: string;
  affix: string;
  english: string;
  root_meaning: string;
  difficulty: string;
};
export const compoundQuestion = (difficulty = "medium") =>
  getJson<CompoundQuestion>(`/api/compound/question?difficulty=${difficulty}`);

/* ---------------------------------------------------------------- Verbs */

export type VerbQuestion = OptionQuestion & {
  verb: string;
  verb_english: string;
  tense: string;
  tense_label: string;
  difficulty: string;
};
export const verbQuestion = (difficulty = "medium") =>
  getJson<VerbQuestion>(`/api/verb/question?difficulty=${difficulty}`);
export const verbCheck = (answer: string, correct_answer: string) =>
  postJson<{ is_correct: boolean }>("/api/verb/check", { answer, correct_answer });

/* ----------------------------------------------------------- Noun class */

export type NounClassQuestion = OptionQuestion & {
  word: string;
  english: string;
  plural_pattern: string;
  examples: [string, string][];
  difficulty: string;
};
export const nounClassQuestion = (difficulty = "medium") =>
  getJson<NounClassQuestion>(`/api/nounclass/question?difficulty=${difficulty}`);

/* ------------------------------------------------------------- Synonyms */

export type SynonymQuestion = OptionQuestion & { word: string; meaning?: string };
export const synonymQuestion = () => getJson<SynonymQuestion>("/api/game/synonyms/question");

/* ----------------------------------------------------------- Daily quiz */

export type DailyChallenge = {
  success: boolean;
  mode: string;
  date: string;
  hint: string;
  correct_answer: string;
  question?: string;
  sentence?: string;
  word?: string;
  english?: string;
  audio_word?: string;
  options?: string[];
  error?: string;
};
export const dailyChallenge = (mode?: string, index = 0) =>
  getJson<DailyChallenge>(
    `/api/dailychallenge?index=${index}${mode ? `&mode=${q(mode)}` : ""}`,
  );

/* ------------------------------------------------------ Crossword puzzle */

export type CrosswordWord = {
  word: string;
  row: number;
  col: number;
  direction: "across" | "down";
  clue: string;
  clue_num: number;
  length: number;
};
export type CrosswordPuzzle = {
  success: boolean;
  puzzle_id: string;
  size: number;
  grid: string[][];
  words: CrosswordWord[];
  word_count: number;
  difficulty: string;
  error?: string;
};
export const crosswordGenerate = (difficulty = "easy") =>
  postJson<CrosswordPuzzle>("/api/crossword/generate", { difficulty });
export const crosswordCheck = (puzzle_id: string, filled_grid: string[][]) =>
  postJson<{
    success: boolean;
    correct: number;
    total: number;
    score: number;
    percentage: number;
    message: string;
  }>("/api/crossword/check", { puzzle_id, filled_grid });
export const crosswordHint = (puzzle_id: string, row: number, col: number) =>
  postJson<{ success: boolean; letter?: string; word?: string; clue?: string }>(
    "/api/crossword/hint",
    { puzzle_id, row, col, type: "letter" },
  );

/* ------------------------------------------------- Pronunciation / mention */

export type MentionQuestion = { success: boolean; word: string; error?: string };
export const mentionQuestion = () => getJson<MentionQuestion>("/api/game/mention/question");
export type MentionResult = {
  success: boolean;
  is_correct: boolean;
  accuracy_score: number;
  pitch_feedback: string;
  user_pitch: number;
  ref_pitch: number;
  error?: string;
};
export const mentionCompare = (word: string, audioDataUrl: string) =>
  postJson<MentionResult>("/api/game/mention/compare", { word, audio: audioDataUrl });

/* -------------------------------------------------------- Number matching */

export type NumberRacePair = {
  pair_id: string;
  dangme: string;
  numeral: string;
};
export type NumberRaceBoard = {
  success: boolean;
  level: number;
  multiplier: number;
  pairs: NumberRacePair[];
  dangme_column: { pair_id: string; label: string }[];
  numeral_column: { pair_id: string; label: string }[];
  time_limit_seconds: number;
  error?: string;
};
export const numberMatchingRace = (level = 1, pairs = 6) =>
  getJson<NumberRaceBoard>(`/api/number-game/matching-race?level=${level}&pairs=${pairs}`);
export const numberMatchingRaceComplete = (payload: {
  level: number;
  matched: number;
  total_pairs: number;
  time_taken_seconds: number;
  multiplier: number;
}) =>
  postJson<{ success: boolean; points_earned: number; total_score: number; high_score: number }>(
    "/api/number-game/matching-race/complete",
    payload,
  );

/* ------------------------------------------------------------------ Ideas */

export type IdeaStatus = "open" | "planned" | "building" | "done" | "declined";

export type IdeaRow = {
  id: number;
  title: string;
  problem: string;
  proposal: string;
  area: string;
  area_label: string;
  kind: string;
  kind_label: string;
  status: IdeaStatus;
  team_note?: string | null;
  votes: number;
  voted: boolean;
  comments: number;
  mine: boolean;
  author: { id: number; username: string; name: string; is_admin?: boolean } | null;
  created_at?: string | null;
};

export type IdeaComment = {
  id: number;
  body: string;
  mine: boolean;
  author: { id: number; username: string; name: string; is_admin?: boolean } | null;
  created_at?: string | null;
};

export function listIdeas(status: string, area: string, sort: "top" | "new") {
  const params = new URLSearchParams({ sort });
  if (status) params.set("status", status);
  if (area) params.set("area", area);
  return getJson<{
    success: boolean;
    ideas: IdeaRow[];
    areas: Record<string, string>;
    kinds: Record<string, string>;
    is_admin: boolean;
  }>(`/api/ideas?${params.toString()}`);
}

export function createIdea(body: {
  title: string;
  problem: string;
  proposal: string;
  area: string;
  kind: string;
}) {
  return postJson<{ success: boolean; idea: IdeaRow }>("/api/ideas", body);
}

export function ideaDetail(id: number) {
  return getJson<{ success: boolean; idea: IdeaRow; comments: IdeaComment[]; is_admin: boolean }>(
    `/api/ideas/${id}`,
  );
}

export function voteIdea(id: number) {
  return postJson<{ success: boolean; idea: IdeaRow }>(`/api/ideas/${id}/vote`, {});
}

export function commentOnIdea(id: number, body: string) {
  return postJson<{ success: boolean }>(`/api/ideas/${id}/comments`, { body });
}

export function setIdeaStatus(id: number, status: IdeaStatus, note: string) {
  return postJson<{ success: boolean; idea: IdeaRow }>(`/api/ideas/${id}/status`, { status, note });
}

export function deleteIdea(id: number) {
  return deleteJson<{ success: boolean }>(`/api/ideas/${id}`);
}
