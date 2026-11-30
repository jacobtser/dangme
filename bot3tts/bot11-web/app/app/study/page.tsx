"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import GameShell, { SignInPrompt, Spinner } from "@/components/GameShell";
import { Badge, Button, Card, EmptyState, Loader, cn } from "@/components/ui";
import {
  AuthError,
  currencyConvert,
  currencyShow,
  currencyTable,
  currencyUnits,
  currentUser,
  errorMessage,
  pictureCategories,
  pictureNouns,
  pronounce,
  studyNumber,
  studyNumberRange,
  tts,
  type CurrencyConversion,
  type CurrencyShow,
  type CurrencyTable,
  type CurrencyUnit,
  type NumberRangeRow,
  type NumberWords,
  type PictureCategory,
  type PictureNoun,
} from "@/lib/api";
import {
  BASE_NUMS,
  CONSONANT_CLUSTER_DESC,
  CONSONANT_CLUSTERS,
  CONSONANTS,
  CONSONANT_DESC,
  EXAMPLE_BODY,
  EXAMPLE_EVERYDAY,
  EXAMPLE_VERBS,
  HUNDRED_ANCHORS,
  TEENS,
  TENS_LIST,
  THOUSAND_ANCHORS,
  VOWEL_GROUPS,
} from "@/lib/studyData";
import {
  PHONETIC_CHART,
  PHONETIC_COUNTS,
  PHONETIC_FAMILIES,
  PHONETIC_ROWS,
  familyCells,
  type PhoneticFamily,
} from "@/lib/phonetics";

/* ============================================================ Tab config --- */

type TabKey = "phonetics" | "numbering" | "examples" | "currency" | "pictures";

const TABS: { key: TabKey; label: string; emoji: string }[] = [
  { key: "phonetics", label: "Phonetics", emoji: "🔤" },
  { key: "numbering", label: "Numbering", emoji: "🔢" },
  { key: "examples", label: "Examples", emoji: "📖" },
  { key: "currency", label: "Currency", emoji: "🐚" },
  { key: "pictures", label: "Pictures", emoji: "🖼️" },
];

/* ================================================================ Audio --- */

type Speaker = {
  play: (text: string) => void;
  playing: string | null;
};

/** One shared <audio> element, fed object URLs from the backend.
 *
 * Numbers are spoken by the TTS number engine (accurate for every figure —
 * see `generate_wav_sequence`), while words use the recorded pronounce endpoint. */
function useAudio(): Speaker {
  const [playing, setPlaying] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const play = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setPlaying(clean);
    try {
      const url = /^-?\d+(?:\.\d+)?$/.test(clean) ? await tts(clean) : await pronounce(clean);
      let audio = audioRef.current;
      if (!audio) {
        audio = new Audio();
        audioRef.current = audio;
      }
      const finish = () => {
        setPlaying((cur) => (cur === clean ? null : cur));
        URL.revokeObjectURL(url);
      };
      audio.onended = finish;
      audio.onerror = finish;
      audio.src = url;
      await audio.play();
    } catch {
      setPlaying(null);
    }
  }, []);

  return { play, playing };
}

/* ============================================================== Pieces --- */

function SectionHeading({
  emoji,
  title,
  body,
}: {
  emoji?: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2 text-lg font-bold text-fg">
        {emoji && <span aria-hidden>{emoji}</span>}
        {title}
      </h2>
      {body && <p className="mt-1 text-sm text-muted">{body}</p>}
    </div>
  );
}

function Tile({
  label,
  hint,
  active,
  onClick,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  active?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 rounded-2xl border border-line bg-surface px-3 py-3 text-center transition-all duration-300 ease-[var(--ease-premium)] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
        active && "border-accent ring-2 ring-accent/30",
        className,
      )}
    >
      <span className="dialect text-xl font-bold leading-tight text-fg">{label}</span>
      {hint !== undefined && (
        <span className="text-[11px] font-medium leading-tight text-muted">{hint}</span>
      )}
    </button>
  );
}

/* ========================================================== Phonetics --- */

type OnsetFilter = "all" | "single" | "cluster";

function PhoneticsSection({ play, playing }: Speaker) {
  const [familyId, setFamilyId] = useState(PHONETIC_FAMILIES[0].id);
  const [onsetFilter, setOnsetFilter] = useState<OnsetFilter>("all");
  const [query, setQuery] = useState("");

  const family: PhoneticFamily =
    PHONETIC_FAMILIES.find((item) => item.id === familyId) ?? PHONETIC_FAMILIES[0];

  const visibleRows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return PHONETIC_ROWS.filter((row) => onsetFilter === "all" || row.group === onsetFilter)
      .map((row) => {
        const cells = familyCells(row, family);
        const matches = needle
          ? cells.reduce<Set<string>>((set, cell) => {
              if (cell.toLocaleLowerCase().includes(needle)) set.add(cell);
              return set;
            }, new Set())
          : null;
        return { row, cells, matches };
      })
      .filter((item) => !item.matches || item.matches.size > 0);
  }, [family, onsetFilter, query]);

  const syllableTotal = PHONETIC_ROWS.reduce((total, row) => total + row.cells.length, 0);
  const vowelSoundCount = VOWEL_GROUPS.reduce((total, group) => total + group.chars.length, 0);

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <SectionHeading
          emoji="🗣️"
          title="Vowels"
          body="Dangme has 7 vowel families. Tone marks and nasalisation change the sound — tap any vowel to hear it."
        />
        <div className="space-y-4">
          {VOWEL_GROUPS.map((group) => (
            <div key={group.id}>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.15em] text-accent">
                {group.title}
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-7">
                {group.chars.map((ch) => {
                  const spoken = ch.includes(" / ") ? ch.split(" / ")[0] : ch;
                  return (
                    <Tile
                      key={ch}
                      label={ch}
                      active={playing === spoken}
                      onClick={() => play(spoken)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-muted">
          These cards show the {vowelSoundCount} unique vowel sounds. The
          complete chart below shows all 48 spellings from the Layman sheet, including the
          plain and low-tone forms that are written differently but sound the same.
        </p>
      </Card>

      <Card className="p-5">
        <SectionHeading
          emoji="🔡"
          title="Consonants & onset clusters"
          body="Dangme uses 18 single consonants and 12 multi-letter onsets. Tap any one to hear it."
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
          {CONSONANTS.map((c) => (
            <Tile
              key={c}
              label={c}
              hint={CONSONANT_DESC[c] ?? ""}
              active={playing === c}
              onClick={() => play(c)}
            />
          ))}
        </div>
        <p className="mt-4 mb-2 text-xs font-bold uppercase tracking-[0.15em] text-accent">
          Multi-letter onsets
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {CONSONANT_CLUSTERS.map((c) => (
            <Tile
              key={c}
              label={c}
              hint={CONSONANT_CLUSTER_DESC[c] ?? ""}
              active={playing === c}
              onClick={() => play(c)}
            />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading
          emoji="📊"
          title="Complete syllable chart — Layman"
          body={`The full chart from Dangme Phonetics.xlsx: ${PHONETIC_COUNTS.onsets} onsets × ${PHONETIC_COUNTS.vowel_spellings} vowel spellings = ${syllableTotal.toLocaleString()} syllables. Plain and low-tone spellings share one sound.`}
        />

        <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Vowel family">
          {PHONETIC_FAMILIES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === family.id}
              onClick={() => setFamilyId(item.id)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                item.id === family.id
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
              )}
            >
              {item.label} <span className="font-medium opacity-70">({item.columns.length})</span>
            </button>
          ))}
        </div>

        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="flex items-center gap-2 text-xs font-semibold text-muted">
            Onsets
            <select
              value={onsetFilter}
              onChange={(event) => setOnsetFilter(event.target.value as OnsetFilter)}
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg focus:border-accent focus:outline-none"
            >
              <option value="all">All {PHONETIC_COUNTS.onsets}</option>
              <option value="single">Single consonants ({PHONETIC_COUNTS.single_onsets})</option>
              <option value="cluster">Multi-letter ({PHONETIC_COUNTS.cluster_onsets})</option>
            </select>
          </label>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a syllable…"
            className="w-full rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs text-fg placeholder:text-muted focus:border-accent focus:outline-none sm:max-w-[220px]"
            aria-label="Find a syllable"
          />
          <span className="text-xs text-subtle sm:ml-auto">
            {visibleRows.length} of {PHONETIC_COUNTS.onsets} onsets
            {query.trim() ? ` · ${family.label} matches` : ""}
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="min-w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 border-b border-r border-line bg-elevated px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                  Onset
                </th>
                {family.columns.map((column) => (
                  <th
                    key={column}
                    className="border-b border-line bg-elevated px-2 py-2 text-center text-sm font-bold text-fg"
                    scope="col"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ row, cells, matches }) => (
                <tr key={row.onset} className="odd:bg-surface even:bg-elevated/40">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-b border-r border-line bg-inherit px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-accent"
                  >
                    {row.onset}
                  </th>
                  {cells.map((cell, index) => {
                    const matched = matches?.has(cell) ?? false;
                    return (
                      <td key={`${row.onset}-${cell}-${index}`} className="border-b border-line p-1">
                        <button
                          type="button"
                          onClick={() => play(cell)}
                          aria-label={`Play ${cell}`}
                          className={cn(
                            "dialect grid min-h-9 w-full min-w-[3.25rem] place-items-center rounded-lg border border-transparent px-2 py-1 text-base font-bold leading-tight text-fg transition-all hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                            playing === cell && "border-accent bg-accent-soft text-accent ring-2 ring-accent/30",
                            matched && playing !== cell && "border-accent/40 bg-accent-soft/40",
                          )}
                        >
                          {cell}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td
                    colSpan={family.columns.length + 1}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    No syllables match “{query.trim()}” in the {family.label} family.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted">
          Source: <span className="font-semibold text-fg">{PHONETIC_CHART.source}</span>, sheet{" "}
          <span className="font-semibold text-fg">{PHONETIC_CHART.sheet}</span>. The{" "}
          {PHONETIC_COUNTS.vowel_spellings} spellings collapse to{" "}
          {PHONETIC_COUNTS.unique_sounds.toLocaleString()} unique recorded sounds because a plain
          vowel and its low-tone (grave) spelling are equivalent.
        </p>
      </Card>
    </div>
  );
}

/* ========================================================== Numbering --- */

function NumberLeaves({ start, play, playing }: { start: number } & Speaker) {
  const [rows, setRows] = useState<NumberRangeRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    studyNumberRange(start, start + 9)
      .then((r) => {
        if (alive) setRows(r.results ?? []);
      })
      .catch((e) => {
        if (alive) setError(e instanceof AuthError ? "Please sign in." : errorMessage(e, "Could not load numbers."));
      });
    return () => {
      alive = false;
    };
  }, [start]);

  if (error) return <p className="py-2 pl-2 text-sm text-red-500">{error}</p>;
  if (!rows)
    return (
      <div className="py-2 pl-2">
        <Loader label="Loading numbers…" size="sm" />
      </div>
    );

  return (
    <div className="grid grid-cols-1 gap-1 py-1 sm:grid-cols-2">
      {rows.map((row) => (
        <button
          key={row.number}
          type="button"
          onClick={() => play(String(row.number))}
          className={cn(
            "flex items-baseline gap-2 rounded-xl border border-transparent px-2 py-1.5 text-left transition-colors hover:border-line hover:bg-surface",
            playing === String(row.number) && "border-accent/50 bg-elevated",
          )}
        >
          <span className="w-12 shrink-0 text-right font-semibold tabular-nums text-muted">
            {row.number}
          </span>
          <span className="dialect text-fg">{row.dangme}</span>
        </button>
      ))}
    </div>
  );
}

/** A collapsible number anchor. Levels: 3 = thousands, 2 = hundreds, 1 = tens. */
function NumberBranch({
  num,
  word,
  level,
  play,
  playing,
}: { num: number; word?: string; level: number } & Speaker) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left transition-all hover:border-line-strong",
          open && "border-accent/60 bg-elevated",
        )}
      >
        <span
          aria-hidden
          className={cn("text-[10px] text-muted transition-transform", open && "rotate-90")}
        >
          ▶
        </span>
        <span className="font-semibold tabular-nums text-fg">{num.toLocaleString()}</span>
        {word && <span className="dialect text-muted">· {word}</span>}
      </button>

      {open && (
        <div className="mt-1 ml-3 border-l-2 border-line pl-2">
          {level <= 1 ? (
            <NumberLeaves start={num} play={play} playing={playing} />
          ) : (
            <div className="flex flex-col gap-1">
              {Array.from({ length: 10 }, (_, i) => num + i * Math.pow(10, level - 1)).map((n) => (
                <NumberBranch key={n} num={n} level={level - 1} play={play} playing={playing} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NumberingSection({ play, playing }: Speaker) {
  const [probe, setProbe] = useState("");
  const [probing, setProbing] = useState(false);
  const [result, setResult] = useState<NumberWords | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function lookup(e: FormEvent) {
    e.preventDefault();
    const value = probe.trim();
    if (!value) return;
    setProbing(true);
    setError(null);
    setResult(null);
    try {
      const r = await studyNumber(value);
      if (r.success === false) setError(r.error || "Could not translate that number.");
      else setResult(r);
    } catch (e) {
      setError(e instanceof AuthError ? "Please sign in." : errorMessage(e, "Could not translate that number."));
    } finally {
      setProbing(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <SectionHeading
          emoji="🔎"
          title="Look up a number"
          body="Any figure — negatives and decimals included."
        />
        <form onSubmit={lookup} className="flex flex-col gap-3 sm:flex-row">
          <input
            value={probe}
            onChange={(e) => setProbe(e.target.value)}
            inputMode="decimal"
            placeholder="e.g. 2026"
            className="w-full rounded-full border border-line bg-surface px-4 py-2.5 text-fg outline-none transition-colors focus:border-accent"
          />
          <Button type="submit" disabled={probing}>
            {probing ? "Translating…" : "Translate"}
          </Button>
        </form>
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        {result && (
          <div className="mt-4 rounded-2xl border border-line bg-elevated p-4">
            <button
              type="button"
              onClick={() => play(String(result.number))}
              className="dialect text-left text-2xl font-bold text-fg transition-colors hover:text-accent"
            >
              {result.dangme || "—"}
            </button>
            <p className="mt-1 text-sm text-muted">{result.english}</p>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeading emoji="1️⃣" title="The basics" body="One to ten." />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
          {BASE_NUMS.map((n) => (
            <Tile
              key={n.num}
              label={n.word}
              hint={n.num}
              active={playing === String(n.num)}
              onClick={() => play(String(n.num))}
            />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading emoji="🔟" title="Eleven to nineteen" body="“nyɔ̃ngmã́ kɛ …” + the unit." />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
          {TEENS.map((n) => (
            <Tile
              key={n.num}
              label={n.word}
              hint={n.num}
              active={playing === String(n.num)}
              onClick={() => play(String(n.num))}
            />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading
          emoji="🔢"
          title="Tens (20–90)"
          body="“nyĩngmí” means “tens”. Expand an anchor to hear every number in the range."
        />
        <div className="flex flex-col gap-1.5">
          {TENS_LIST.map((a) => (
            <NumberBranch
              key={a.num}
              num={a.num}
              word={a.word}
              level={1}
              play={play}
              playing={playing}
            />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading
          emoji="💯"
          title="Hundreds"
          body="“lafá” is hundred. Expand to drill down to every number."
        />
        <div className="flex flex-col gap-1.5">
          {HUNDRED_ANCHORS.map((a) => (
            <NumberBranch
              key={a.num}
              num={a.num}
              word={a.word}
              level={2}
              play={play}
              playing={playing}
            />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading
          emoji="🔠"
          title="Thousands and beyond"
          body="“akpé” is thousand. Expand to explore the whole range."
        />
        <div className="flex flex-col gap-1.5">
          {THOUSAND_ANCHORS.map((a) => (
            <NumberBranch
              key={a.num}
              num={a.num}
              word={a.word}
              level={3}
              play={play}
              playing={playing}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}

/* =========================================================== Examples --- */

function ExampleGroup({
  emoji,
  title,
  body,
  items,
  play,
  playing,
}: {
  emoji: string;
  title: string;
  body?: string;
  items: { dg: string; en: string }[];
} & Speaker) {
  return (
    <Card className="p-5">
      <SectionHeading emoji={emoji} title={title} body={body} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <button
            key={item.dg}
            type="button"
            onClick={() => play(item.dg)}
            className={cn(
              "flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-line-strong",
              playing === item.dg && "border-accent ring-2 ring-accent/30",
            )}
          >
            <span className="dialect min-w-0 flex-1 break-words text-lg font-bold text-fg">{item.dg}</span>
            <span className="min-w-0 break-words text-right text-sm text-muted">{item.en}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}

function ExamplesSection({ play, playing }: Speaker) {
  return (
    <div className="space-y-5">
      <ExampleGroup
        emoji="✍️"
        title="Common verbs"
        body="Everyday actions in Dangme."
        items={EXAMPLE_VERBS}
        play={play}
        playing={playing}
      />
      <ExampleGroup
        emoji="🏠"
        title="Everyday words"
        body="Things you meet every day."
        items={EXAMPLE_EVERYDAY}
        play={play}
        playing={playing}
      />
      <ExampleGroup
        emoji="🧍"
        title="Body & family"
        body="Words for people and the body."
        items={EXAMPLE_BODY}
        play={play}
        playing={playing}
      />
    </div>
  );
}

/* =========================================================== Currency --- */

function fmt(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function CurrencySection() {
  const [units, setUnits] = useState<CurrencyUnit[]>([]);
  const [table, setTable] = useState<CurrencyTable | null>(null);

  const [from, setFrom] = useState("cowry");
  const [to, setTo] = useState("penny");
  const [amount, setAmount] = useState("1");
  const [converting, setConverting] = useState(false);
  const [conversion, setConversion] = useState<CurrencyConversion | null>(null);
  const [convertError, setConvertError] = useState<string | null>(null);

  const [showUnit, setShowUnit] = useState("cowry");
  const [showAmount, setShowAmount] = useState("1");
  const [showing, setShowing] = useState(false);
  const [breakdown, setBreakdown] = useState<CurrencyShow | null>(null);
  const [showError, setShowError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    currencyUnits()
      .then((r) => {
        if (alive) setUnits(r.units ?? []);
      })
      .catch(() => {});
    currencyTable()
      .then((t) => {
        if (alive) setTable(t);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const options = units.length
    ? units
    : [{ name: "cowry", cowries: 1, dangme: "", note: "", category: "", cat_key: "C" }];

  async function doConvert(e: FormEvent) {
    e.preventDefault();
    setConvertError(null);
    setConversion(null);
    const n = Number(amount);
    if (!Number.isFinite(n)) {
      setConvertError("Enter a valid amount.");
      return;
    }
    setConverting(true);
    try {
      const r = await currencyConvert(n, from, to);
      if (r.error) setConvertError(r.error);
      else setConversion(r);
    } catch (e) {
      setConvertError(e instanceof AuthError ? "Please sign in." : errorMessage(e, "Could not convert that amount."));
    } finally {
      setConverting(false);
    }
  }

  async function doShow(e: FormEvent) {
    e.preventDefault();
    setShowing(true);
    setShowError(null);
    setBreakdown(null);
    try {
      const r = await currencyShow(Number(showAmount), showUnit);
      if (r.error) setShowError(r.error);
      else setBreakdown(r);
    } catch (e) {
      setShowError(e instanceof AuthError ? "Please sign in." : errorMessage(e, "Could not break down that amount."));
    } finally {
      setShowing(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <SectionHeading
          emoji="🔁"
          title="Convert"
          body="Move between cowries, historic Dangme units and colonial money."
        />
        <form onSubmit={doConvert} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
            <span className="text-xs font-semibold text-muted">Amount</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              className="rounded-xl border border-line bg-surface px-3 py-2 text-fg outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">From</span>
            <select
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-line bg-surface px-3 py-2 text-fg outline-none focus:border-accent"
            >
              {units.map((u) => (
                <option key={u.name} value={u.name}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">To</span>
            <select
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-line bg-surface px-3 py-2 text-fg outline-none focus:border-accent"
            >
              {units.map((u) => (
                <option key={u.name} value={u.name}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <div className="col-span-2 flex items-end sm:col-span-1">
            <Button type="submit" disabled={converting} className="w-full">
              {converting ? "…" : "Convert"}
            </Button>
          </div>
        </form>
        {convertError && <p className="mt-3 text-sm text-red-500">{convertError}</p>}
        {conversion && (
          <div className="mt-4 rounded-2xl border border-line bg-elevated p-4">
            <p className="text-2xl font-bold text-fg tabular-nums">
              {fmt(conversion.result)} <span className="text-base font-semibold text-muted">{conversion.to}</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              {fmt(conversion.amount)} {conversion.from} = {fmt(conversion.total_cowries)} shells
            </p>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeading
          emoji="🐚"
          title="Break an amount down"
          body="See an amount expressed in every historic unit."
        />
        <form onSubmit={doShow} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">Amount</span>
            <input
              value={showAmount}
              onChange={(e) => setShowAmount(e.target.value)}
              inputMode="decimal"
              className="rounded-xl border border-line bg-surface px-3 py-2 text-fg outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">Unit</span>
            <select
              value={showUnit}
              onChange={(e) => setShowUnit(e.target.value)}
              className="rounded-xl border border-line bg-surface px-3 py-2 text-fg outline-none focus:border-accent"
            >
              {units.map((u) => (
                <option key={u.name} value={u.name}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <div className="col-span-2 flex items-end sm:col-span-1">
            <Button type="submit" variant="secondary" disabled={showing} className="w-full">
              {showing ? "…" : "Break down"}
            </Button>
          </div>
        </form>
        {showError && <p className="mt-3 text-sm text-red-500">{showError}</p>}
        {breakdown && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">
                {fmt(breakdown.amount)} {breakdown.unit}
              </Badge>
              {breakdown.dangme_label && (
                <Badge tone="gold">
                  <span className="dialect">{breakdown.dangme_label}</span>
                </Badge>
              )}
              <Badge>{fmt(breakdown.total_cowries)} shells</Badge>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              {Object.entries(breakdown.summary).map(([key, value]) => (
                <div key={key} className="flex items-baseline justify-between gap-2 border-b border-line/60 py-1">
                  <span className="text-sm capitalize text-muted">{key}</span>
                  <span className="font-semibold tabular-nums text-fg">{fmt(value)}</span>
                </div>
              ))}
            </div>
            <div className="overflow-hidden rounded-2xl border border-line">
              <table className="w-full text-sm">
                <thead className="bg-elevated text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2">Dangme</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.rows.map((row) => (
                    <tr key={row.name} className="border-t border-line/60">
                      <td className="px-3 py-1.5 font-medium text-fg">{row.name}</td>
                      <td className="dialect px-3 py-1.5 text-muted">{row.dangme}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-fg">{fmt(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeading
          emoji="📜"
          title="Unit reference"
          body="Every unit with its value in cowrie shells."
        />
        {!table && <Loader label="Loading unit values…" size="sm" />}
        {table && (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-elevated text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Unit</th>
                  <th className="px-3 py-2">Dangme</th>
                  <th className="px-3 py-2 text-right">Shells</th>
                  <th className="px-3 py-2">Category</th>
                </tr>
              </thead>
              <tbody>
                {table.units.map((u) => (
                  <tr key={u.name} className="border-t border-line/60">
                    <td className="px-3 py-1.5 font-medium text-fg">{u.name}</td>
                    <td className="dialect px-3 py-1.5 text-muted">{u.dangme}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-fg">{u.cowries}</td>
                    <td className="px-3 py-1.5 text-muted">{u.category}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/* =========================================================== Pictures --- */

function PicturesSection({ play, playing }: Speaker) {
  const [cats, setCats] = useState<PictureCategory[]>([]);
  const [nouns, setNouns] = useState<PictureNoun[]>([]);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const swipeStart = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([pictureCategories(), pictureNouns()])
      .then(([c, n]) => {
        if (!alive) return;
        setCats(c.categories ?? []);
        setNouns(n.nouns ?? []);
        setStatus("ready");
      })
      .catch(() => {
        if (alive) setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return nouns.filter((n) => {
      if (category !== "all" && n.category_key !== category) return false;
      if (!term) return true;
      return n.dangme.toLowerCase().includes(term) || n.english.toLowerCase().includes(term);
    });
  }, [nouns, category, query]);

  const selected = selectedIndex === null ? null : filtered[selectedIndex] ?? null;

  const move = useCallback(
    (delta: number) => {
      setSelectedIndex((current) => {
        if (current === null || filtered.length === 0) return current;
        return (current + delta + filtered.length) % filtered.length;
      });
    },
    [filtered.length],
  );

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedIndex(null);
      if (event.key === "ArrowRight") move(1);
      if (event.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [selected, move]);

  if (status === "loading") return <Spinner label="Loading the picture library…" />;
  if (status === "error") {
    return <EmptyState icon="🖼️" title="Pictures are unavailable" body="Please try again in a moment." />;
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <SectionHeading
          emoji="🖼️"
          title="Picture library"
          body="Tap a picture to see it full screen. Swipe to move between pictures."
        />
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
              category === "all"
                ? "border-accent bg-accent/10 text-accent"
                : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
            )}
          >
            All
          </button>
          {cats.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCategory(c.key)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
                category === c.key
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
              )}
            >
              <span aria-hidden className="mr-1">{c.emoji}</span>
              {c.label}
              {c.dangme ? <span className="dialect ml-1 opacity-80">{c.dangme}</span> : null}
            </button>
          ))}
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Dangme or English…"
          className="w-full rounded-full border border-line bg-surface px-4 py-2.5 text-fg outline-none transition-colors focus:border-accent"
        />
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon="🔍" title="Nothing matches" body="Try another word or category." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((noun, index) => (
            <button
              key={noun.key}
              type="button"
              onClick={() => setSelectedIndex(index)}
              className={cn(
                "group overflow-hidden rounded-2xl border border-line bg-surface text-left transition-all hover:-translate-y-1 hover:border-line-strong hover:shadow-[var(--shadow-card)]",
                selected?.key === noun.key && "border-accent ring-2 ring-accent/30",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={noun.image_url}
                alt={noun.english}
                loading="lazy"
                className="h-28 w-full bg-elevated object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="px-3 py-2">
                <p className="dialect truncate text-base font-bold text-fg">{noun.dangme}</p>
                <p className="truncate text-xs text-muted">{noun.english}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.english} — ${selected.dangme}`}
          className="fixed inset-0 z-[80] flex flex-col bg-black"
          onTouchStart={(event) => {
            swipeStart.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const start = swipeStart.current;
            swipeStart.current = null;
            const end = event.changedTouches[0]?.clientX;
            if (start === null || end === undefined) return;
            if (Math.abs(end - start) > 50) move(end < start ? 1 : -1);
          }}
        >
          <div className="flex items-center justify-end gap-2 p-3">
            <button
              type="button"
              onClick={() => play(selected.dangme)}
              aria-label={`Hear ${selected.dangme}`}
              className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M11 5 6 9H3v6h3l5 4V5z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIndex(null)}
              aria-label="Close picture"
              className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-2xl leading-none text-white transition hover:bg-white/20"
            >
              ×
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selected.image_url}
              alt={selected.english}
              draggable={false}
              className="max-h-full max-w-full select-none object-contain"
            />
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous picture"
              className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:grid"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next picture"
              className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:grid"
            >
              →
            </button>
          </div>

          <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-center">
            <p className="dialect break-words text-xl font-semibold text-white sm:text-2xl">
              {selected.dangme}
            </p>
            <p className="mt-0.5 text-sm text-white/60">{selected.english}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* =============================================================== Page --- */

export default function StudyPage() {
  const [tab, setTab] = useState<TabKey>("phonetics");
  const [phase, setPhase] = useState<"loading" | "ready" | "signedout">("loading");
  const { play, playing } = useAudio();

  useEffect(() => {
    currentUser()
      .then(() => setPhase("ready"))
      .catch((e) => setPhase(e instanceof AuthError ? "signedout" : "ready"));
  }, []);

  return (
    <GameShell
      title="Study Dã́ngme"
      subtitle="Phonetics, numbers, examples, currency and pictures — the whole study desk."
      emoji="🎓"
    >
      {phase === "loading" && <Spinner label="Opening the study desk…" />}
      {phase === "signedout" && (
        <SignInPrompt message="Sign in to study Dangme — phonetics, numbers, examples, currency and pictures." />
      )}

      {phase === "ready" && (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all",
                  tab === t.key
                    ? "border-accent bg-accent/10 text-accent shadow-[var(--shadow-soft)]"
                    : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
                )}
              >
                <span aria-hidden>{t.emoji}</span>
                {t.label}
              </button>
            ))}
          </div>

          {tab === "phonetics" && <PhoneticsSection play={play} playing={playing} />}
          {tab === "numbering" && <NumberingSection play={play} playing={playing} />}
          {tab === "examples" && <ExamplesSection play={play} playing={playing} />}
          {tab === "currency" && <CurrencySection />}
          {tab === "pictures" && <PicturesSection play={play} playing={playing} />}
        </>
      )}
    </GameShell>
  );
}
