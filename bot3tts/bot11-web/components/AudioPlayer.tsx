"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/components/ui";

export type AudioTrack = {
  src: string;
  title: string;
  subtitle?: string;
};

type PlayerApi = {
  current: AudioTrack | null;
  playing: boolean;
  play: (track: AudioTrack) => void;
  toggle: () => void;
  stop: () => void;
};

const AudioPlayerContext = createContext<PlayerApi | null>(null);

/** Access the one player that survives navigation inside the app. */
export function useAudioPlayer(): PlayerApi {
  const value = useContext(AudioPlayerContext);
  if (!value) {
    throw new Error("useAudioPlayer must be used inside AudioPlayerProvider");
  }
  return value;
}

function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * One audio element mounted in the root layout.
 *
 * Because the App Router keeps the layout mounted, orature audio continues
 * playing while the learner moves between modules. Media Session metadata lets
 * supported phones keep the story playing with the screen off or the app in the
 * background, while the mini-player stays out of the way of page content.
 */
export default function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<AudioTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => setTime(audio.currentTime);
    const onMeta = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      setPlaying(false);
      setTime(audio.duration || 0);
    };
    const onError = () =>
      setError("That audio could not play. Check your connection and try again.");

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.pause();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.src = "";
      audioRef.current = null;
    };
  }, []);

  // Keep the lock-screen controls in step with the playing element.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (!current) {
      navigator.mediaSession.metadata = null;
      return;
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.subtitle || "Kwēnɔ̄kĩ́ Orature",
      album: "Dangme stories",
    });
    navigator.mediaSession.setActionHandler("play", () => {
      void audioRef.current?.play();
    });
    navigator.mediaSession.setActionHandler("pause", () => {
      audioRef.current?.pause();
    });
    return () => {
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
    };
  }, [current]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (!duration || !Number.isFinite(duration)) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: audioRef.current?.playbackRate ?? 1,
        position: Math.min(time, duration),
      });
    } catch {
      // Some browsers reject position state for live or unbounded audio.
    }
  }, [time, duration]);

  const play = useCallback((track: AudioTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);
    if (audio.src !== new URL(track.src, window.location.href).href) {
      audio.src = track.src;
      setTime(0);
      setDuration(0);
    }
    setCurrent(track);
    void audio.play().catch(() => {
      setPlaying(false);
      setError("Tap play to start the audio.");
    });
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    setError(null);
    if (audio.paused) {
      void audio.play().catch(() => setError("Tap play to start the audio."));
    } else {
      audio.pause();
    }
  }, [current]);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setCurrent(null);
    setPlaying(false);
    setTime(0);
    setDuration(0);
    setError(null);
  }, []);

  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    audio.currentTime = value;
    setTime(value);
  };

  return (
    <AudioPlayerContext.Provider value={{ current, playing, play, toggle, stop }}>
      {children}
      {current ? <div aria-hidden className="h-24" /> : null}
      {current ? (
        <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-surface/95 shadow-[0_-10px_30px_rgba(0,0,0,0.12)] backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggle}
                aria-label={playing ? "Pause story" : "Play story"}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-clay-500 to-clay-700 text-white shadow-[var(--shadow-glow)] transition hover:-translate-y-0.5"
              >
                {playing ? (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg className="ml-0.5 h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5Z" />
                  </svg>
                )}
              </button>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-fg">{current.title}</p>
                <p className="truncate text-[11px] text-subtle">
                  {current.subtitle || "Orature"} · {clock(time)}
                  {duration ? ` / ${clock(duration)}` : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={stop}
                aria-label="Close the audio player"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-line-strong hover:text-fg"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.5}
              value={Math.min(time, duration || 0)}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label="Story position"
              className={cn(
                "h-1.5 w-full cursor-pointer appearance-none rounded-full bg-elevated accent-clay-600",
                !duration && "opacity-50",
              )}
              disabled={!duration}
            />
            {error ? <p className="text-[11px] font-semibold text-danger-500">{error}</p> : null}
          </div>
        </div>
      ) : null}
    </AudioPlayerContext.Provider>
  );
}
