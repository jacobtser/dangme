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
    title: "SPEAK & LISTEN",
    hint: "Listen, speak and understand.",
    description: "Practice pronunciation, listening and real conversation.",
    emoji: "🎙️",
    tone: "from-clay-400/25 to-gold-500/10",
    games: [
      { key: "speech", title: "Text to Speech", desc: "Give any Dangme text a voice.", href: "/app/speech", emoji: "🔊", tone: "from-gold-400/25 to-gold-600/10" },
      { key: "chat", title: "AI Chatbot", desc: "Chat with your Dangme companion.", href: "/app/chat", emoji: "💬", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "look-tell", title: "Look & Tell", desc: "Point your camera to learn the Dangme name.", href: "/app/look-tell", emoji: "📸", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "mention", title: "Pronunciation", desc: "Record yourself and get feedback.", href: "/app/mention", emoji: "🎙️", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "minimal-pairs", title: "Minimal Pairs", desc: "Hear the tone and pick the word.", href: "/app/quiz/minimal-pairs", emoji: "👂", tone: "from-info-500/20 to-info-500/5" },
    ],
  },
  {
    key: "words",
    title: "VOCABULARY",
    hint: "Build and test the words you know.",
    description: "Quick quizzes, flashcards and word families.",
    emoji: "🗣️",
    tone: "from-gold-400/25 to-clay-500/10",
    games: [
      { key: "vocab", title: "Vocabulary Quiz", desc: "Match the Dangme word to its English meaning.", href: "/app/vocab", emoji: "🗣️", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "flashcard", title: "Flashcards", desc: "Spaced-repetition practice.", href: "/app/quiz/flashcard", emoji: "🃏", tone: "from-gold-400/25 to-gold-600/10" },
      { key: "scramble", title: "Word Scramble", desc: "Put the Dangme letters back in order.", href: "/app/quiz/scramble", emoji: "🔀", tone: "from-warning-500/20 to-warning-500/5" },
      { key: "spelling", title: "Spelling Bee", desc: "Hear a word and spell it correctly.", href: "/app/spelling", emoji: "🐝", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "hangman", title: "Hangman", desc: "Guess the Dangme word letter by letter.", href: "/app/hangman", emoji: "🤔", tone: "from-warning-500/20 to-warning-500/5" },
      { key: "memory", title: "Memory Match", desc: "Pair each Dangme word with its meaning.", href: "/app/memory", emoji: "🧠", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "word-ladder", title: "Word Ladder", desc: "Change one letter to reach the target.", href: "/app/word-ladder", emoji: "🪜", tone: "from-info-500/20 to-info-500/5" },
      { key: "word-families", title: "Word Families", desc: "Learn themed groups of words.", href: "/app/quiz/word-families", emoji: "🧩", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "compound", title: "Compound Builder", desc: "See how roots build longer words.", href: "/app/quiz/compound", emoji: "🏗️", tone: "from-gold-400/25 to-gold-600/10" },
      { key: "synonyms", title: "Synonyms", desc: "Find the word with the same meaning.", href: "/app/quiz/synonyms", emoji: "🪞", tone: "from-info-500/20 to-info-500/5" },
      { key: "antonym", title: "Antonyms & Homonyms", desc: "Find opposites — or the word behind the meanings.", href: "/app/quiz/antonym", emoji: "↔️", tone: "from-clay-400/20 to-clay-600/10" },
    ],
  },
  {
    key: "numbers",
    title: "MATHEMATICS",
    hint: "Count, calculate and handle currency.",
    description: "Count, sum and use the number engine — decimals included.",
    emoji: "🔢",
    tone: "from-info-500/25 to-kente-500/10",
    games: [
      { key: "numbers", title: "Numbers", desc: "Count in Dangme with visual and audio.", href: "/app/numbers", emoji: "🔢", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "numbers-race", title: "Number Race", desc: "Match Dangme numbers to numerals fast.", href: "/app/numbers/race", emoji: "⚡", tone: "from-warning-500/20 to-warning-500/5" },
      { key: "math", title: "Math", desc: "Solve sums — symbols stay the same.", href: "/app/math", emoji: "📐", tone: "from-info-500/20 to-info-500/5" },
      { key: "currency", title: "Currency", desc: "The historic cowrie-shell money system.", href: "/app/currency", emoji: "💰", tone: "from-gold-400/25 to-gold-600/10" },
    ],
  },
  {
    key: "grammar",
    title: "LANGUAGE AND PHONOLOGY",
    hint: "Put words together the Dangme way.",
    description: "Sentences, verbs, noun classes and everyday phrases.",
    emoji: "🧱",
    tone: "from-kente-500/25 to-info-500/10",
    games: [
      { key: "sentence-builder", title: "Sentence Builder", desc: "Arrange words into a correct Dangme sentence.", href: "/app/sentence-builder", emoji: "🧱", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "fillblank", title: "Fill in the Blank", desc: "Complete the sentence with the missing word.", href: "/app/quiz/fillblank", emoji: "✏️", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "verbs", title: "Verb Conjugation", desc: "Change the verb to match the tense.", href: "/app/quiz/verbs", emoji: "🔁", tone: "from-info-500/20 to-info-500/5" },
      { key: "noun-class", title: "Noun Classes", desc: "Learn how Dangme groups nouns.", href: "/app/quiz/noun-class", emoji: "📦", tone: "from-gold-400/25 to-gold-600/10" },
      { key: "preposition", title: "Prepositions", desc: "Choose the preposition that fits.", href: "/app/quiz/preposition", emoji: "🧭", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "time", title: "Time & Seasons", desc: "Days, months, seasons and time words.", href: "/app/quiz/time", emoji: "🗓️", tone: "from-info-500/20 to-info-500/5" },
      { key: "marketplace", title: "Marketplace Talk", desc: "Real-life Dangme for market, street and home.", href: "/app/quiz/marketplace", emoji: "🧺", tone: "from-warning-500/20 to-warning-500/5" },
    ],
  },
  {
    key: "sciences",
    title: "SCIENCES",
    hint: "Look, identify and learn the living world.",
    description: "Pictures, animals, plants and everyday things.",
    emoji: "🔬",
    tone: "from-kente-500/25 to-info-500/10",
    games: [
      { key: "picture", title: "Picture Game", desc: "Connect what you see with the Dangme word.", href: "/app/picture", emoji: "📷", tone: "from-info-500/20 to-info-500/5" },
    ],
  },
  {
    key: "puzzles",
    title: "SURVIVAL",
    hint: "Think fast, spell well, solve the grid.",
    description: "Puzzles, timed typing and word-search challenges.",
    emoji: "🧩",
    tone: "from-warning-500/25 to-clay-500/10",
    games: [
      { key: "boggle", title: "Boggle", desc: "Trace adjacent tiles to build Dangme words.", href: "/app/boggle", emoji: "🔤", tone: "from-kente-500/20 to-kente-500/5" },
      { key: "crossword", title: "Crossword", desc: "Fill the grid from clues and Dangme answers.", href: "/app/crossword", emoji: "🧩", tone: "from-clay-400/20 to-clay-600/10" },
      { key: "typing", title: "Typing Sprint", desc: "Type Dangme words exactly — accents count.", href: "/app/typing", emoji: "⌨️", tone: "from-info-500/20 to-info-500/5" },
      { key: "daily-challenge", title: "Daily Challenge", desc: "One fresh challenge every day.", href: "/app/quiz/daily-challenge", emoji: "🌅", tone: "from-gold-400/25 to-gold-600/10" },
    ],
  },
  {
    key: "explore",
    title: "EXPLORE",
    hint: "Browse, listen and read slowly.",
    description: "Browse words, hear them spoken, and listen to folk tales.",
    emoji: "🧭",
    tone: "from-gold-500/25 to-kente-500/10",
    games: [
      { key: "study", title: "Study Mode", desc: "Browse words, hear them spoken, and revise.", href: "/app/study", emoji: "💭", tone: "from-gold-400/25 to-gold-600/10" },
      { key: "orature", title: "Orature", desc: "Dangme folk tales told by Kenney Nyanya.", href: "/app/orature", emoji: "🧾", tone: "from-clay-400/25 to-clay-600/10" },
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
