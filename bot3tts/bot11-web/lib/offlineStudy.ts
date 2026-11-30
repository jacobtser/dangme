/**
 * Study, kept inside the app for offline use.
 *
 * Everything is stored in the browser's Cache Storage for this site: it is
 * not a file on the phone, it cannot be opened from a file manager or shared,
 * and it is removed with the site's data. The service worker (production)
 * serves the saved pages and pictures; this module serves saved lists and
 * sounds.
 */

export const STUDY_CACHE = "kwenoki-study-v2";
/** Pictures go where the service worker already looks for images. */
export const MEDIA_CACHE = "dangme-media-v2";
const INFO_KEY = "kwenoki.study.offline";

/** Study lists that are safe to keep (no personal data). */
export const STUDY_DATA_URLS = [
  "/api/picture-game/categories",
  "/api/picture-game/nouns",
  "/api/currency/units",
  "/api/currency/table",
];

export type OfflineInfo = { savedAt: string; pictures: boolean; sounds: number; picturesSaved?: number };

function cachesAvailable() {
  return typeof window !== "undefined" && "caches" in window;
}

export function offlineInfo(): OfflineInfo | null {
  try {
    const raw = window.localStorage.getItem(INFO_KEY);
    return raw ? (JSON.parse(raw) as OfflineInfo) : null;
  } catch {
    return null;
  }
}

/** A saved copy of a study list, used when the network is unavailable. */
export async function savedJson<T>(url: string): Promise<T | null> {
  if (!cachesAvailable()) return null;
  const hit = await (await caches.open(STUDY_CACHE)).match(url);
  return hit ? ((await hit.json()) as T) : null;
}

export async function keepJson(url: string, data: unknown) {
  if (!cachesAvailable()) return;
  const cache = await caches.open(STUDY_CACHE);
  await cache.put(
    url,
    new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } }),
  );
}

function soundKey(kind: string, text: string) {
  return `/__study-sound/${kind}/${encodeURIComponent(text.normalize("NFC"))}`;
}

/** A saved pronunciation, or null. */
export async function savedSound(kind: string, text: string): Promise<Blob | null> {
  if (!cachesAvailable()) return null;
  const hit = await (await caches.open(STUDY_CACHE)).match(soundKey(kind, text));
  return hit ? hit.blob() : null;
}

export async function keepSound(kind: string, text: string, blob: Blob) {
  if (!cachesAvailable() || !blob.size) return;
  const cache = await caches.open(STUDY_CACHE);
  await cache.put(soundKey(kind, text), new Response(blob, { headers: { "Content-Type": blob.type || "audio/wav" } }));
}

/**
 * Save Study for offline use. `sounds` are fetched through `fetchSound` (the
 * app's normal pronunciation calls) one at a time, gently, so the free server
 * is not flooded.
 */
export async function saveStudyOffline({
  sounds,
  fetchSound,
  pictureUrls,
  onProgress,
}: {
  sounds: { kind: string; text: string }[];
  fetchSound: (kind: string, text: string) => Promise<Blob>;
  pictureUrls: string[];
  onProgress: (done: number, total: number) => void;
}): Promise<OfflineInfo> {
  if (!cachesAvailable()) throw new Error("This browser cannot keep Study for offline use.");
  const total = STUDY_DATA_URLS.length + sounds.length + pictureUrls.length;
  let done = 0;
  const tick = () => onProgress(++done, total);

  for (const url of STUDY_DATA_URLS) {
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) throw new Error("Study could not be saved. Check your connection and try again.");
    await keepJson(url, await response.json());
    tick();
  }

  let savedSounds = 0;
  for (const sound of sounds) {
    if (!(await savedSound(sound.kind, sound.text))) {
      try {
        await keepSound(sound.kind, sound.text, await fetchSound(sound.kind, sound.text));
        savedSounds += 1;
      } catch {
        // A missing recording is skipped; the rest still saves.
      }
    } else {
      savedSounds += 1;
    }
    tick();
  }

  let savedPictures = 0;
  if (pictureUrls.length) {
    const media = await caches.open(MEDIA_CACHE);
    // Four at a time keeps a phone responsive.
    for (let i = 0; i < pictureUrls.length; i += 4) {
      await Promise.all(
        pictureUrls.slice(i, i + 4).map(async (url) => {
          try {
            if (await media.match(url)) {
              savedPictures += 1;
            } else {
              const response = await fetch(url);
              if (response.ok) {
                await media.put(url, response);
                savedPictures += 1;
              }
            }
          } catch {
            // Skip a picture that fails; the rest still saves.
          }
          tick();
        }),
      );
    }
  }

  const info: OfflineInfo = {
    savedAt: new Date().toISOString(),
    // Only call the library saved when (nearly) every picture made it.
    pictures: pictureUrls.length > 0 && savedPictures >= pictureUrls.length * 0.95,
    picturesSaved: savedPictures,
    sounds: savedSounds,
  };
  window.localStorage.setItem(INFO_KEY, JSON.stringify(info));
  return info;
}

export async function removeStudyOffline(pictureUrls: string[]) {
  if (cachesAvailable()) {
    await caches.delete(STUDY_CACHE);
    const media = await caches.open(MEDIA_CACHE);
    await Promise.all(pictureUrls.map((url) => media.delete(url)));
  }
  window.localStorage.removeItem(INFO_KEY);
}
