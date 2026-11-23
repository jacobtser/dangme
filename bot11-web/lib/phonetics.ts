// The complete Study phonetics chart, generated from the **Layman** sheet of
// Dangme Phonetics.xlsx. Regenerate with:
//
//   py -3.9 build_phonetics_data.py
//
// Do not hand-edit phoneticsLayman.json — edit the workbook and regenerate.

import chart from "./phoneticsLayman.json";

export type PhoneticFamily = {
  id: string;
  label: string;
  description: string;
  start: number;
  end: number;
  columns: string[];
};

export type PhoneticRow = {
  onset: string;
  group: "single" | "cluster";
  cells: string[];
};

export type PhoneticChart = {
  source: string;
  sheet: string;
  description: string;
  counts: {
    onsets: number;
    single_onsets: number;
    cluster_onsets: number;
    vowel_spellings: number;
    syllables: number;
    unique_sounds: number;
  };
  families: PhoneticFamily[];
  rows: PhoneticRow[];
};

export const PHONETIC_CHART = chart as PhoneticChart;
export const PHONETIC_FAMILIES = PHONETIC_CHART.families;
export const PHONETIC_ROWS = PHONETIC_CHART.rows;
export const PHONETIC_COUNTS = PHONETIC_CHART.counts;

/** The syllables for one onset in one vowel family, in chart order. */
export function familyCells(row: PhoneticRow, family: PhoneticFamily): string[] {
  return row.cells.slice(family.start, family.end);
}
