export type GameDef = {
  key: string;
  title: string;
  desc: string;
  href: string;
  emoji: string;
  tone: string;
  levels?: number;
};

export type SubjectDef = {
  key: string;
  title: string;
  hint: string;
  description: string;
  emoji: string;
  tone: string;
  games: GameDef[];
};

export const SUBJECTS: SubjectDef[] = [
  {
    key: "speak",
    title: "Phonetics and Phonology",
    hint: "Hear, say, and feel Dangme sounds.",
    description: "Tone, minimal pairs, and pronunciation practice.",
    emoji: "🎙️",
    tone: "from-clay-400/25 to-gold-500/10",
    games: [
      { key: "minimal-pairs", title: "Minimal pairs", desc: "Hear the tone and pick the word.", href: "/app/quiz/minimal-pairs", emoji: "👂", tone: "from-info-500/20 to-info-500/5" },
    ],
  },
  {
    key: "words",
    title: "Vocabulary",
    hint: "Build and test the words you know.",
    description: "Word meaning, matching, synonyms, and opposites.",
    emoji: "🗣️",
    tone: "from-gold-400/25 to-clay-500/10",
    games: [
      { key: "vocab", title: "Vocabulary quiz", desc: "Match the Dangme word to its English meaning.", href: "/app/vocab", emoji: "🗣️", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "flashcard", title: "Flashcards", desc: "Review words and build memory with spaced practice.", href: "/app/flashcard", emoji: "🃏", tone: "from-gold-400/25 to-gold-600/10" },
      { key: "word-match", title: "Word match", desc: "Match English words to the correct Dangme words.", href: "/app/word-match", emoji: "🔗", tone: "from-info-500/20 to-info-500/5" },
      { key: "memory", title: "Memory match", desc: "Pair each Dangme word with its meaning.", href: "/app/memory", emoji: "🧠", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "synonyms", title: "Synonyms", desc: "Find the word with the same meaning.", href: "/app/quiz/synonyms", emoji: "🪞", tone: "from-info-500/20 to-info-500/5" },
      { key: "antonym", title: "Opposites and homonyms", desc: "Find opposites — or the word behind the meanings.", href: "/app/quiz/antonym", emoji: "↔️", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "word-ladder", title: "Word ladder", desc: "Change one letter to reach the target.", href: "/app/word-ladder", emoji: "🪜", tone: "from-info-500/20 to-info-500/5" },
    ],
  },
  {
    key: "writing",
    title: "Writing & Typing",
    hint: "Spell, type, and build words.",
    description: "Spelling, typing, scrambling, and word-building practice.",
    emoji: "✍️",
    tone: "from-warning-500/25 to-clay-500/10",
    games: [
      { key: "spelling", title: "Spelling Bee", desc: "Hear phonics, spell Dangme words, or practice in Hangman mode.", href: "/app/spelling", emoji: "🔤", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "typing", title: "Typing sprint", desc: "Type Dangme words exactly - accents count.", href: "/app/typing", emoji: "⌨️", tone: "from-info-500/20 to-info-500/5" },
      { key: "scramble", title: "Word scramble", desc: "Put the Dangme letters back in order.", href: "/app/quiz/scramble", emoji: "🔀", tone: "from-warning-500/20 to-warning-500/5" },
    ],
  },
  {
    key: "numbers",
    title: "Mathematics",
    hint: "Count, calculate, and read numbers.",
    description: "Count, sum and read numbers, including decimals.",
    emoji: "🔢",
    tone: "from-info-500/25 to-kente-500/10",
    games: [
      { key: "numbers", title: "Numbers", desc: "Count in Dangme with visual and audio.", href: "/app/numbers", emoji: "🔢", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "numbers-race", title: "Number race", desc: "Match Dangme numbers to numerals fast.", href: "/app/numbers/race", emoji: "⚡", tone: "from-warning-500/20 to-warning-500/5" },
      { key: "math", title: "Math", desc: "Solve sums — symbols stay the same.", href: "/app/math", emoji: "📐", tone: "from-info-500/20 to-info-500/5" },
    ],
  },
  {
    key: "money",
    title: "Money & Currency",
    hint: "Learn historic and practical currency.",
    description: "Cowrie, cedi, and real-life money understanding.",
    emoji: "💰",
    tone: "from-gold-400/25 to-gold-600/10",
    games: [
      { key: "currency", title: "Currency", desc: "The historic cowrie-shell money system.", href: "/app/currency", emoji: "💰", tone: "from-gold-400/25 to-gold-600/10" },
    ],
  },
  {
    key: "grammar",
    title: "Grammar",
    hint: "Put words together the Dangme way.",
    description: "Sentences, verbs, noun classes and everyday phrases.",
    emoji: "🧱",
    tone: "from-kente-500/25 to-info-500/10",
    games: [
      { key: "time", title: "Time and seasons", desc: "Days, months, seasons and time words.", href: "/app/quiz/time", emoji: "🗓️", tone: "from-info-500/20 to-info-500/5" },
      { key: "sentence-builder", title: "Sentence builder", desc: "Arrange words into a correct Dangme sentence.", href: "/app/sentence-builder", emoji: "🧱", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "fillblank", title: "Fill in the blank", desc: "Complete the sentence with the missing word.", href: "/app/quiz/fillblank", emoji: "✏️", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "verbs", title: "Verb forms", desc: "Change the verb to match the tense.", href: "/app/quiz/verbs", emoji: "🔁", tone: "from-info-500/20 to-info-500/5" },
      { key: "noun-class", title: "Noun classes", desc: "Learn how Dangme groups nouns.", href: "/app/quiz/noun-class", emoji: "📦", tone: "from-gold-400/25 to-gold-600/10" },
      { key: "preposition", title: "Prepositions", desc: "Choose the preposition that fits.", href: "/app/quiz/preposition", emoji: "🧭", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "marketplace", title: "Survival Mode", desc: "Real-life Dangme for market, street, home, and emergencies.", href: "/app/quiz/marketplace", emoji: "🧭", tone: "from-warning-500/20 to-warning-500/5" },
    ],
  },
  {
    key: "sciences",
    title: "Pictures",
    hint: "Look, identify and learn the living world.",
    description: "Pictures, animals, plants and everyday things.",
    emoji: "🖼️",
    tone: "from-kente-500/25 to-info-500/10",
    games: [
      { key: "picture", title: "Picture game", desc: "Connect what you see with the Dangme word.", href: "/app/picture", emoji: "📷", tone: "from-info-500/20 to-info-500/5" },
    ],
  },
  {
    key: "puzzles",
    title: "Word Puzzles",
    hint: "Think fast and solve the grid.",
    description: "Puzzles and daily challenges.",
    emoji: "🧩",
    tone: "from-warning-500/25 to-clay-500/10",
    games: [
      { key: "boggle", title: "Boggle", desc: "Trace adjacent tiles to build Dangme words.", href: "/app/boggle", emoji: "🔤", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "crossword", title: "Crossword", desc: "Fill the grid from clues and Dangme answers.", href: "/app/crossword", emoji: "🧩", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "daily-challenge", title: "Daily challenge", desc: "One fresh challenge every day.", href: "/app/quiz/daily-challenge", emoji: "🌅", tone: "from-gold-400/25 to-gold-600/10" },
    ],
  },
];

export const GAME_COUNT = SUBJECTS.reduce((sum, subject) => sum + subject.games.length, 0);

export function getSubject(key: string | undefined | null): SubjectDef | undefined {
  if (!key) return undefined;
  return SUBJECTS.find((subject) => subject.key === key);
}

export function subjectOfGame(gameKey: string): SubjectDef | undefined {
  return SUBJECTS.find((subject) => subject.games.some((game) => game.key === gameKey));
}

/** Find the subject that owns a game by its route path. */
export function subjectOfHref(pathname: string): SubjectDef | undefined {
  return SUBJECTS.find((subject) =>
    subject.games.some((g) => pathname === g.href || pathname.startsWith(g.href + "/")),
  );
}
