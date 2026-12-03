"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import QuizGame, { type QuizAdapter } from "@/components/QuizGame";
import LevelPicker from "@/components/LevelPicker";
import { Button, Card, cn } from "@/components/ui";
import { levelDifficulty, useGameLevel } from "@/lib/levels";
import {
  antonymQuestion,
  compoundQuestion,
  dailyChallenge,
  fillBlankCheck,
  fillBlankQuestion,
  flashcardQuestion,
  flashcardReview,
  marketplaceCheck,
  marketplaceQuestion,
  minimalPairsCheck,
  minimalPairsQuestion,
  nounClassQuestion,
  prepositionCheck,
  prepositionQuestion,
  scrambleCheck,
  scrambleQuestion,
  synonymQuestion,
  timeCheck,
  timeQuestion,
  verbCheck,
  verbQuestion,
  wordFamilyQuestion,
  type AntonymQuestion,
  type CompoundQuestion,
  type DailyChallenge,
  type FillBlankQuestion,
  type FlashcardQuestion,
  type MarketplaceQuestion,
  type MinimalPairsQuestion,
  type NounClassQuestion,
  type PrepositionQuestion,
  type ScrambleQuestion,
  type SynonymQuestion,
  type TimeQuestion,
  type VerbQuestion,
  type WordFamilyQuestion,
} from "@/lib/api";

/* ---------------------------------------------------------------- shared UI */

const EYEBROW = "text-xs font-bold text-subtle";

function Prompt({
  eyebrow,
  main,
  support,
  dialect = false,
}: {
  eyebrow?: ReactNode;
  main: ReactNode;
  support?: ReactNode;
  dialect?: boolean;
}) {
  return (
    <div>
      {eyebrow && <p className={EYEBROW}>{eyebrow}</p>}
      <p
        className={
          dialect
            ? "dialect mt-3 break-words text-3xl font-semibold leading-tight text-accent sm:text-4xl"
            : "mt-3 break-words text-2xl font-bold leading-snug text-fg sm:text-3xl"
        }
      >
        {main}
      </p>
      {support && <p className="mx-auto mt-2 max-w-xl text-sm text-muted">{support}</p>}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="bg-transparent font-bold text-fg outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const THEMES = [
  { value: "food", label: "Food & drink" },
  { value: "family", label: "Family & people" },
  { value: "animals", label: "Animals" },
  { value: "body", label: "Body parts" },
  { value: "colours", label: "Colours" },
  { value: "nature", label: "Nature" },
  { value: "numbers", label: "Numbers" },
  { value: "clothing", label: "Clothing" },
];

const CATEGORIES = [
  { value: "mixed", label: "All" },
  { value: "days", label: "Days" },
  { value: "months", label: "Months" },
  { value: "seasons", label: "Seasons" },
  { value: "times_of_day", label: "Times of day" },
  { value: "temporal_markers", label: "Time words" },
  { value: "directions", label: "Directions" },
];

type FilterKey = "difficulty" | "theme" | "category" | "direction" | "mode";

type Ctx = {
  round: number;
  level: number;
  difficulty: string;
  theme: string;
  category: string;
  direction: string;
  mode: string;
};

type Def = {
  title: string;
  subtitle?: string;
  emoji: string;
  gameType: string;
  filters?: FilterKey[];
  load: (ctx: Ctx) => Promise<unknown>;
  prompt: (q: unknown) => ReactNode;
  options: (q: unknown) => string[];
  answer: (q: unknown) => string;
  hint?: (q: unknown) => ReactNode;
  audioWord?: (q: unknown) => string | null;
  optionLabel?: (q: unknown, option: string, answered: boolean) => ReactNode;
  feedback?: (q: unknown, correct: boolean) => ReactNode;
  check?: (q: unknown, picked: string) => Promise<{ is_correct: boolean; feedback?: string } | void>;
  onAnswer?: (q: unknown, correct: boolean) => void;
};

const CAST = <T,>(value: unknown) => value as T;

/* ------------------------------------------------------------- definitions */

const GAMES: Record<string, Def> = {
  scramble: {
    title: "Word Scramble",
    subtitle: "Put the Dangme letters back in order.",
    emoji: "🔀",
    gameType: "word-scramble",
    filters: ["difficulty"],
    load: ({ difficulty, level }) => scrambleQuestion(difficulty, level),
    prompt: (raw) => {
      const q = CAST<ScrambleQuestion>(raw);
      return (
        <Prompt
          eyebrow="Unscramble this word"
          main={q.scrambled}
          support={q.english ? `Meaning: ${q.english}` : undefined}
          dialect
        />
      );
    },
    options: (raw) => CAST<ScrambleQuestion>(raw).options,
    answer: (raw) => CAST<ScrambleQuestion>(raw).correct_answer,
    check: async (raw, picked) => {
      const q = CAST<ScrambleQuestion>(raw);
      return scrambleCheck(picked, q.correct_answer);
    },
  },

  flashcard: {
    title: "Flashcards",
    subtitle: "Spaced-repetition practice for words you are learning.",
    emoji: "🃏",
    gameType: "flashcard",
    load: () => flashcardQuestion(),
    prompt: (raw) => {
      const q = CAST<FlashcardQuestion>(raw);
      return (
        <Prompt
          eyebrow={q.direction === "english_to_dangme" ? "English → Dangme" : "Dangme → English"}
          main={q.prompt}
          dialect={q.direction === "dangme_to_english"}
        />
      );
    },
    options: (raw) => CAST<FlashcardQuestion>(raw).options,
    answer: (raw) => CAST<FlashcardQuestion>(raw).correct_answer,
    audioWord: (raw) => {
      const q = CAST<FlashcardQuestion>(raw);
      return q.direction === "dangme_to_english" ? q.prompt : q.word;
    },
    onAnswer: (raw, correct) => {
      const q = CAST<FlashcardQuestion>(raw);
      if (!q.word) return;
      void flashcardReview(q.word, correct ? 4 : 1).catch(() => {});
    },
  },

  time: {
    title: "Time & Seasons",
    subtitle: "Days, months, seasons and the words that describe time.",
    emoji: "🗓️",
    gameType: "time-seasons",
    filters: ["category", "difficulty", "direction"],
    load: ({ category, difficulty, direction }) => timeQuestion(category, difficulty, direction),
    prompt: (raw) => {
      const q = CAST<TimeQuestion>(raw);
      const reverse = q.question.toLowerCase().includes("in english");
      return (
        <Prompt
          eyebrow={q.category === "mixed" ? "Time and seasons" : q.category.replace(/_/g, " ")}
          main={q.question}
          dialect={reverse}
        />
      );
    },
    options: (raw) => CAST<TimeQuestion>(raw).options,
    optionLabel: (raw, option, answered) => {
      const q = CAST<TimeQuestion>(raw);
      // Meanings appear after answering, so every option is still taught
      // without giving the answer away.
      const gloss = answered ? q.option_translations?.[option] : undefined;
      const reverse = q.question.toLowerCase().includes("in english");
      return (
        <span>
          <span className={reverse ? undefined : "dialect"}>{option}</span>
          {gloss ? (
            <span className={cn("mt-0.5 block text-sm font-normal text-muted", reverse && "dialect")}>{gloss}</span>
          ) : null}
        </span>
      );
    },
    answer: (raw) => CAST<TimeQuestion>(raw).correct_answer,
    audioWord: (raw) => {
      const q = CAST<TimeQuestion>(raw);
      return q.dangme || null;
    },
    check: async (raw, picked) => {
      const q = CAST<TimeQuestion>(raw);
      return timeCheck(picked, q.correct_answer);
    },
  },

  fillblank: {
    title: "Fill in the Blank",
    subtitle: "Complete each Dangme sentence with the missing word.",
    emoji: "✏️",
    gameType: "fill-blank",
    filters: ["difficulty"],
    load: ({ difficulty }) => fillBlankQuestion(difficulty),
    prompt: (raw) => {
      const q = CAST<FillBlankQuestion>(raw);
      return (
        <Prompt
          eyebrow="Choose the missing word"
          main={
            <span className="dialect">
              {q.sentence.split("______").map((part, index, parts) => (
                <span key={index}>
                  {part}
                  {index < parts.length - 1 && (
                    <span className="mx-1 inline-block min-w-16 border-b-2 border-dashed border-accent align-middle" />
                  )}
                </span>
              ))}
            </span>
          }
          support={q.english ? `“${q.english}”` : undefined}
        />
      );
    },
    options: (raw) => CAST<FillBlankQuestion>(raw).options,
    answer: (raw) => CAST<FillBlankQuestion>(raw).correct_answer,
    check: async (raw, picked) => {
      const q = CAST<FillBlankQuestion>(raw);
      return fillBlankCheck(picked, q.correct_answer);
    },
  },

  "minimal-pairs": {
    title: "Minimal Pairs",
    subtitle: "Hear the basic phonetic, then pick the exact intonation you heard.",
    emoji: "🎧",
    gameType: "minimal-pairs",
    filters: ["difficulty"],
    load: ({ difficulty, level }) => minimalPairsQuestion(difficulty, level),
    prompt: (raw) => {
      const q = CAST<MinimalPairsQuestion>(raw);
      return (
        <div className="space-y-3">
          <Prompt
            eyebrow="Listen carefully"
            main="Which intonation did you hear?"
            support="Choose the exact form of the same basic phonetic. Do not guess — listen for the tone."
          />
          <div className="rounded-xl border border-line bg-elevated/60 px-4 py-3 text-xs leading-relaxed text-muted">
            <span className="font-semibold text-fg">Intonation guide: </span>
            {q.description || "Plain is the same as falling intonation. Nasal-falling intonation is the same as nasal intonation."}
          </div>
        </div>
      );
    },
    options: (raw) => CAST<MinimalPairsQuestion>(raw).options,
    answer: (raw) => CAST<MinimalPairsQuestion>(raw).correct_answer,
    audioWord: (raw) => CAST<MinimalPairsQuestion>(raw).prompt_word,
    feedback: (raw, correct) => {
      const q = CAST<MinimalPairsQuestion>(raw);
      const label = q.english || "";
      return correct
        ? `Correct: "${q.correct_answer}"${label ? ` (${label})` : ""}.`
        : `It was "${q.correct_answer}"${label ? ` (${label})` : ""}.`;
    },
    check: async (raw, picked) => {
      const q = CAST<MinimalPairsQuestion>(raw);
      return minimalPairsCheck(picked, q.correct_answer);
    },
  },

  antonym: {
    title: "Antonyms & Homonyms",
    subtitle: "Find opposites — or the word behind the meanings.",
    emoji: "↔️",
    gameType: "antonym",
    filters: ["mode", "difficulty"],
    load: ({ mode, difficulty }) => antonymQuestion(mode, difficulty),
    prompt: (raw) => {
      const q = CAST<AntonymQuestion>(raw);
      if (q.mode === "homonym") {
        return (
          <Prompt
            eyebrow="Which word has these meanings?"
            main={q.meanings || q.prompt_english || ""}
            support={q.prompt ? `One word can mean all of these.` : undefined}
            dialect
          />
        );
      }
      return (
        <Prompt
          eyebrow="What is the opposite?"
          main={q.prompt || ""}
          support={q.prompt_english ? `“${q.prompt_english}”` : undefined}
          dialect
        />
      );
    },
    options: (raw) => CAST<AntonymQuestion>(raw).options,
    answer: (raw) => CAST<AntonymQuestion>(raw).correct_answer,
    feedback: (raw, correct) => {
      const q = CAST<AntonymQuestion>(raw);
      if (correct) return q.correct_english ? `“${q.correct_answer}” — ${q.correct_english}` : null;
      return q.correct_english
        ? `The answer is “${q.correct_answer}” (${q.correct_english}).`
        : `The answer is “${q.correct_answer}”.`;
    },
  },

  preposition: {
    title: "Prepositions",
    subtitle: "Choose the Dangme preposition that fits the sentence.",
    emoji: "🧭",
    gameType: "preposition",
    filters: ["difficulty"],
    load: ({ difficulty }) => prepositionQuestion(difficulty),
    prompt: (raw) => {
      const q = CAST<PrepositionQuestion>(raw);
      const parts = q.sentence.split(/\s+/);
      return (
        <Prompt
          eyebrow="Which preposition belongs here?"
          main={<span className="dialect">{q.sentence}</span>}
          support={q.translation ? `“${q.translation}”` : undefined}
        />
      );
    },
    options: (raw) => CAST<PrepositionQuestion>(raw).options,
    answer: (raw) => CAST<PrepositionQuestion>(raw).correct_answer,
    hint: (raw) => {
      const q = CAST<PrepositionQuestion>(raw);
      return q.prep_meaning ? `Meaning: ${q.prep_meaning}` : null;
    },
    check: async (raw, picked) => {
      const q = CAST<PrepositionQuestion>(raw);
      return prepositionCheck(picked, q.correct_answer);
    },
  },

  marketplace: {
    title: "Survival Mode",
    subtitle: "Real-life Dangme for the market, street, home, and urgent situations.",
    emoji: "🧭",
    gameType: "marketplace",
    filters: ["difficulty"],
    load: ({ difficulty }) => marketplaceQuestion(difficulty),
    prompt: (raw) => {
      const q = CAST<MarketplaceQuestion>(raw);
      return (
        <Prompt
          eyebrow={q.title}
          main={q.context}
          support="What would you say?"
        />
      );
    },
    options: (raw) => CAST<MarketplaceQuestion>(raw).options.map((option) => option.text),
    answer: (raw) => CAST<MarketplaceQuestion>(raw).correct_answer,
    check: async (_raw, picked) => marketplaceCheck(picked),
  },

  "word-families": {
    title: "Word Families",
    subtitle: "Learn words in themed groups so they stick together.",
    emoji: "🧩",
    gameType: "word-families",
    filters: ["theme", "difficulty"],
    load: ({ theme, difficulty }) => wordFamilyQuestion(theme, difficulty),
    prompt: (raw) => {
      const q = CAST<WordFamilyQuestion>(raw);
      return (
        <Prompt
          eyebrow={`${q.theme_label || "Word family"} — English → Dangme`}
          main={q.english}
          support="Which Dangme word means this?"
        />
      );
    },
    options: (raw) => CAST<WordFamilyQuestion>(raw).options,
    answer: (raw) => CAST<WordFamilyQuestion>(raw).correct_answer,
  },

  compound: {
    title: "Compound Builder",
    subtitle: "See how roots and affixes build longer Dangme words.",
    emoji: "🏗️",
    gameType: "compound-word",
    filters: ["difficulty"],
    load: ({ difficulty }) => compoundQuestion(difficulty),
    prompt: (raw) => {
      const q = CAST<CompoundQuestion>(raw);
      return (
        <Prompt
          eyebrow="Which word is being described?"
          main={q.question}
          support={q.english ? `Meaning: ${q.english}` : undefined}
        />
      );
    },
    options: (raw) => CAST<CompoundQuestion>(raw).options,
    answer: (raw) => CAST<CompoundQuestion>(raw).correct_answer,
  },

  verbs: {
    title: "Verb Conjugation",
    subtitle: "Change the verb to match the tense.",
    emoji: "🔁",
    gameType: "verb-conjugation",
    filters: ["difficulty"],
    load: ({ difficulty }) => verbQuestion(difficulty),
    prompt: (raw) => {
      const q = CAST<VerbQuestion>(raw);
      return (
        <Prompt
          eyebrow="Choose the correct form"
          main={<span className="dialect">{q.verb}</span>}
          support={q.tense_label || q.tense}
        />
      );
    },
    options: (raw) => CAST<VerbQuestion>(raw).options,
    answer: (raw) => CAST<VerbQuestion>(raw).correct_answer,
    check: async (raw, picked) => {
      const q = CAST<VerbQuestion>(raw);
      return verbCheck(picked, q.correct_answer);
    },
  },

  "noun-class": {
    title: "Noun Classes",
    subtitle: "Dangme groups nouns by their plural pattern.",
    emoji: "📦",
    gameType: "noun-class",
    filters: ["difficulty"],
    load: ({ difficulty }) => nounClassQuestion(difficulty),
    prompt: (raw) => {
      const q = CAST<NounClassQuestion>(raw);
      return (
        <Prompt
          eyebrow="Which noun class does this word belong to?"
          main={<span className="dialect">{q.word}</span>}
          support={q.english ? `“${q.english}”` : undefined}
        />
      );
    },
    options: (raw) => CAST<NounClassQuestion>(raw).options,
    answer: (raw) => CAST<NounClassQuestion>(raw).correct_answer,
    feedback: (raw, correct) => {
      const q = CAST<NounClassQuestion>(raw);
      if (correct) return `Plural pattern: ${q.plural_pattern}`;
      return `“${q.correct_answer}” — plural pattern: ${q.plural_pattern}`;
    },
  },

  synonyms: {
    title: "Synonyms",
    subtitle: "Find the Dangme word with the same meaning.",
    emoji: "🪞",
    gameType: "synonyms",
    load: () => synonymQuestion(),
    prompt: (raw) => {
      const q = CAST<SynonymQuestion>(raw);
      return (
        <Prompt
          eyebrow="Which word means the same?"
          main={<span className="dialect">{q.word}</span>}
          support={q.meaning ? `Meaning: ${q.meaning}` : "Choose another Dangme word with the same meaning."}
        />
      );
    },
    options: (raw) => CAST<SynonymQuestion>(raw).options,
    answer: (raw) => CAST<SynonymQuestion>(raw).correct_answer,
    audioWord: (raw) => CAST<SynonymQuestion>(raw).word,
  },

  "daily-challenge": {
    title: "Daily Challenge",
    subtitle: "One fresh challenge every day — same puzzle for everyone.",
    emoji: "🌅",
    gameType: "daily-challenge",
    // Today's ten questions, in order; a new round starts again at the first.
    load: ({ round }) => dailyChallenge(undefined, round),
    prompt: (raw) => {
      const q = CAST<DailyChallenge>(raw);
      const main = q.question || q.sentence || q.word || "Today's challenge";
      return (
        <Prompt
          eyebrow={`Daily challenge · ${q.date || "today"}`}
          main={<span className={q.mode === "wordscramble" || q.mode === "translation" ? "dialect" : ""}>{main}</span>}
          support={q.hint || undefined}
        />
      );
    },
    options: (raw) => CAST<DailyChallenge>(raw).options || [],
    answer: (raw) => CAST<DailyChallenge>(raw).correct_answer,
    audioWord: (raw) => CAST<DailyChallenge>(raw).audio_word || null,
  },
};

/* ------------------------------------------------------------------- route */

export default function QuizRoute() {
  const params = useParams<{ game: string }>();
  const router = useRouter();
  const slug = typeof params?.game === "string" ? params.game : "";
  const def = GAMES[slug];
  useEffect(() => {
    if (slug === "flashcard") router.replace("/app/vocab");
    if (slug === "word-families" || slug === "compound") router.replace("/app/vocab");
  }, [slug, router]);
  const { level, auto, loading: levelLoading, choose, applySession } = useGameLevel(
    def?.gameType ?? "quiz",
  );

  const [theme, setTheme] = useState("food");
  const [category, setCategory] = useState("mixed");
  const [direction, setDirection] = useState("english_to_dangme");
  const [mode, setMode] = useState("antonym");

  if (!def) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <Card className="p-10 text-center">
          <h1 className="mt-3 text-2xl font-extrabold text-fg">Game not found</h1>
          <p className="mt-1 text-muted">That game is not part of this collection.</p>
          <div className="mt-6 flex justify-center">
            <Link href="/app">
              <Button>All games</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const ctx: Omit<Ctx, "round"> = {
    level,
    difficulty: levelDifficulty(level),
    theme,
    category,
    direction,
    mode,
  };
  const filters = def.filters ?? [];

  const adapter: QuizAdapter<unknown> = {
    load: (round) => def.load({ ...ctx, round }),
    prompt: def.prompt,
    options: def.options,
    answer: def.answer,
    hint: def.hint,
    audioWord: def.audioWord,
    optionLabel: def.optionLabel,
    feedback: def.feedback,
    check: def.check,
    onAnswer: def.onAnswer,
  };

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      <LevelPicker
        level={level}
        auto={auto}
        onChange={choose}
        loading={levelLoading}
        compact
      />
      {filters.includes("theme") && (
        <Select label="Theme" value={theme} onChange={setTheme} options={THEMES} />
      )}
      {filters.includes("category") && (
        <Select label="Category" value={category} onChange={setCategory} options={CATEGORIES} />
      )}
      {filters.includes("direction") && (
        <Select
          label="Direction"
          value={direction}
          onChange={setDirection}
          options={[
            { value: "english_to_dangme", label: "English → Dangme" },
            { value: "dangme_to_english", label: "Dangme → English" },
          ]}
        />
      )}
      {filters.includes("mode") && (
        <Select
          label="Mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "antonym", label: "Antonyms" },
            { value: "homonym", label: "Homonyms" },
          ]}
        />
      )}
    </div>
  );

  const reloadKey = [slug, level, theme, category, direction, mode].join("|");

  return (
    <QuizGame
      title={def.title}
      subtitle={def.subtitle}
      emoji={def.emoji}
      gameType={def.gameType}
      adapter={adapter}
      controls={controls}
      reloadKey={reloadKey}
      level={level}
      auto={auto}
      onSession={applySession}
    />
  );
}
