/**
 * The Dangme Terms & Conditions carried over verbatim from the original
 * platform's acceptance modal (`templates/index.html`, "Dangme Terms").
 *
 * The legal English text on /terms has since been expanded, so this keeps the
 * original Dangme version intact rather than machine-translating new clauses.
 * The page labels it as the original-language version and notes that English
 * is the current controlling text.
 */

export type TermsSection = {
  heading: string;
  body: string[];
  items?: string[];
};

export const DANGME_TERMS_UPDATED = "6 Maale 2025";

export const DANGME_TERMS_INTRO = {
  alert:
    "Enɛ ɔ he hĩã: Í kpá mo pɛɛ nɛ̃́ ó kãné nyãtsĩmĩní nɛ ɔ mɛ̃ loko ó tsṹ klã́mã́ã́ he nĩ́.",
  body:
    "Ké o bɔ̃́nĩ Dã́ngme Kãnélɔ he nĩ́tsṹmĩ ɔ̃, o kplɛ̃ nyãtsĩmĩní nɛ ɔ mɛ̃ a nɔ̃. Ké o kplɛ̃we a nɔ̃ɔ̃, mó kó tsũ ehe nĩ́.",
};

export const DANGME_TERMS: TermsSection[] = [
  {
    heading: "1. Heblɔhãmĩ kɛ Henĩ́tsṹmĩ",
    body: [
      "1.1. Wa hã́ Klã́mã́ã́ he blɔ̃ kɛ hã́ mo nĩ́ tsɛ ó nĩ́kasemĩ́ kɛ sukuu nĩ́kasemĩ́, sé pí jejuamĩ́.",
      "1.2. Mo kó wó klã́mã́ã́ kɛ pee mlaanɔ̃tɔ̃́mĩ nɔ̃́ko, nĩ́sɛ́nĩ́ aloo tsṹ henĩ́ ngɛ́ jejuamĩ mĩ.",
    ],
  },
  {
    heading: "2. klã́mã́ã́ gbĩ Heblɔngmɛ̃mĩ",
    body: [
      "2.1. Mṹnyuhĩ́ kulaa nɛ̃́ klã́mã́ã́ mã́ã́ tũ ɔ̃, o mãã wo kɛ kasénĩ́ pɛ́,enɛ ɔ mɛ̃ a piɛ he sé pí mɛ̃ pɛ;",
    ],
    items: [
      "Nĩ́hĩ a mĩhlamĩ",
      "Gbĩ nyãtsɔ̃ɔ̃mĩ mĩ",
      "Gbĩ kasémĩ",
      "Kosúmĩ yibaamĩ nɛ̃́ je tsuí faa mĩ",
    ],
  },
  {
    heading: "4. Nyãtsĩmĩhĩ",
    body: ["4.1. Mo kó:"],
    items: [
      "Gũ senyã gablɔ kpɛ̃kpɛ̃ɛ̃ nɔ̃ kɛ pee aloo gbɛ klã́mã́ã́",
      "Nylɔ̃́, pã́tã́ aloo pee klã́mã́ã́ hé nĩ́tsṹmĩ ekpã́ ko ké o bi we blɔ",
      "Wó mṹnyu nɛ̃́ klã́mã́ã́ mã hã́ mo ɔ kɛ ye jua",
      "kpale gbá, jua aloo jé klã́mã́ã́ he gbĩ ha ké ó blɔ we",
    ],
  },
  {
    heading: "5. Nɔ̃́tsɛ Blɔnyã",
    body: [
      "5.1. Nɔ̃́tsuaanɔ̃́ nɛ̃́ kɔ́ klã́mã́ã́ he ɔ ha pe ɔ klã́mã́ tsɛ ɔ nɔ̃",
      "5.2. klã́mã́ã́ peewe ó nɔ̃́ ké o ngɛ ehe nĩ́tsṹe.",
    ],
  },
  {
    heading: "6. Hejemĩ kɛ Hetohĩ a nyãbuamĩ",
    body: [
      "6.1. Klã́mã́ã́ mã nyɛ̃́ buá mṹnyuhi aloo hetohĩ a nyã kɛje ó nyɔ̃.",
      "6.2. Klã́mã́ã́ bé Nĩ́hĩ́ aloo hetohĩ nɛ̃́ kɔ́ ó he pɔtɛ̃ɛ̃ wóe lɛɛ jã o ngmã kɛ wo klã́mã́ã́ mĩ be nɛ̃́ o ngɛ o biɛ ngmãã.",
    ],
  },
  {
    heading: "7. Klã́mã́ã́ sekɛmĩ Sɛgbĩ",
    body: [
      "7.1. Klã́mã́ã́ mã ngɛ̃́ tsṹni be fɛ̃ɛ̃ be sé sĩwomĩ ko bé nɛ̃́ tsɔ̃ɔ̃ benɛ̃ e mãã tsṹnĩ́ yá tá.",
      "7.2. Klã́mã́ tsɛ ɔ wó we sĩ kãã klã́mã́ã bé:",
    ],
    items: [
      "Nyãgba nãã kɛ nĩ́kãnémĩ",
      "Nyãgba nã́e ngɛ blɔ ko blɔ ko nɔ̃",
    ],
  },
  {
    heading: "8. Mlaa Blɔnyã nĩ́tsṹmĩ́",
    body: [
      "8.1. Klã́mã́ tsɛ ɔ bé mlaanyã dae kɛ hã́ nĩ́pũɛ̃nĩ́ nɛ̃́ mãã je klã́mã́ã he nĩ́tsṹmĩmĩ aloo ó ngɛ̃́wé he nĩ́tsṹmĩ",
    ],
  },
  {
    heading: "9. Kpamĩ",
    body: [
      "9.1. Klã́mã́ tsɛ ɔ mã ngɛ̃́ tsĩ ó nyã ké o yí nyãtsĩmĩ ɔ̃ mɛ̃́ a nɔ̃.",
    ],
  },
  {
    heading: "10. Mlaa Kpakamĩ",
    body: ["10.1. Ghana mlahĩ mã kpaka nyãtsĩmĩ nĩ nɛ ɔ mɛ̃ a nɔ̃."],
  },
  {
    heading: "11. Nyãtsĩmĩ ɔ̃mɛ̃ tsáke mĩ",
    body: [
      "11.1. Klã́mã́ tsɛ ɔ mã ngɛ̃́ tsáke nyãtsĩmĩ ɔ̃mɛ̃ befɛ̃ɛ̃be. Ké o bɔ̃́nĩ Klã́mã́ã́ he nĩ́tsṹmĩ ɔ̃, o kplɛ̃ tsáke mĩhĩ nɛ̃́ ba nyãtsĩmĩní nɛ ɔ mɛ̃ a nɔ̃",
    ],
  },
];

export const DANGME_TERMS_CLOSING =
  "Ké o bɔ̃́nĩ klã́mã́ã́ he nĩ́tsṹmĩ ɔ̃, o mãnɔ̃mĩ́ kãã o kãné, nũ sĩsĩ nɛ̃ o kplɛ̃ nyãtsĩmĩ ɔ̃ mɛ̃ a nɔ̃.";
