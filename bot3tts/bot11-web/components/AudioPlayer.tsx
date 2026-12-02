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
import Link from "next/link";
import { cn } from "@/components/ui";

export type AudioTrack = {
  src: string;
  title: string;
  subtitle?: string;
};

type PlayerApi = {
  current: AudioTrack | null;
  playing: boolean;
  time: number;
  duration: number;
  rate: number;
  hasPrevious: boolean;
  hasNext: boolean;
  /** Play `track`; `queue` (optional) is the list Previous/Next move through. */
  play: (track: AudioTrack, queue?: AudioTrack[]) => void;
  toggle: () => void;
  stop: () => void;
  seek: (seconds: number) => void;
  skip: (deltaSeconds: number) => void;
  previous: () => void;
  next: () => void;
  setRate: (rate: number) => void;
};

const AudioPlayerContext = createContext<PlayerApi | null>(null);
const RATES = [0.75, 1, 1.25, 1.5];
const SKIP_SECONDS = 10;

/** Access the one player that survives navigation inside the app. */
export function useAudioPlayer(): PlayerApi {
  const value = useContext(AudioPlayerContext);
  if (!value) {
    throw new Error("useAudioPlayer must be used inside AudioPlayerProvider");
  }
  return value;
}

export function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
}

const ICON = "h-5 w-5";

function IconButton({
  label,
  onClick,
  disabled,
  children,
  primary,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "grid shrink-0 place-items-center rounded-full transition-colors disabled:opacity-35",
        primary
          ? "h-11 w-11 bg-accent text-on-accent hover:bg-accent-strong"
          : "h-10 w-10 text-fg hover:bg-elevated",
      )}
    >
      {children}
    </button>
  );
}

const BackIcon = () => (
  <svg className={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);
const ForwardIcon = () => (
  <svg className={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);
const PlayPauseIcon = ({ playing }: { playing: boolean }) =>
  playing ? (
    <svg className={ICON} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  ) : (
    <svg className={cn(ICON, "ml-0.5")} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5Z" />
    </svg>
  );

/**
 * Play controls shared by the mini player and the story page: previous story,
 * back 10 s, play/pause, forward 10 s, next story, a seek bar and speed.
 */
export function PlayerControls() {
  const p = useAudioPlayer();
  if (!p.current) return null;
  return (
    <div className="w-full">
      <div className="flex items-center justify-center gap-1 sm:gap-2">
        <IconButton label="Previous story" onClick={p.previous} disabled={!p.hasPrevious}>
          <svg className={ICON} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M6 5h2v14H6zM20 5.5v13a1 1 0 0 1-1.5.86L9 13.86a1 1 0 0 1 0-1.72l9.5-5.5A1 1 0 0 1 20 5.5Z" />
          </svg>
        </IconButton>
        <IconButton label={`Back ${SKIP_SECONDS} seconds`} onClick={() => p.skip(-SKIP_SECONDS)}>
          <BackIcon />
        </IconButton>
        <IconButton label={p.playing ? "Pause" : "Play"} onClick={p.toggle} primary>
          <PlayPauseIcon playing={p.playing} />
        </IconButton>
        <IconButton label={`Forward ${SKIP_SECONDS} seconds`} onClick={() => p.skip(SKIP_SECONDS)}>
          <ForwardIcon />
        </IconButton>
        <IconButton label="Next story" onClick={p.next} disabled={!p.hasNext}>
          <svg className={ICON} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M16 5h2v14h-2zM4 5.5v13a1 1 0 0 0 1.5.86L15 13.86a1 1 0 0 0 0-1.72L5.5 6.64A1 1 0 0 0 4 5.5Z" />
          </svg>
        </IconButton>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span className="w-10 text-right text-xs tabular-nums text-muted">{clock(p.time)}</span>
        <input
          type="range"
          min={0}
          max={p.duration || 0}
          step={0.5}
          value={Math.min(p.time, p.duration || 0)}
          onChange={(event) => p.seek(Number(event.target.value))}
          aria-label="Position in the story"
          disabled={!p.duration}
          className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
        />
        <span className="w-10 text-xs tabular-nums text-muted">{clock(p.duration)}</span>
        <button
          type="button"
          onClick={() => p.setRate(RATES[(RATES.indexOf(p.rate) + 1) % RATES.length])}
          aria-label={`Playback speed ${p.rate} times. Change speed`}
          className="w-12 shrink-0 rounded-lg border border-line px-1.5 py-1 text-xs font-bold text-fg hover:border-accent"
        >
          {p.rate}×
        </button>
      </div>
    </div>
  );
}

/**
 * One audio element mounted in the root layout.
 *
 * Because the App Router keeps the layout mounted, story audio continues
 * playing while the learner moves between modules. Media Session handlers
 * give phones lock-screen play, pause, seek and next/previous controls.
 */
export default function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<AudioTrack | null>(null);
  const [queue, setQueue] = useState<AudioTrack[]>([]);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRateState] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const position = current ? queue.findIndex((t) => t.src === current.src) : -1;
  const hasPrevious = position > 0;
  const hasNext = position >= 0 && position < queue.length - 1;

  const load = useCallback((track: AudioTrack) => {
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

  const play = useCallback(
    (track: AudioTrack, nextQueue?: AudioTrack[]) => {
      if (nextQueue && nextQueue.length) setQueue(nextQueue);
      else setQueue((existing) => (existing.some((t) => t.src === track.src) ? existing : [track]));
      load(track);
    },
    [load],
  );

  const move = useCallback(
    (delta: number) => {
      if (position < 0) return;
      const target = queue[position + delta];
      if (target) load(target);
    },
    [position, queue, load],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    setError(null);
    if (audio.paused) void audio.play().catch(() => setError("Tap play to start the audio."));
    else audio.pause();
  }, [current]);

  const seek = useCallback((value: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    const next = Math.max(0, Math.min(value, audio.duration));
    audio.currentTime = next;
    setTime(next);
  }, []);

  const skip = useCallback(
    (delta: number) => {
      const audio = audioRef.current;
      if (audio) seek(audio.currentTime + delta);
    },
    [seek],
  );

  const setRate = useCallback((value: number) => {
    const audio = audioRef.current;
    if (audio) {
      // A new story resets playbackRate to defaultPlaybackRate on load, so set
      // both: the chosen speed carries on to the next story.
      audio.defaultPlaybackRate = value;
      audio.playbackRate = value;
    }
    setRateState(value);
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setCurrent(null);
    setQueue([]);
    setPlaying(false);
    setTime(0);
    setDuration(0);
    setError(null);
    setExpanded(false);
  }, []);

  // The one audio element, created once.
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => setTime(audio.currentTime);
    const onMeta = () => setDuration(audio.duration || 0);
    const onError = () => setError("That audio could not play. Check your connection and try again.");
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("error", onError);
    return () => {
      audio.pause();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("error", onError);
      audio.src = "";
      audioRef.current = null;
    };
  }, []);

  // When a story ends, the next one in the list starts.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => {
      setPlaying(false);
      if (hasNext) move(1);
    };
    audio.addEventListener("ended", onEnded);
    return () => audio.removeEventListener("ended", onEnded);
  }, [hasNext, move]);

  // Lock-screen and headset controls.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    if (!current) {
      session.metadata = null;
      return;
    }
    session.metadata = new MediaMetadata({
      title: current.title,
      artist: current.subtitle || "Kwēnɔ̄kĩ́ Orature",
      album: "Dangme stories",
      artwork: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
    });
    const handlers: [MediaSessionAction, MediaSessionActionHandler | null][] = [
      ["play", () => void audioRef.current?.play()],
      ["pause", () => audioRef.current?.pause()],
      ["seekbackward", (d) => skip(-(d.seekOffset || SKIP_SECONDS))],
      ["seekforward", (d) => skip(d.seekOffset || SKIP_SECONDS)],
      ["seekto", (d) => {
        if (typeof d.seekTime === "number") seek(d.seekTime);
      }],
      ["previoustrack", hasPrevious ? () => move(-1) : null],
      ["nexttrack", hasNext ? () => move(1) : null],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Some browsers do not support every action.
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          // ignore
        }
      }
    };
  }, [current, hasNext, hasPrevious, move, seek, skip]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (!duration || !Number.isFinite(duration)) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: rate,
        position: Math.min(time, duration),
      });
    } catch {
      // Some browsers reject position state for live or unbounded audio.
    }
  }, [time, duration, rate]);

  const api: PlayerApi = {
    current,
    playing,
    time,
    duration,
    rate,
    hasPrevious,
    hasNext,
    play,
    toggle,
    stop,
    seek,
    skip,
    previous: () => move(-1),
    next: () => move(1),
    setRate,
  };

  return (
    <AudioPlayerContext.Provider value={api}>
      {children}
      {current ? <div aria-hidden className={expanded ? "h-44" : "h-20"} /> : null}
      {current ? (
        <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-surface shadow-[var(--shadow-float)]">
          <div className="mx-auto max-w-3xl px-3 py-2 sm:px-6">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
                aria-label={expanded ? "Show fewer controls" : "Show all controls"}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block truncate text-sm font-bold text-fg">{current.title}</span>
                <span className="block truncate text-xs text-muted">
                  {current.subtitle || "Orature"} · {clock(time)}
                  {duration ? ` / ${clock(duration)}` : ""}
                </span>
              </button>
              {!expanded ? (
                <>
                  <IconButton label={`Back ${SKIP_SECONDS} seconds`} onClick={() => skip(-SKIP_SECONDS)}>
                    <BackIcon />
                  </IconButton>
                  <IconButton label={playing ? "Pause" : "Play"} onClick={toggle} primary>
                    <PlayPauseIcon playing={playing} />
                  </IconButton>
                  <IconButton label={`Forward ${SKIP_SECONDS} seconds`} onClick={() => skip(SKIP_SECONDS)}>
                    <ForwardIcon />
                  </IconButton>
                </>
              ) : null}
              <IconButton label="Close the audio player" onClick={stop}>
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </IconButton>
            </div>
            {expanded ? (
              <div className="pb-1 pt-2">
                <PlayerControls />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                  <p className="text-[11px] leading-relaxed text-subtle">
                    Headphones make Dangme tones easier to hear.
                  </p>
                  <Link
                    href="/app/settings#audio"
                    className="text-xs font-semibold text-accent hover:underline"
                  >
                    Tune or reset the sound →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-elevated" aria-hidden>
                <div className="h-full bg-accent" style={{ width: duration ? `${(time / duration) * 100}%` : "0%" }} />
              </div>
            )}
            {error ? <p className="text-xs font-semibold text-danger-500">{error}</p> : null}
          </div>
        </div>
      ) : null}
    </AudioPlayerContext.Provider>
  );
}
