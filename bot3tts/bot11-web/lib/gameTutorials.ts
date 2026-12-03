export type GameTutorial = {
  how: string;
  study: { label: string; href: string }[];
};

const DEFAULT_TUTORIAL: GameTutorial = {
  how: "Read the prompt carefully, choose or type your answer, and use the feedback to learn the pattern before the next round.",
  study: [{ label: "Study modules", href: "/app/study" }],
};

const BY_PATH: Array<{ match: (p: string) => boolean; tutorial: GameTutorial }> = [
  { match: (p) => p.includes("/word-match"), tutorial: { how: "Match each English word on the left with the correct Dangme word on the right. Tap one English word, then tap its Dangme match. Use Concrete nouns to learn by category, or Words for general vocabulary.", study: [{ label: "Vocabulary & Picture Library", href: "/app/study?tab=pictures" }, { label: "Example words", href: "/app/study?tab=examples" }] } },
  { match: (p) => p.includes("/memory"), tutorial: { how: "Flip cards and find matching pairs. Each pair has a Dangme word and its English meaning. Remember positions and match all pairs.", study: [{ label: "Vocabulary examples", href: "/app/study?tab=examples" }, { label: "Picture Library", href: "/app/study?tab=pictures" }] } },
  { match: (p) => p.includes("/typing"), tutorial: { how: "Words fall from the top. Type the Dangme word exactly before it reaches the red zone. Accents and tone marks count. Faster correct answers score more.", study: [{ label: "Phonetics & tone marks", href: "/app/study?tab=phonetics" }, { label: "Example words", href: "/app/study?tab=examples" }] } },
  { match: (p) => p.includes("/spelling"), tutorial: { how: "Listen to or read the word clue, then spell the Dangme word correctly. Use tone marks where needed. You can ask for the English meaning, but it may cost points.", study: [{ label: "Phonetics", href: "/app/study?tab=phonetics" }, { label: "Example words", href: "/app/study?tab=examples" }] } },
  { match: (p) => p.includes("/hangman"), tutorial: { how: "Guess the hidden Dangme word letter by letter. Each wrong guess costs a chance. Use the meaning clue to think of the right word.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Phonetics", href: "/app/study?tab=phonetics" }] } },
  { match: (p) => p.includes("/numbers/race"), tutorial: { how: "Match Dangme numbers to numerals as fast as you can. Read or listen carefully and pick the correct pair before time runs out.", study: [{ label: "Numbering", href: "/app/study?tab=numbering" }] } },
  { match: (p) => p.includes("/numbers"), tutorial: { how: "Read or listen to the number prompt and choose the correct answer. Pay attention to Dangme number words and place values.", study: [{ label: "Numbering", href: "/app/study?tab=numbering" }] } },
  { match: (p) => p.includes("/math"), tutorial: { how: "Solve the math problem. Math symbols stay the same; the numbers/answers may be in Dangme. Work out the calculation, then choose the correct answer.", study: [{ label: "Numbering", href: "/app/study?tab=numbering" }] } },
  { match: (p) => p.includes("/currency"), tutorial: { how: "Convert between historic Dangme cowry units and related currency values. Read the units carefully - they are not the same currency. Choose the value that matches the conversion.", study: [{ label: "Currency study", href: "/app/study?tab=currency" }] } },
  { match: (p) => p.includes("/quiz/minimal-pairs"), tutorial: { how: "Listen to the basic phonetic and choose the exact intonation you heard. Options use the same base with different intonations: plain/falling, nasal/nasal-falling, rising, macron, nasal-rising, nasal-macron.", study: [{ label: "Phonetics", href: "/app/study?tab=phonetics" }] } },
  { match: (p) => p.includes("/quiz/scramble"), tutorial: { how: "Unscramble the letters to form the correct Dangme word. Use the meaning clue if shown. As levels increase, words get harder.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Phonetics", href: "/app/study?tab=phonetics" }] } },
  { match: (p) => p.includes("/quiz/flashcard") || p.includes("/vocab"), tutorial: { how: "Read the Dangme word or sentence and choose the correct English meaning. Use the tone marks and context to pick the closest meaning.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Picture Library", href: "/app/study?tab=pictures" }] } },
  { match: (p) => p.includes("/quiz/synonyms"), tutorial: { how: "Read the word and its meaning, then choose the option with the same meaning. Watch for close alternatives - only one is the best synonym.", study: [{ label: "Example words", href: "/app/study?tab=examples" }] } },
  { match: (p) => p.includes("/quiz/antonym"), tutorial: { how: "Find the opposite (antonym) or the word that fits the meanings (homonym), depending on the mode. Read the meaning clue carefully before choosing.", study: [{ label: "Example words", href: "/app/study?tab=examples" }] } },
  { match: (p) => p.includes("/quiz/verbs"), tutorial: { how: "Choose the correct verb form for the sentence or tense. Pay attention to the subject and time cue.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Syllabi", href: "/app/study?tab=syllabus" }] } },
  { match: (p) => p.includes("/quiz/preposition"), tutorial: { how: "Pick the preposition that best completes the sentence. Read the full sentence and imagine the position/relationship.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Syllabi", href: "/app/study?tab=syllabus" }] } },
  { match: (p) => p.includes("/quiz/noun-class"), tutorial: { how: "Identify the noun class or the correct form for the noun. Look at the noun's meaning and pattern.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Syllabi", href: "/app/study?tab=syllabus" }] } },
  { match: (p) => p.includes("/quiz/time"), tutorial: { how: "Answer questions about days, months, seasons, and time words in Dangme. Read the prompt and pick the correct term.", study: [{ label: "Study examples", href: "/app/study?tab=examples" }, { label: "Syllabi", href: "/app/study?tab=syllabus" }] } },
  { match: (p) => p.includes("/quiz/marketplace") || p.includes("/quiz/market"), tutorial: { how: "Choose the best Dangme response for a real-life survival situation. Read the situation, then pick the response that fits naturally and politely.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Syllabi", href: "/app/study?tab=syllabus" }] } },
  { match: (p) => p.includes("/sentence-builder"), tutorial: { how: "Arrange the words into the correct Dangme sentence order. Tap/click words to build the sentence, then submit.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Syllabi", href: "/app/study?tab=syllabus" }] } },
  { match: (p) => p.includes("/picture"), tutorial: { how: "Look at the picture and choose the correct Dangme word, or match the word to the picture. Use the hint if you need the English name.", study: [{ label: "Picture Library", href: "/app/study?tab=pictures" }, { label: "Example words", href: "/app/study?tab=examples" }] } },
  { match: (p) => p.includes("/boggle") || p.includes("/crossword") || p.includes("/word-ladder"), tutorial: { how: "Solve the word puzzle by forming or finding correct Dangme words. Use clues carefully and check spelling/tone marks.", study: [{ label: "Example words", href: "/app/study?tab=examples" }, { label: "Phonetics", href: "/app/study?tab=phonetics" }] } },
];

export function tutorialForPath(pathname: string): GameTutorial {
  const found = BY_PATH.find((x) => x.match(pathname));
  return found?.tutorial ?? DEFAULT_TUTORIAL;
}
