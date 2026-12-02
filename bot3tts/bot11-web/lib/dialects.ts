/**
 * The seven Dangme dialects offered as choices (owner decision, 2026-12-02).
 *
 * This is the usual linguistic grouping of Dangme (ISO 639-3 `ada`): Ada,
 * Nugo (Ningo), Gbugbla (Prampram), Se (Shai), Osudoku, Krobo and Kpone.
 * Krobo is one dialect spoken in both Yilo and Manya Krobo. Families move and
 * speakers often understand several varieties. Keep the list at seven unless
 * the owner asks for a change.
 */

export type DialectId =
  | "ada"
  | "ningo"
  | "prampram"
  | "shai"
  | "osudoku"
  | "krobo"
  | "kpone";

export type Dialect = {
  id: DialectId;
  label: string;
  area: string;
  /** Short, factual note shown under the choice. */
  note: string;
};

export const DIALECTS: Dialect[] = [
  {
    id: "ada",
    label: "Ada",
    area: "Ada Traditional Area",
    note: "Ada, Big Ada, Ada Foah and the surrounding coastal and island communities.",
  },
  {
    id: "ningo",
    label: "Ningo (Nugo)",
    area: "Ningo Traditional Area",
    note: "Old Ningo, New Ningo and nearby coastal communities.",
  },
  {
    id: "prampram",
    label: "Prampram (Gbugbla)",
    area: "Prampram Traditional Area",
    note: "Prampram (Gbugbla) and the surrounding coastal area.",
  },
  {
    id: "shai",
    label: "Shai (Se)",
    area: "Shai Traditional Area",
    note: "Dodowa, Agomeda, Ayikuma and the wider Shai hills area.",
  },
  {
    id: "osudoku",
    label: "Osudoku",
    area: "Osudoku Traditional Area",
    note: "Asutsuare, Volivo and communities along the lower Volta.",
  },
  {
    id: "krobo",
    label: "Krobo",
    area: "Yilo Krobo and Manya Krobo",
    note: "Somanya, Odumase Krobo, Kpong and the Krobo communities.",
  },
  {
    id: "kpone",
    label: "Kpone",
    area: "Kpone Traditional Area",
    note: "Kpone and the surrounding coastal communities near Tema.",
  },
];

export const DIALECT_IDS = DIALECTS.map((dialect) => dialect.id);

/** Earlier builds split Krobo into its two states; both are now "krobo". */
const LEGACY_DIALECT_IDS: Record<string, DialectId> = {
  "yilo-krobo": "krobo",
  "manya-krobo": "krobo",
};

export function dialectById(id: string | null | undefined): Dialect | null {
  if (!id) return null;
  const current = LEGACY_DIALECT_IDS[id] ?? id;
  return DIALECTS.find((dialect) => dialect.id === current) ?? null;
}

export function dialectLabel(id: string | null | undefined): string {
  return dialectById(id)?.label ?? "";
}

export function isDialectId(value: unknown): value is DialectId {
  return typeof value === "string" && DIALECT_IDS.includes(value as DialectId);
}

/**
 * Dangme home areas offered on the profile ("where do you come from").
 *
 * This is a list of places, not dialects: it includes every Dangme
 * traditional area (Kpone as well as both Krobo states) plus two catch-all
 * choices. Stored as the label text so older free-text answers still display.
 */
export const DANGME_AREAS: string[] = [
  "Ada",
  "Ningo (Nugo)",
  "Prampram (Gbugbla)",
  "Kpone",
  "Shai (Se)",
  "Osudoku",
  "Yilo Krobo",
  "Manya Krobo",
  "Elsewhere in Ghana",
  "Outside Ghana",
];
