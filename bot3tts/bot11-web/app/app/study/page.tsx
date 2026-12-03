"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import GameShell, { SignInPrompt, Spinner } from "@/components/GameShell";
import { Badge, Button, Card, EmptyState, Loader, cn } from "@/components/ui";
import OfflineStudyCard, { studySound } from "@/components/OfflineStudyCard";
import CurrencyHistory from "@/components/CurrencyHistory";
import {
  AuthError,
  currencyConvert,
  currencyShow,
  currencyTable,
  currencyUnits,
  currentUser,
  getJson,
  errorMessage,
  pictureCategories,
  pictureNouns,
  studyNumber,
  studyNumberRange,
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
import { SYLLABUS_LEVELS, SYLLABUS_NOTICE } from "@/lib/syllabusData";
import syllabusDetails from "@/lib/syllabusDetails.json";
import { canAccess, type Capability } from "@/lib/roles";

/* ============================================================ Tab config --- */

type TabKey = "phonetics" | "numbering" | "examples" | "currency" | "pictures" | "syllabus";

const TABS: { key: TabKey; label: string; emoji: string; img: string; desc: string }[] = [
  { key: "phonetics", label: "Phonetics", emoji: "🔤", img: "/study/modules/phonetics.svg", desc: "Sounds, letters, and tone marks" },
  { key: "numbering", label: "Numbering", emoji: "🔢", img: "/study/modules/numbers.svg", desc: "Count, read, and hear numbers" },
  { key: "examples", label: "Examples", emoji: "📖", img: "/study/modules/examples.svg", desc: "Everyday words and sentences" },
  { key: "currency", label: "Currency", emoji: "🐚", img: "/study/modules/currency.svg", desc: "Cowries, cedis, and money history" },
  { key: "pictures", label: "Pictures", emoji: "🖼️", img: "/study/modules/pictures.svg", desc: "Learn words with images" },
  { key: "syllabus", label: "Syllabi", emoji: "📚", img: "/study/modules/syllabus.svg", desc: "Class modules, teachers, and resources" },
];

/* ================================================================ Audio --- */

/* The shared player in components/OfflineStudyCard owns studySound so the
   Settings page can save the same pronunciations for offline use. */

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
      const url = URL.createObjectURL(await studySound(clean));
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
  title,
  body,
}: {
  emoji?: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="text-xl font-bold text-fg">{title}</h2>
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
        "flex flex-col items-center justify-center gap-0.5 rounded-2xl border border-line bg-surface px-3 py-3 text-center transition-all duration-300 ease-[var(--ease-premium)] hover:border-line-strong hover: focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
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
              <p className="mb-2 text-xs font-bold text-accent">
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
          These cards show the {vowelSoundCount} different vowel sounds. The chart below shows
          all 48 spellings, including plain and low-tone forms that are written differently but
          sound the same.
        </p>
      </Card>

      <Card className="p-5">
        <SectionHeading
          title="Consonants"
          body="Dangme uses 18 single consonants. Tap any one to hear it."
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
        <h3 className="mb-1 mt-5 font-bold text-fg">Letter combinations</h3>
        <p className="mb-2 text-sm text-muted">
          These letters are written together at the start of a syllable, as in the chart below.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {CONSONANT_CLUSTERS.map((c) => (
            <div key={c} className="rounded-xl border border-line bg-elevated px-3 py-2">
              <span className="dialect block text-xl font-bold text-fg">{c}</span>
              <span className="block text-xs text-muted">{CONSONANT_CLUSTER_DESC[c] ?? ""}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading
          title="Syllable chart"
          body={`${PHONETIC_COUNTS.onsets} beginnings × ${PHONETIC_COUNTS.vowel_spellings} vowel spellings = ${syllableTotal.toLocaleString()} syllables. Tap a syllable to hear it. Plain and low-tone spellings share one sound.`}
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
                <th className="sticky left-0 z-10 border-b border-r border-line bg-elevated px-3 py-2 text-[11px] font-bold text-muted">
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
                    className="sticky left-0 z-10 border-b border-r border-line bg-inherit px-3 py-1.5 text-xs font-extrabold text-accent"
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
                            "dialect grid min-h-9 w-full min-w-[3.25rem] place-items-center rounded-lg border border-transparent px-2 py-1 text-base font-bold leading-tight text-fg transition-all hover:border-line-strong hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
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
            <p className="dialect text-2xl font-bold text-fg">{result.dangme || "—"}</p>
            <p className="mt-1 text-sm text-muted">{result.english}</p>
            {result.dangme ? (
              <Button size="sm" className="mt-3" onClick={() => play(String(result.number))}>
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></svg>
                {playing === String(result.number) ? "Playing…" : "Hear it"}
              </Button>
            ) : null}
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
              "flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5 text-left transition-all hover:border-line-strong",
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
        title="Body and family"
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
                <thead className="bg-elevated text-left text-xs text-muted">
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
              <thead className="bg-elevated text-left text-xs text-muted">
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

      <CurrencyHistory />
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
        <a href="/about#picture-credits" className="mt-3 inline-block text-sm text-muted underline decoration-line-strong underline-offset-2 hover:text-accent">
          Picture credits
        </a>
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
                "group overflow-hidden rounded-2xl border border-line bg-surface text-left transition-all hover:border-line-strong",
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
              className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white transition hover:bg-white/20"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next picture"
              className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white transition hover:bg-white/20"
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

/* =========================================================== Syllabus --- */

type DetailSub = { title: string; body: string };
type DetailSection = { num: number; title: string; subsections: DetailSub[] };
type DetailsMap = Record<string, DetailSection>;

const DETAILS: DetailsMap = syllabusDetails as unknown as DetailsMap;

const LEVEL_DETAIL_KEYS: Record<string, string[]> = {
  basic: ["basic-1", "basic-2", "basic-3", "basic-4", "basic-5", "basic-6"],
  jhs: ["jhs-1", "jhs-2", "jhs-3"],
  shs: ["shs-1", "shs-2", "shs-3"],
  waec: ["waec"],
  tertiary: ["tertiary-overview", "tertiary-y1", "tertiary-y2", "tertiary-y3", "tertiary-y4", "tertiary-research"],
  teachers: ["teachers-nacca", "teachers-planning", "teachers-kwenoki"],
  reference: [],
};

function escHtml(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function inlineMd(t: string): string {
  return escHtml(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/`(.+?)`/g, "<code>$1</code>");
}
function renderMarkdown(body: string): string {
  const lines = body.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\|/.test(line.trim())) {
      const rows: string[] = [];
      while (i < lines.length && /^\|/.test(lines[i].trim())) { rows.push(lines[i].trim()); i++; }
      const parsed = rows.filter(r => !/^\|[\s:|\-]+\|$/.test(r)).map(r => r.split("|").slice(1, -1).map(c => c.trim()));
      if (parsed.length) {
        out.push('<div class="overflow-x-auto my-3"><table class="w-full min-w-[420px] text-sm border border-line rounded-xl overflow-hidden"><thead><tr>');
        parsed[0].forEach(c => out.push(`<th class="bg-elevated px-3 py-2 text-left text-xs font-semibold text-muted border-b border-line">${inlineMd(c)}</th>`));
        out.push('</tr></thead><tbody>');
        parsed.slice(1).forEach(r => { out.push('<tr class="border-t border-line/60">'); r.forEach(c => out.push(`<td class="px-3 py-2 align-top text-fg">${inlineMd(c)}</td>`)); out.push('</tr>'); });
        out.push('</tbody></table></div>');
      }
      continue;
    }
    if (/^-\s+/.test(line)) {
      out.push('<ul class="my-2 ml-5 list-disc space-y-1 text-sm text-fg">');
      while (i < lines.length && /^-\s+/.test(lines[i])) { out.push(`<li>${inlineMd(lines[i].replace(/^-\s+/, ""))}</li>`); i++; }
      out.push('</ul>'); continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      out.push('<ol class="my-2 ml-5 list-decimal space-y-1 text-sm text-fg">');
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) { out.push(`<li>${inlineMd(lines[i].replace(/^\d+\.\s+/, ""))}</li>`); i++; }
      out.push('</ol>'); continue;
    }
    if (/^####\s+/.test(line)) { out.push(`<h4 class="mt-4 mb-1 text-sm font-bold text-fg">${inlineMd(line.replace(/^####\s+/, ""))}</h4>`); i++; continue; }
    if (/^###\s+/.test(line)) { out.push(`<h3 class="mt-4 mb-1 text-sm font-bold text-fg">${inlineMd(line.replace(/^###\s+/, ""))}</h3>`); i++; continue; }
    // paragraph
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^\|/.test(lines[i].trim()) && !/^-\s+/.test(lines[i]) && !/^\d+\.\s+/.test(lines[i]) && !/^#{3,4}\s+/.test(lines[i])) { para.push(lines[i].trim()); i++; }
    out.push(`<p class="my-2 text-sm leading-relaxed text-fg">${inlineMd(para.join(" "))}</p>`);
  }
  return out.join("\n");
}

function MarkdownBody({ body }: { body: string }) {
  return <div className="syllabus-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />;
}

function ClassModuleCard({
  detailKey,
  active,
  onSelect,
}: {
  detailKey: string;
  active: boolean;
  onSelect: () => void;
}) {
  const detail = DETAILS[detailKey];
  if (!detail) return null;
  const img = `/study/levels/${detailKey}.svg`;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "overflow-hidden rounded-2xl border bg-surface text-left transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-soft)]",
        active ? "border-accent ring-2 ring-accent/20" : "border-line",
      )}
    >
      <div className="aspect-[16/9] overflow-hidden bg-elevated">
        <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />
      </div>
      <div className="p-4">
        <p className="text-sm font-bold text-fg">{detail.title}</p>
        <p className="mt-1 text-xs text-muted">{detail.subsections.length} sections</p>
        <p className="mt-2 text-xs font-medium text-accent">{active ? "Viewing" : "Open module"}</p>
      </div>
    </button>
  );
}

type PracticeLink = {
  href: string;
  label: string;
  why: string;
  cap: Capability;
  keys: RegExp;
};

/**
 * Practice tools a syllabus module can open, matched against what the module
 * actually covers: oral work goes to speech (TTS) and orature, vocabulary to
 * the word games, writing to spelling and typing, and so on.
 */
const PRACTICE_LINKS: PracticeLink[] = [
  { href: "/app/speech", label: "Speak & listen", why: "Hear and repeat Dangme with text-to-speech", cap: "speech", keys: /\b(oral|speak|speaking|listen|listening|pronunc|tone|tones|sound|sounds|conversation|dialogue|greeting)/i },
  { href: "/app/orature", label: "Orature stories", why: "Folktales, proverbs and oral literature", cap: "orature", keys: /\b(story|stories|folktale|proverb|oral literature|literature|song|poem|poetry|drama|culture|cultural|riddle)/i },
  { href: "/app/vocab", label: "Vocabulary game", why: "Build and test word knowledge", cap: "games", keys: /\b(vocabulary|word|words|lexic|meaning)/i },
  { href: "/app/picture", label: "Picture words", why: "Match everyday objects to Dangme words", cap: "games", keys: /\b(vocabulary|noun|nouns|object|objects|picture|naming)/i },
  { href: "/app/spelling", label: "Spelling", why: "Letters, tone marks and spelling", cap: "games", keys: /\b(spell|spelling|letter|letters|alphabet|orthograph|writing)/i },
  { href: "/app/sentence-builder", label: "Sentence builder", why: "Word order and grammar in context", cap: "games", keys: /\b(sentence|sentences|grammar|grammatical|tense|verb|verbs|syntax|structure)/i },
  { href: "/app/typing", label: "Typing", why: "Write Dangme with the right characters", cap: "games", keys: /\b(writ|composition|essay|type|typing)/i },
  { href: "/app/numbers", label: "Numbers", why: "Counting and number words", cap: "games", keys: /\b(number|numbers|count|counting|numeral)/i },
  { href: "/translate", label: "Translator", why: "Check meanings and compare alternatives", cap: "translate", keys: /\b(translat|interpret)/i },
  { href: "/app/research", label: "Research library", why: "Theses, papers and advanced reading", cap: "research", keys: /\b(research|thesis|dissertation|linguistic|scholar|postgraduate|tertiary|university)/i },
];

function ModulePractice({ detail }: { detail: DetailSection }) {
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getJson<{ user_type?: string }>("/api/user")
      .then((user) => {
        if (alive) setRole(user.user_type ?? "general");
      })
      .catch(() => {
        if (alive) setRole("general");
      });
    return () => {
      alive = false;
    };
  }, []);

  const links = useMemo(() => {
    const text = [detail.title, ...detail.subsections.map((sub) => `${sub.title} ${sub.body}`)].join(" ");
    const scored = PRACTICE_LINKS.map((link, order) => ({
      link,
      order,
      hits: (text.match(new RegExp(link.keys.source, "gi")) || []).length,
    }))
      .filter((entry) => entry.hits > 0 && canAccess(role, entry.link.cap))
      .sort((a, b) => b.hits - a.hits || a.order - b.order)
      .slice(0, 6)
      .sort((a, b) => a.order - b.order)
      .map((entry) => entry.link);
    // Every module has an oral side, so speech is always offered.
    if (!links_has(scored, "/app/speech") && canAccess(role, "speech")) {
      scored.unshift(PRACTICE_LINKS[0]);
    }
    return scored;
  }, [detail, role]);

  if (role === null) {
    return <div className="mb-5 h-24 animate-pulse rounded-2xl border border-line bg-elevated/50" aria-hidden />;
  }

  return (
    <div className="mb-5 rounded-2xl border border-line bg-elevated/50 p-4">
      <p className="text-xs font-bold text-accent">Practise this module</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-xl border border-line bg-surface px-3 py-2 transition-colors hover:border-accent"
          >
            <span className="block text-sm font-semibold text-fg">{link.label}</span>
            <span className="block text-xs text-subtle">{link.why}</span>
          </Link>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-subtle">
        Matched to what this module covers.
        {canAccess(role, "games") ? "" : " Games are turned off for Professional accounts."}
      </p>
    </div>
  );
}

function links_has(list: PracticeLink[], href: string): boolean {
  return list.some((link) => link.href === href);
}

function ClassDetailPanel({ detailKey, onClose }: { detailKey: string; onClose: () => void }) {
  const detail = DETAILS[detailKey];
  if (!detail) return null;
  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-accent">Class module</p>
          <h3 className="mt-1 text-xl font-bold text-fg">{detail.title}</h3>
          <p className="mt-1 text-sm text-muted">Detailed guide: coverage, understanding, can-do, assessment, materials, and progression.</p>
        </div>
        <Button variant="secondary" onClick={onClose} className="shrink-0">Back to modules</Button>
      </div>
      <ModulePractice detail={detail} />
      <div className="space-y-4">
        {detail.subsections.map((sub) => (
          <section key={sub.title} className="rounded-2xl border border-line bg-surface p-4">
            <h4 className="mb-2 text-sm font-bold text-accent">{sub.title}</h4>
            <MarkdownBody body={sub.body} />
          </section>
        ))}
      </div>
    </Card>
  );
}

function SyllabusSection() {
  const [openLevel, setOpenLevel] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<string | null>(null);

  const levels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYLLABUS_LEVELS.map((level) => {
      const resources = level.resources.filter((r) => {
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.format.toLowerCase().includes(q) ||
          (r.note ?? "").toLowerCase().includes(q)
        );
      });
      const detailKeys = (LEVEL_DETAIL_KEYS[level.id] ?? []).filter((k) => {
        if (!q) return true;
        const d = DETAILS[k];
        if (!d) return false;
        const hay = [d.title, ...d.subsections.map((s) => s.title + " " + s.body)]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
      return { ...level, resources, detailKeys };
    });
  }, [query]);

  const folder = openLevel ? levels.find((level) => level.id === openLevel) ?? null : null;
  const totalResources = levels.reduce((n, l) => n + l.resources.length, 0);
  const totalModules = levels.reduce((n, l) => n + l.detailKeys.length, 0);
  const visibleDetailKeys = folder ? folder.detailKeys : levels.flatMap((l) => l.detailKeys);
  const activeDetail =
    selectedDetail && visibleDetailKeys.includes(selectedDetail) ? selectedDetail : null;

  useEffect(() => {
    if (selectedDetail && !visibleDetailKeys.includes(selectedDetail)) setSelectedDetail(null);
  }, [selectedDetail, visibleDetailKeys]);

  function openFolder(id: string) {
    setOpenLevel(id);
    setSelectedDetail(null);
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <SectionHeading
          emoji="📚"
          title="Dangme syllabus and curriculum"
          body="Open a level folder to see its class modules, official curricula, teaching resources, exam materials and reference links, from Basic 1 through tertiary study."
        />
        <div className="rounded-2xl border border-line bg-elevated p-4 text-sm text-muted">
          <p className="font-semibold text-fg">External links only · Copyright caution</p>
          <p className="mt-1 leading-relaxed">{SYLLABUS_NOTICE}</p>
          <p className="mt-2 leading-relaxed">
            Detailed learning-guide content below is structured from the local Dangme syllabus
            collection guides for study planning. Official curriculum, WAEC and UEW documents
            remain the authority; always verify current terms at the source before redistributing.
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search levels, topics, or resources…"
            className="w-full rounded-full border border-line bg-surface px-4 py-2.5 text-fg outline-none transition-colors focus:border-accent sm:max-w-sm"
            aria-label="Search syllabus"
          />
          <span className="text-xs text-subtle sm:ml-auto">
            {totalModules} class modules · {totalResources} resources
          </span>
        </div>

        {folder ? (
          <button
            type="button"
            onClick={() => {
              setOpenLevel(null);
              setSelectedDetail(null);
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
          >
            ← All syllabus folders
          </button>
        ) : null}
      </Card>

      {!folder ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {levels.map((level) => {
            const modules = level.detailKeys.length;
            const resources = level.resources.length;
            const empty = modules === 0 && resources === 0;
            return (
              <button
                key={level.id}
                type="button"
                onClick={() => openFolder(level.id)}
                disabled={empty}
                className={cn(
                  "group overflow-hidden rounded-3xl border bg-surface text-left transition-all",
                  empty
                    ? "cursor-not-allowed border-line opacity-55"
                    : "border-line hover:-translate-y-0.5 hover:border-accent hover:shadow-[var(--shadow-soft)]",
                )}
              >
                <div className="aspect-[16/9] overflow-hidden bg-elevated">
                  <img
                    src={`/study/levels/${level.id === "basic" ? "basic-1" : level.id}.svg`}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    loading="lazy"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-extrabold text-fg">{level.short}</p>
                      <p className="mt-0.5 text-sm font-semibold text-accent">{level.label}</p>
                    </div>
                    <span
                      aria-hidden
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-line bg-elevated text-muted transition-colors group-hover:border-accent group-hover:text-accent"
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{level.description}</p>
                  <p className="mt-4 text-xs font-semibold text-subtle">
                    {modules} class {modules === 1 ? "module" : "modules"} · {resources}{" "}
                    {resources === 1 ? "resource" : "resources"}
                  </p>
                  <p className="mt-2 text-xs font-bold text-accent">
                    {empty ? "No item matches your search" : "Open folder →"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : activeDetail ? (
        <ClassDetailPanel detailKey={activeDetail} onClose={() => setSelectedDetail(null)} />
      ) : (
        <Card className="p-5">
          <SectionHeading title={folder.label} body={folder.description} />
          {folder.note ? (
            <p className="mb-4 text-xs leading-relaxed text-muted">{folder.note}</p>
          ) : null}

          {folder.detailKeys.length > 0 ? (
            <div className="mb-6">
              <p className="mb-3 text-xs font-bold text-accent">Class modules</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {folder.detailKeys.map((k) => (
                  <ClassModuleCard
                    key={k}
                    detailKey={k}
                    active={activeDetail === k}
                    onSelect={() => setSelectedDetail(k)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="mb-6 rounded-2xl border border-line bg-elevated/60 p-4 text-sm text-muted">
              No class module matches your search in this folder. Clear the search to see them all.
            </p>
          )}

          <p className="mb-2 text-xs font-bold text-accent">Source resources (external links)</p>
          {folder.resources.length === 0 ? (
            <p className="rounded-2xl border border-line bg-elevated/60 p-4 text-sm text-muted">
              No resource matches your search in this folder.
            </p>
          ) : (
            <div className="space-y-3">
              {folder.resources.map((r) => (
                <div key={r.id} className="rounded-2xl border border-line bg-surface p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-fg">{r.title}</p>
                        {r.derived && <Badge>Derived extract</Badge>}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                        <span>{r.category}</span>
                        <span>{r.format}</span>
                        {typeof r.pages === "number" && <span>{r.pages} pages</span>}
                        {typeof r.sizeMB === "number" && <span>{r.sizeMB} MB</span>}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-subtle">
                        <span className="font-medium text-muted">Licence/source: </span>
                        {r.license}
                      </p>
                      {r.note && <p className="mt-1 text-xs leading-relaxed text-subtle">{r.note}</p>}
                    </div>
                    <a
                      href={r.sourceUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-elevated px-4 py-2 text-sm font-semibold text-fg transition-colors hover:border-line-strong hover:bg-surface"
                    >
                      Open source
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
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
      title="Study"
      subtitle="Sounds, numbers, example words, money, a picture library, and syllabus resources. Tap anything in Dangme to hear it."
      back={null}
    >
      {phase === "loading" && <Spinner label="Opening the study desk…" />}
      {phase === "signedout" && (
        <SignInPrompt message="Sign in to study Dangme — phonetics, numbers, examples, currency, pictures, and syllabus resources." />
      )}

      {phase === "ready" && (
        <>
          <OfflineStudyCard />
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" role="group" aria-label="Study modules">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "group overflow-hidden rounded-2xl border bg-surface text-left transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]",
                    active ? "border-accent ring-2 ring-accent/20" : "border-line hover:border-line-strong",
                  )}
                >
                  <div className="aspect-[16/10] overflow-hidden bg-elevated">
                    <img src={t.img} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
                  </div>
                  <div className="p-3">
                    <p className={cn("text-sm font-bold", active ? "text-accent" : "text-fg")}>{t.label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted">{t.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {tab === "phonetics" && <PhoneticsSection play={play} playing={playing} />}
          {tab === "numbering" && <NumberingSection play={play} playing={playing} />}
          {tab === "examples" && <ExamplesSection play={play} playing={playing} />}
          {tab === "currency" && <CurrencySection />}
          {tab === "pictures" && <PicturesSection play={play} playing={playing} />}
          {tab === "syllabus" && <SyllabusSection />}
        </>
      )}
    </GameShell>
  );
}

