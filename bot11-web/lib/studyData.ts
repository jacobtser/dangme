// Static reference data for the Study page.
//
// Mirrors templates/study.html in the Flask app so the two front-ends teach
// exactly the same material. Keep the diacritics intact — they are meaningful
// in Dangme (tone + nasalisation).

export type VowelGroup = {
  /** Anchor id (stable key). */
  id: string;
  /** Cards to render, one syllable per entry. */
  chars: string[];
  /** Human readable group name. */
  title: string;
};

const VOWEL_BASIC = ["a", "e", "ɛ", "i", "o", "ɔ", "u"];
const VOWEL_HIGH = ["á", "é", "ɛ́", "í", "ó", "ɔ́", "ú"];
const VOWEL_LOW = ["à", "è", "ɛ̀", "ì", "ò", "ɔ̀", "ù"];
const VOWEL_MACRON = ["ā", "ē", "ɛ̄", "ī", "ō", "ɔ̄", "ū"];
const VOWEL_NASAL = ["ã", "ɛ̃", "ĩ", "ɔ̃", "ũ"];
const VOWEL_NASAL_HIGH = ["ã́", "ɛ̃́", "ĩ́", "ɔ̃́", "ṹ"];
const VOWEL_NASAL_BAR = ["ã̄", "ɛ̄", "ĩ̄", "ɔ̄", "ũ̄"];

// Plain and low-tone spellings sound the same, so they share one card.
const VOWEL_PLAIN_LOW = VOWEL_BASIC.map((v, i) => `${v} / ${VOWEL_LOW[i]}`);

export const VOWEL_GROUPS: VowelGroup[] = [
  { id: "plainlow", chars: VOWEL_PLAIN_LOW, title: "Plain / low" },
  { id: "high", chars: VOWEL_HIGH, title: "High tone" },
  { id: "macron", chars: VOWEL_MACRON, title: "Level tone" },
  { id: "nasal", chars: VOWEL_NASAL, title: "Nasal" },
  { id: "nasalhigh", chars: VOWEL_NASAL_HIGH, title: "Nasal + high" },
  { id: "nasalbar", chars: VOWEL_NASAL_BAR, title: "Nasal + level" },
];

export const CONSONANTS = ["b", "d", "f", "g", "h", "j", "k", "l", "m", "n", "p", "r", "s", "t", "v", "w", "y", "z"];

export const CONSONANT_DESC: Record<string, string> = {
  b: 'as in "bed"',
  d: 'as in "dog"',
  f: 'as in "fun"',
  g: 'as in "go"',
  h: 'as in "hat"',
  j: 'as in "jump"',
  k: 'as in "kite"',
  l: 'as in "love"',
  m: 'as in "man"',
  n: 'as in "no"',
  p: 'as in "pen"',
  r: 'as in "run"',
  s: 'as in "sun"',
  t: 'as in "top"',
  v: 'as in "van"',
  w: 'as in "we"',
  y: 'as in "yes"',
  z: 'as in "zoo"',
};

/**
 * The Layman sheet adds the labialised/velarised onsets that are written with
 * two or three letters. They are single Dangme sounds, not consonant clusters
 * pronounced letter by letter.
 */
export const CONSONANT_CLUSTERS = ["kp", "kpl", "ts", "tsl", "gb", "gbl", "ny", "nyl", "ng", "ngl", "ngm", "ngml"];

export const CONSONANT_CLUSTER_DESC: Record<string, string> = {
  kp: "kp, said together",
  kpl: "kpl, said together",
  ts: 'as in "cats"',
  tsl: "tsl, said together",
  gb: "gb, said together",
  gbl: "gbl, said together",
  ny: 'as in "canyon"',
  nyl: "ny + l, said together",
  ng: 'as in "sing"',
  ngl: "ng + l, said together",
  ngm: "ng + m, said together",
  ngml: "ng + ml, said together",
};

export type NumWord = { num: number; word: string };
export type Pair = { dg: string; en: string };

export const BASE_NUMS: { num: number; word: string }[] = [
  { num: 1, word: "kákē" },
  { num: 2, word: "ényɔ̃" },
  { num: 3, word: "étɛ̃̄" },
  { num: 4, word: "éywiɛ" },
  { num: 5, word: "énũɔ̃̄" },
  { num: 6, word: "ékpa" },
  { num: 7, word: "kpaagō" },
  { num: 8, word: "kpaanyɔ̃" },
  { num: 9, word: "nɛ̃̄ɛ̃̄" },
  { num: 10, word: "nyɔ̃ngmã́" },
];

/** 11 – 19: "nyɔ̃ngmã́ kɛ" + the unit. */
export const TEENS: { num: number; word: string }[] = Array.from({ length: 9 }, (_, i) => {
  const num = i + 11;
  return { num, word: `nyɔ̃ngmã́ kɛ ${BASE_NUMS[i].word}` };
});

export const TENS_LIST: { num: number; word: string }[] = [
  { num: 20, word: "nyĩngmí ényɔ̃" },
  { num: 30, word: "nyĩngmí étɛ̃̄" },
  { num: 40, word: "nyĩngmí éywiɛ" },
  { num: 50, word: "nyĩngmí énũɔ̃" },
  { num: 60, word: "nyĩngmí ékpa" },
  { num: 70, word: "nyĩngmí kpaagō" },
  { num: 80, word: "nyĩngmí kpaanyɔ̃" },
  { num: 90, word: "nyĩngmí nɛ̃̄ɛ̃̄" },
];

const HUNDRED_MULT = ["ényɔ̃", "étɛ̃̄", "éywiɛ", "énũɔ̃̄", "ékpa", "kpaagō", "kpaanyɔ̃", "nɛ̃̄ɛ̃̄"];

export const HUNDRED_ANCHORS: { num: number; word: string }[] = Array.from(
  { length: 9 },
  (_, i) => {
    const num = (i + 1) * 100;
    return { num, word: num === 100 ? "lafá" : `lafá ${HUNDRED_MULT[i - 1]}` };
  }
);

export const THOUSAND_ANCHORS: { num: number; word: string }[] = [
  { num: 1000, word: "akpé" },
  { num: 2000, word: "akpé ényɔ̃" },
  { num: 3000, word: "akpé étɛ̃̄" },
  { num: 4000, word: "akpé éywiɛ" },
  { num: 5000, word: "akpé énũɔ̃̄" },
  { num: 6000, word: "akpé ékpa" },
  { num: 7000, word: "akpé kpaagō" },
  { num: 8000, word: "akpé kpaanyɔ̃" },
  { num: 9000, word: "akpé nɛ̃̄ɛ̃̄" },
  { num: 10000, word: "akpé nyɔ̃ngmã́" },
  { num: 100000, word: "akpé lafá" },
  { num: 1000000, word: "ayɔ" },
];

export const EXAMPLE_VERBS: { dg: string; en: string }[] = [
  { dg: "bá", en: "come" },
  { dg: "hō", en: "go / leave" },
  { dg: "de", en: "say / tell" },
  { dg: "ye", en: "eat" },
  { dg: "dã", en: "drink" },
  { dg: "je", en: "remove / take off" },
  { dg: "pee", en: "do / make" },
  { dg: "nu", en: "hear" },
  { dg: "le", en: "know" },
  { dg: "sɔle", en: "pray" },
  { dg: "tsɔɔ", en: "show / teach" },
  { dg: "hã́", en: "give" },
  { dg: "gbe", en: "beat / kill" },
  { dg: "tsɛ́", en: "call" },
  { dg: "kpe", en: "gather / meet" },
  { dg: "fɔ́", en: "greet" },
  { dg: "do", en: "dance" },
  { dg: "nyɛ̃ɛ̃", en: "walk" },
  { dg: "bi", en: "ask" },
  { dg: "hla", en: "search / seek" },
  { dg: "ngma", en: "write" },
  { dg: "ka", en: "tempt / try / test" },
  { dg: "ká", en: "dry" },
  { dg: "kpá", en: "close / stop / finish" },
  { dg: "sɛ", en: "announce" },
  { dg: "gba", en: "divide / narrate / tell" },
  { dg: "tu fo", en: "flee / run" },
];

export const EXAMPLE_EVERYDAY: { dg: string; en: string }[] = [
  { dg: "we", en: "home / house" },
  { dg: "nyũ̄", en: "water" },
  { dg: "tso", en: "tree / wood" },
  { dg: "la", en: "fire" },
  { dg: "ngɛ", en: "be at / exist / have" },
  { dg: "kpakpa", en: "fine / good" },
  { dg: "sika", en: "money" },
  { dg: "tsũ̄", en: "room" },
  { dg: "mã", en: "town / country" },
  { dg: "ngo", en: "salt" },
  { dg: "hĩ", en: "be good / good" },
  { dg: "muɔ̄", en: "blood" },
  { dg: "agbo", en: "big / large" },
  { dg: "tsuo", en: "all / entirely" },
  { dg: "nɔ́ fɛɛ nɔ́", en: "everybody / everything" },
];

export const EXAMPLE_BODY: { dg: string; en: string }[] = [
  { dg: "yī", en: "head" },
  { dg: "hɛngmɛ", en: "eye" },
  { dg: "nya", en: "mouth" },
  { dg: "tue", en: "ear" },
  { dg: "nine", en: "arm / hand" },
  { dg: "nane", en: "foot / leg" },
  { dg: "tsui", en: "heart" },
  { dg: "he womi", en: "skin" },
  { dg: "lilɛ", en: "tongue" },
  { dg: "nyɛ̃", en: "mother" },
  { dg: "tsɛ̄", en: "father / owner" },
  { dg: "nyɛminyumu", en: "brother" },
  { dg: "nyɛmiyo", en: "sister" },
  { dg: "binyumu", en: "son" },
  { dg: "biyo", en: "daughter" },
  { dg: "weku", en: "family" },
  { dg: "huno", en: "husband" },
  { dg: "kɔni", en: "shoulder" },
];
