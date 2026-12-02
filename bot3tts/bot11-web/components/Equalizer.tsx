"use client";

/**
 * A three-band equaliser for all app audio.
 *
 * Values are in decibels and are applied live by `lib/audio-eq` to every
 * same-origin `<audio>` element. "Flat" is the true neutral setting (all gains
 * at 0 dB), so Reset always returns the sound to normal.
 */

import { useEffect, useState } from "react";
import { applyEqualizer, equalizerSupported, previewEqualizer } from "@/lib/audio-eq";
import {
  EQ_PRESETS,
  readPreferences,
  resetEqualizer,
  setEqualizer,
  type EqualizerPreset,
  type EqualizerSettings,
} from "@/lib/preferences";
import { cn } from "@/components/ui";

const BANDS: { key: "low" | "mid" | "high"; label: string; hint: string }[] = [
  { key: "low", label: "Low", hint: "Bass and body" },
  { key: "mid", label: "Middle", hint: "Speech clarity" },
  { key: "high", label: "High", hint: "Tone and detail" },
];

const PRESET_LABELS: { id: Exclude<EqualizerPreset, "custom">; label: string; hint: string }[] = [
  { id: "flat", label: "Flat", hint: "Neutral, no shaping" },
  { id: "speech", label: "Speech", hint: "Clear Dangme tones" },
  { id: "warm", label: "Warm", hint: "Softer, fuller voice" },
  { id: "bass", label: "Deep", hint: "More low end" },
];

const FALLBACK: EqualizerSettings = { enabled: true, preset: "speech", low: -2, mid: 4, high: 2 };

export default function Equalizer() {
  const [eq, setEq] = useState<EqualizerSettings>(FALLBACK);
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const [previewed, setPreviewed] = useState(false);

  useEffect(() => {
    setEq(readPreferences().eq);
    setSupported(equalizerSupported());
    setReady(true);
  }, []);

  function commit(next: EqualizerSettings) {
    setEq(next);
    setEqualizer(next);
    applyEqualizer(next);
  }

  function choosePreset(id: Exclude<EqualizerPreset, "custom">) {
    commit({ ...EQ_PRESETS[id] });
    setPreviewed(false);
  }

  function moveBand(key: "low" | "mid" | "high", value: number) {
    commit({ ...eq, preset: "custom", enabled: true, [key]: value });
    setPreviewed(false);
  }

  function toggle() {
    // Turning the equaliser back on keeps the chosen curve; turning it off
    // leaves the values in place so it can be switched back without re-tuning.
    commit({ ...eq, enabled: !eq.enabled });
    setPreviewed(false);
  }

  function reset() {
    const normal = resetEqualizer();
    setEq(normal.eq);
    applyEqualizer(normal.eq);
    setPreviewed(false);
  }

  function test() {
    setPreviewed(previewEqualizer(eq));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold text-fg">Sound equaliser</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Shape speech, orature and game audio for your headphones or speaker.
            Changes apply immediately.
          </p>
        </div>
        <button
          type="button"
          onClick={toggle}
          role="switch"
          aria-checked={eq.enabled}
          className={cn(
            "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors",
            eq.enabled ? "border-accent bg-accent" : "border-line bg-elevated",
          )}
        >
          <span
            className={cn(
              "absolute h-5 w-5 rounded-full bg-surface shadow-sm transition-transform",
              eq.enabled ? "translate-x-6" : "translate-x-1",
            )}
          />
          <span className="sr-only">{eq.enabled ? "Turn equaliser off" : "Turn equaliser on"}</span>
        </button>
      </div>

      {!supported ? (
        <p className="rounded-2xl border border-line bg-elevated p-3 text-sm text-muted">
          This browser does not support audio shaping. The rest of the app still
          works normally.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {PRESET_LABELS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => choosePreset(preset.id)}
            title={preset.hint}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
              eq.preset === preset.id
                ? "border-accent bg-accent/10 text-accent"
                : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
            )}
          >
            {preset.label}
          </button>
        ))}
        {eq.preset === "custom" ? (
          <span className="inline-flex items-center rounded-full border border-accent bg-accent/10 px-3.5 py-1.5 text-sm font-semibold text-accent">
            Custom
          </span>
        ) : null}
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-elevated/50 p-4">
        {BANDS.map((band) => (
          <label key={band.key} className="block">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-fg">
                {band.label} <span className="font-normal text-subtle">· {band.hint}</span>
              </span>
              <span className="text-sm font-bold tabular-nums text-accent">
                {eq[band.key] > 0 ? "+" : ""}
                {eq[band.key].toFixed(1)} dB
              </span>
            </span>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={eq[band.key]}
              onChange={(event) => moveBand(band.key, Number(event.target.value))}
              className="mt-2 w-full accent-[var(--accent)]"
              aria-label={`${band.label} gain in decibels`}
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={test}
          className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          Test sound
        </button>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
        >
          Reset to normal
        </button>
        {ready && previewed ? (
          <span role="status" className="text-xs font-medium text-kente-600">
            Test tone played.
          </span>
        ) : null}
      </div>

      <p className="text-xs leading-relaxed text-subtle">
        Tip: headset listening makes Dangme tone and vowel length easier to hear.
        The equaliser is stored on this device.
      </p>
    </div>
  );
}
