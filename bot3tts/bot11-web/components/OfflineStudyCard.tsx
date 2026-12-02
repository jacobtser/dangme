"use client";

/**
 * Offline Study controls, shared by Study and Settings.
 *
 * The learner keeps the Study lists, pronunciations and (optionally) the
 * picture library inside the app's Cache Storage. Nothing is written to the
 * phone's Downloads folder, which keeps the feature private and easy to remove.
 */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { errorMessage, pictureNouns, pronounceClip, ttsClip } from "@/lib/api";
import {
  keepSound,
  offlineInfo,
  removeStudyOffline,
  saveStudyOffline,
  savedSound,
  type OfflineInfo,
} from "@/lib/offlineStudy";
import {
  BASE_NUMS,
  CONSONANTS,
  EXAMPLE_BODY,
  EXAMPLE_EVERYDAY,
  EXAMPLE_VERBS,
  TEENS,
  VOWEL_GROUPS,
} from "@/lib/studyData";

const isNumber = (text: string) => /^-?\d+(?:\.\d+)?$/.test(text);

/** A Study pronunciation: the saved copy first, otherwise the server. */
export async function studySound(text: string): Promise<Blob> {
  const kind = isNumber(text) ? "number" : "word";
  const saved = await savedSound(kind, text).catch(() => null);
  if (saved) return saved;
  const clip = kind === "number" ? await ttsClip(text) : await pronounceClip(text);
  URL.revokeObjectURL(clip.url);
  void keepSound(kind, text, clip.blob).catch(() => {});
  return clip.blob;
}

/** Everything Study pronounces outside the syllable chart. */
function studySounds(): { kind: string; text: string }[] {
  const words = [
    ...VOWEL_GROUPS.flatMap((group) => group.chars.map((ch) => (ch.includes(" / ") ? ch.split(" / ")[0] : ch))),
    ...CONSONANTS,
    ...EXAMPLE_VERBS.map((item) => item.dg),
    ...EXAMPLE_EVERYDAY.map((item) => item.dg),
    ...EXAMPLE_BODY.map((item) => item.dg),
  ];
  const numbers = [...BASE_NUMS.map((n) => String(n.num)), ...TEENS.map((n) => String(n.num))];
  return [
    ...Array.from(new Set(words)).map((text) => ({ kind: "word", text })),
    ...Array.from(new Set(numbers)).map((text) => ({ kind: "number", text })),
  ];
}

export default function OfflineStudyCard() {
  const [info, setInfo] = useState<OfflineInfo | null>(null);
  const [withPictures, setWithPictures] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = offlineInfo();
    setInfo(saved);
    if (saved && (saved.pictures || (saved.picturesSaved ?? 0) > 0)) setWithPictures(true);
  }, []);

  async function pictureUrls() {
    try {
      return (await pictureNouns()).nouns.map((noun) => noun.image_url);
    } catch {
      return [];
    }
  }

  async function save() {
    // Never start a save while the saved copy is being removed.
    if (removing) return;
    setError(null);
    setProgress({ done: 0, total: 1 });
    try {
      const saved = await saveStudyOffline({
        sounds: studySounds(),
        fetchSound: (kind, text) => studySound(text),
        pictureUrls: withPictures ? await pictureUrls() : [],
        onProgress: (done, total) => setProgress({ done, total }),
      });
      setInfo(saved);
    } catch (err) {
      setError(errorMessage(err, "Study could not be saved. Check your connection and try again."));
    } finally {
      setProgress(null);
    }
  }

  const [removing, setRemoving] = useState(false);

  async function remove() {
    if (removing || progress) return;
    setRemoving(true);
    setError(null);
    try {
      await removeStudyOffline(await pictureUrls());
      setInfo(null);
    } catch {
      setError("Could not remove all of the saved copy. Please try again.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section aria-labelledby="study-offline" className="rounded-2xl border border-line bg-surface p-4">
      <h2 id="study-offline" className="font-bold text-fg">
        Use Study without a connection
      </h2>
      {info ? (
        <p className="mt-1 text-sm text-muted">
          Saved in the app on {new Date(info.savedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}:
          lists, {info.sounds} sounds{info.pictures
            ? " and the picture library"
            : info.picturesSaved
              ? ` and ${info.picturesSaved} pictures (some did not save; press Update to try again)`
              : ""}. It opens even when you are offline.
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted">
          Keep the lists and sounds inside the app so Study works offline. Nothing is saved as a file on your phone.
        </p>
      )}
      <label className="mt-3 flex items-start gap-2 text-sm text-fg">
        <input
          type="checkbox"
          className="mt-1"
          checked={withPictures}
          onChange={(event) => setWithPictures(event.target.checked)}
          disabled={Boolean(progress)}
        />
        <span>Also keep the picture library (about 150 MB, best on Wi-Fi)</span>
      </label>
      {progress ? (
        <div className="mt-3" role="status">
          <div className="h-2 overflow-hidden rounded-full bg-elevated">
            <div className="h-full bg-accent" style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} />
          </div>
          <p className="mt-1 text-sm text-muted">
            Saving… {progress.done} of {progress.total}
          </p>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void save()}>
            {info ? "Update the saved copy" : "Save Study for offline"}
          </Button>
          {info ? (
            <Button size="sm" variant="ghost" onClick={() => void remove()} disabled={removing}>
              {removing ? "Removing…" : "Remove the saved copy"}
            </Button>
          ) : null}
        </div>
      )}
      {error ? <p className="mt-2 text-sm font-semibold text-danger-500">{error}</p> : null}
    </section>
  );
}
