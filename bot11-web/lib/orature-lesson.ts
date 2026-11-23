import { TSITSI_PARTS, type LessonPart } from "./orature-tsitsi-text";

export type LessonTerm = { term: string; body: string; dangme?: boolean };
export type MoralLesson = { title: string; body: string };
export type LiteraryDevice = { name: string; body: string; where: string };
export type Observation = { title: string; body: string; reading?: boolean };
export type VocabGroup = { words: string; meaning: string };
export type ComprehensionQuestion = { question: string; answer: string };
export type GlanceStep = { title: string; body: string };
export type PatternReplacement = { word: string; meaning: string };

export type OratureLesson = {
  id: string;
  path: string;
  title: string;
  englishTitle: string;
  kicker: string;
  subtitle: string;
  storyteller: string;
  welcome: string;
  terms: LessonTerm[];
  howTo: string[];
  glance: { summary: string; steps: GlanceStep[] };
  fullTextIntro: string;
  parts: LessonPart[];
  languageNotes: LessonTerm[];
  morals: MoralLesson[];
  devices: LiteraryDevice[];
  observationsIntro: string;
  observations: Observation[];
  vocabulary: VocabGroup[];
  pattern: {
    frame: string;
    english: string;
    body: string;
    replacements: PatternReplacement[];
    closing: string;
    closingEnglish: string;
  };
  practice: string[];
  discussion: string[];
  comprehension: ComprehensionQuestion[];
  remember: { body: string; dangme: string; english: string };
};

export const TSITSI_LESSON_ID = "tsitsi-kaka-dodom";
export const TSITSI_LESSON_PATH = "/app/orature/tsitsi-kaka-dodom";

export const tsitsiKakaDodomLesson: OratureLesson = {
  id: TSITSI_LESSON_ID,
  path: TSITSI_LESSON_PATH,
  title: "Tsítsí Kaka Dódómĩ́",
  englishTitle: "The Song of Unity",
  kicker: "A Dangme orature lesson",
  subtitle: "The story, its meaning and its craft",
  storyteller: "Kenney Nyanya",
  welcome:
    "This is a story that was made to be heard, sung and answered, not only read. In this lesson you will follow the tale line by line in Dangme with the English beside it, discover the lessons it teaches, learn to name the devices that make it work, and practise some of its words and sentence patterns yourself.",
  terms: [
    {
      term: "Orature",
      body: "Literature that is spoken, sung and performed rather than written down.",
    },
    {
      term: "Cante-fable",
      body: "A story told in prose that keeps breaking into song.",
    },
    {
      term: "Refrain",
      body: "A line or phrase that returns again and again, like the chorus of a song.",
    },
    {
      term: "Ideophone",
      body: "A word that imitates a sound or sensation. In this tale, the calls tsítsí, káká and dódó are ideophones.",
    },
  ],
  howTo: [
    "Read “The story at a glance” so you know where the tale is going.",
    "Read the full text aloud, one Dangme line at a time, then read the English beneath it.",
    "Read the language notes to see why the English is worded as it is.",
    "Study the moral lessons, the literary devices and the serious observations.",
    "Finish with the vocabulary, the sentence pattern, the practice steps and the questions.",
  ],
  glance: {
    summary:
      "Three creatures live together in harmony. One sings chichi, one sings kaka, one sings dodo, and a farmer who loves their song feeds them from the crops of his farm. When each begins to claim, “It is because of me that we have food,” they quarrel and part. Alone, each is ignored, threatened or attacked. They return, settle their differences, sing as one, and the farmer welcomes them with joy and food. The storyteller then turns to you with the lesson: kákē peemĩ̄ lɛ hĩ, it is unity that is good.",
    steps: [
      {
        title: "Opening unity",
        body: "Three creatures sing as one and are fed.",
      },
      {
        title: "The quarrel",
        body: "Each claims to be the real provider.",
      },
      {
        title: "Three trials",
        body: "Each goes alone, and the trials grow harder.",
      },
      {
        title: "Realisation and reconciliation",
        body: "They see that the song is good only when sung as one.",
      },
      {
        title: "Restored abundance",
        body: "The farmer welcomes them and feeds them.",
      },
      {
        title: "The lesson for living",
        body: "The storyteller tells you directly how to live.",
      },
    ],
  },
  fullTextIntro:
    "Read each Dangme line aloud first, then read the English beneath it, shown in italics. The Dangme is given exactly as it is told. The English follows the meaning rather than translating word for word. Where the English keeps “oo” or “ooh”, it is carrying the storyteller’s call across to you. The text is divided into eight parts.",
  parts: TSITSI_PARTS,
  languageNotes: [
    {
      term: "lohwe",
      body: "“Creature,” not only “animal.” The three singers perch and fly, so they behave like birds. “Creature” keeps the wide meaning of lohwe without hiding what they do.",
      dangme: true,
    },
    {
      term: "pɛmĩ̄",
      body: "“Singing” and “melody.” The same word names the creatures’ shared song in Part 2 and each one’s own tune later. That is why the English first says “their singing together” and then “my melody” when each creature claims the song for itself.",
      dangme: true,
    },
    {
      term: "Three verbs for one quarrel",
      body: "sɛ a kpɛtí means a dispute arises, sɛ̃ɛ̃́ a kpɛtí means to settle it, and dla a kpɛtí means to reconcile. Together they tell the whole life of a quarrel: it breaks out, it is settled, it is healed.",
    },
    {
      term: "piɛ bɔɔ́",
      body: "“Nearly.” It appears three times, each at a near disaster: Kaka nearly cut, and Dodo nearly has his leg broken, told twice.",
      dangme: true,
    },
    {
      term: "Four crops",
      body: "koko is cocoa, ngmã̄ is millet, blɛfó is maize and omɔ̃́ is rice (also written mɔ̃́). The farmer grows all four, and all four are poured out for the creatures.",
    },
    {
      term: "a tɔ",
      body: "“They are satisfied.” The food leaves them full and content, which is why they go away at peace.",
      dangme: true,
    },
    {
      term: "The farmer’s welcome",
      body: "The words “Where have you been?” could sound like a gentle complaint. But he is delighted: he dances and feeds them. The English therefore reads it as a joyful greeting. In performance, the storyteller’s tone makes this clear.",
    },
    {
      term: "oo and ooh",
      body: "This is a call that draws the listener in. English has no single equivalent, so the English keeps it.",
    },
    {
      term: "“It” and “he”",
      body: "The creatures are called “it” and the farmer is called “he.”",
    },
  ],
  morals: [
    {
      title: "Unity produces what division cannot",
      body: "The farmer rewards the three voices together and turns away from them apart. The reward is food, not only praise.",
    },
    {
      title: "Pride in “my part” destroys the whole",
      body: "The quarrel begins when each creature claims to be the real provider. Claiming sole credit for shared work breaks the work.",
    },
    {
      title: "No one is self-sufficient",
      body: "Each melody is incomplete alone, and the creatures learn this only by trying alone.",
    },
    {
      title: "Learning from another’s experience is cheaper than learning from your own pain",
      body: "Chichi returns worn out, yet Kaka still says, “it is my melody that sounds sweet.” Kaka returns frightened, yet Dodo still says, “Did I not tell you?” Dodo is the one who ends up with a stone thrown at him.",
    },
    {
      title: "Reconciliation takes humility",
      body: "The creatures return, settle (sɛ̃ɛ̃́) and make peace (dla). Nobody is punished for coming back.",
    },
    {
      title: "Unity is a way of living, not only a way of singing",
      body: "The closing lines apply the lesson to sibling, friend, father, wife, child and co-worker.",
    },
  ],
  devices: [
    {
      name: "Refrain",
      body: "A line that returns at intervals. Tsítsí kaka dódóm… kákē peemĩ̄ lɛ hĩ opens, interrupts and closes the tale. It holds the structure together and states the theme in sound.",
      where: "Parts 1, 6, 7 and 8",
    },
    {
      name: "Onomatopoeia",
      body: "Words that imitate sounds. Tsítsí, káká and dódó are the creatures’ calls and also their names, so each character is nothing but its sound. That makes each one easy to remember.",
      where: "Parts 2 and 5",
    },
    {
      name: "Anthropomorphism (personification)",
      body: "The creatures speak, boast, fear and forgive. This is the central fable device, and it lets the audience judge human behaviour from a safe distance.",
      where: "Parts 4 and 5",
    },
    {
      name: "Allegory",
      body: "A story whose characters stand for something beyond themselves. The three creatures can stand for siblings, families, groups or colleagues. The farmer stands for the community or provider whose approval makes the work worthwhile.",
      where: "The whole tale",
    },
    {
      name: "Extended metaphor",
      body: "One image carried through the whole piece: harmony in song stands for harmony in society.",
      where: "The whole tale",
    },
    {
      name: "The rule of three, with escalation",
      body: "Three creatures make three boasts and face three trials. Chichi is ignored, Kaka is threatened with a machete (dadé), and Dodo has a stone (tɛ́) thrown at him. The stakes rise at each step.",
      where: "Parts 2, 4 and 5",
    },
    {
      name: "Incremental repetition",
      body: "The same sequence is repeated with small changes: the creature goes to the farm, perches, sings and comes back to report. The pattern teaches the audience what to expect, so the changes carry the meaning.",
      where: "Part 5",
    },
    {
      name: "Parallelism and anaphora",
      body: "Repeated sentence frames. E mãã́ mĩ … púé sĩ̄ (“he would pour…”) runs through the list of crops, and K’ó kɛ ó … ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké (“if you live with…, you must unite”) runs through the closing lesson.",
      where: "Parts 3 and 8",
    },
    {
      name: "Rhetorical question and direct address",
      body: "The storyteller speaks straight to you: o nṹ? (“you hear?”) and Nyɛ̃ blá nɛ̃́ nyɛ̃ tsṹ ɔ̃ nĩ́? (“do you work together?”). Particles like oo and hwɛ́ (“behold”) keep the listener engaged. Tales like this are commonly performed with the audience answering the storyteller, although a written text cannot show that.",
      where: "Parts 1, 6 and 8",
    },
    {
      name: "Ring composition",
      body: "The beginning and end mirror each other. The tale opens in unity, passes through division and returns to unity, so the ending feels like coming home.",
      where: "Parts 1 and 8",
    },
    {
      name: "Irony",
      body: "Each creature insists it is the provider, yet each is ignored when alone. Dodo’s “Did I not tell you?” comes just before he is hit by a stone.",
      where: "Parts 4 and 5",
    },
    {
      name: "Sound as duration",
      body: "The long trails of dots after ká, kákáká, ká… stretch the performance to show how long the creature sang in vain.",
      where: "Part 5",
    },
    {
      name: "Epimythium",
      body: "A moral stated openly at the end. Wa nã kã́ã́… (“we realised that…”) turns the story into explicit teaching.",
      where: "Part 8",
    },
    {
      name: "Possible wordplay",
      body: "Kákē means “one,” and it is the root of kákē peemĩ̄ (“unity,” literally making-one). The narration says kákē pɛ ké tsítsí, kákē pɛ ké káká, kákē pɛ ké dódó (“one sang chichi, one sang kaka, one sang dodo”), and the reunion ends n’ã pee kákē (“they became one”). The word for “one” also sounds close to the second creature’s call, káká. Whether this echo is deliberate is an open question you can raise with Dangme speakers and elders.",
      where: "Parts 2 and 6",
    },
  ],
  observationsIntro:
    "Some of these are facts about the text and some are readings of it. Where a point is a reading, it says so.",
  observations: [
    {
      title: "The ethic is practical, not only moral",
      body: "Unity is tied to food, work and survival. This is communal pragmatism: cooperation matters because it feeds people.",
    },
    {
      title: "The lesson is discovered, not imposed",
      body: "No elder or authority steps in. The creatures arrive at the truth together (a ba nã kãã́, “they came to realise”). Many oral traditions teach this way: experience first, then reflection.",
    },
    {
      title: "Honest reporting of failure makes the cure possible",
      body: "Each creature returns and tells the others what happened. Shared failure becomes shared knowledge. The tragedy is that the next creature does not listen.",
    },
    {
      title: "A critical reading: the farmer holds the power",
      body: "The creatures must please him to eat, and his raised machete and thrown stone go unquestioned. The tale teaches the weaker party to organise and cooperate in order to survive, and it does not ask whether the arrangement is fair. This is a reading, not a claim about what the tellers intended.",
      reading: true,
    },
    {
      title: "The farmer is not a villain",
      body: "When the creatures return in harmony, he welcomes them warmly and feeds them. He acts as the audience whose response judges the performance.",
    },
    {
      title: "The tale is a living tradition",
      body: "The closing lesson moves from kin (sibling, father, wife, child) to non-kin (friend, co-worker), which suggests the moral is being updated for how people live and work today. This is typical of living oral performance, where the moral gets reapplied to the listeners’ own lives.",
    },
    {
      title: "Writing loses part of the piece",
      body: "Tone, melody, pacing, stretched notes and any audience response are all lost on the page. Read the text as a score for a performance.",
    },
  ],
  vocabulary: [
    {
      words: "kákē",
      meaning: "One. kákē peemĩ̄ is unity, literally making-one.",
    },
    {
      words: "pee",
      meaning: "To make, do or become, as in n’ã pee kákē, “they became one.”",
    },
    {
      words: "pɛ · pɛmĩ̄",
      meaning: "To sing or sound; melody, singing.",
    },
    {
      words: "hĩ",
      meaning: "Good. Kákē peemĩ̄ lɛ hĩ: it is unity that is good.",
    },
    {
      words: "lohwe · hĩsĩ̄",
      meaning: "Creature, animal; to live, to dwell.",
    },
    {
      words: "nyũmũ̄ · akuafo · ngmɔ̃̄",
      meaning: "Man; farmer; farm, field.",
    },
    {
      words: "koko · ngmã̄ · blɛfó · omɔ̃́",
      meaning: "Cocoa; millet; maize; rice (omɔ̃́ is also written mɔ̃́).",
    },
    {
      words: "ye · púé sĩ̄ · tɔ",
      meaning: "To eat; to pour down; to be satisfied.",
    },
    {
      words: "hwɛ · hluu",
      meaning: "Behold, look; much, for a long time.",
    },
    {
      words: "ba · ya · dé · nã",
      meaning: "To come; to go; to tell; to see, to realise.",
    },
    {
      words: "kpɛtí · sɛ̃ɛ̃́ · dla",
      meaning: "Quarrel, dispute; to settle; to reconcile.",
    },
    {
      words: "dadé · tɛ́ · nãnē",
      meaning: "Machete; stone; leg.",
    },
    {
      words: "nyɛ̃mĩ́ · tsɛ̄ · yo · bí · hũɛ̃́",
      meaning: "Sibling; father; wife; child; friend.",
    },
    {
      words: "domĩ̄ · blɛoo · nṹ",
      meaning: "Dance; slowly; hear.",
    },
  ],
  pattern: {
    frame: "K’ó kɛ ó [person] lɛ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké.",
    english: "If you live with your [person], you must be united.",
    body: "Replace [person] with one of the words below, and say the sentence aloud each time. Then close it the way the storyteller does: Kákē peemĩ̄ lɛ hĩ oo, “it is unity that is good.” The lines in Part 8 differ in small ways from one another, and those small differences are part of the storyteller’s variation, so listen for them.",
    replacements: [
      { word: "nyɛ̃mĩ́", meaning: "sibling" },
      { word: "tsɛ̄", meaning: "father" },
      { word: "yo", meaning: "wife" },
      { word: "bí", meaning: "child" },
      { word: "hũɛ̃́", meaning: "friend" },
    ],
    closing: "Kákē peemĩ̄ lɛ hĩ oo.",
    closingEnglish: "It is unity that is good.",
  },
  practice: [
    "Read it aloud slowly, three times. Dangme is a spoken tradition, so let the tones and the stretched sounds guide your voice.",
    "Count the refrain. Mark every place where Tsítsí kaka dódóm or Kákē peemĩ̄ lɛ hĩ returns, and notice what comes just before each return.",
    "Split the roles. Let three voices take tsítsí, káká and dódó, and let a fourth tell the story. Bring all three voices together at the reconciliation in Part 6.",
    "Use the sentence pattern. Say the Part 8 frame about the people in your own life.",
    "Retell the tale in your own words. Keep the six steps in order, and finish with the lesson.",
  ],
  discussion: [
    "Why do you think the storyteller makes each creature fail in a different way?",
    "Which creature’s trial is the hardest to bear, and why?",
    "What does it say about the farmer that he feeds the creatures only when they sing together?",
    "When have you seen a shared effort fall apart because each person claimed the credit?",
    "Why does the storyteller end with a list of relationships instead of repeating the story’s moral once?",
    "What is lost when a performed tale is written down, and what is gained?",
  ],
  comprehension: [
    {
      question: "What does each of the three creatures sing?",
      answer:
        "Chichi sings “chichi,” Kaka sings “kaka,” and Dodo sings “dodo.”",
    },
    {
      question: "What starts the quarrel?",
      answer:
        "Each creature claims, “It is because of me that we have food to eat.”",
    },
    {
      question: "What happens to each creature when it goes to the farm alone?",
      answer:
        "Chichi is ignored. Kaka is threatened with a machete. Dodo has a stone thrown at him and very nearly has his leg broken.",
    },
    {
      question: "What does the farmer do when the three sing together?",
      answer:
        "He welcomes them with joy, dances, and pours out rice, cocoa, millet and maize for them.",
    },
    {
      question: "Which line states the moral of the tale?",
      answer: "Kákē peemĩ̄ lɛ hĩ, “it is unity that is good.”",
    },
  ],
  remember: {
    body: "One voice may be sweet, but the farmer, the creatures and the whole community are fed when the voices sing as one.",
    dangme: "Kákē peemĩ̄ lɛ hĩ. Tsítsí kaka dódóm!",
    english: "It is unity that is good. Chichi kaka dodom!",
  },
};
