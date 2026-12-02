/**
 * Historical exchange media in the Gold Coast and Ghana.
 *
 * These cards support the Study > Currency tab. They deliberately stop at the
 * 1965 cedi: the brief is to teach the history of money, not to reproduce
 * current banknotes. Several objects come from the wider Gold Coast and West
 * African trading world rather than from Dangme communities alone, so every
 * caption says what the object is and where it comes from.
 */

export type HistorySource = {
  label: string;
  url: string;
};

export type HistoryImage = {
  src: string;
  alt: string;
  caption: string;
  credit: string;
  licence: string;
  licenceUrl?: string;
  sourceUrl: string;
};

export type CurrencyEra = {
  id: string;
  period: string;
  title: string;
  summary: string;
  facts: string[];
  image?: HistoryImage;
  sources: HistorySource[];
};

export const CURRENCY_INTRO =
  "Dangme communities took part in the wider Gold Coast trading economy long before coins arrived. Cowries, gold dust, brass manillas, cloth, salt and iron each worked as money at different scales. The objects below are historical examples from Ghana and West Africa, not a claim that every object was made or used by Dangme speakers. Local histories varied, and Dangme-specific monetary history is still an active research area.";

export const CURRENCY_ERAS: CurrencyEra[] = [
  {
    id: "cowries",
    period: "14th century – early 1900s",
    title: "Cowrie shells (sedie)",
    summary:
      "Cowries reached West Africa through trans-Saharan and Atlantic trade. In the Gold Coast they circulated alongside gold dust and coins, and remained accepted for some payments into the early twentieth century. The cedi takes its name from sedie, the Akan word for cowrie.",
    facts: [
      "Small, durable and hard to forge, cowries worked for everyday purchases.",
      "They were often threaded in fixed counts for larger payments.",
      "The Bank of Ghana records that cowries were used alongside coins and gold until 1901.",
    ],
    image: {
      src: "/currency/cowrie-shells.jpg",
      alt: "Engraving of a full-grown cowrie shell from two angles",
      caption:
        "A full-grown cowrie, drawn by Philip Henry Gosse. Shells of this kind served as small change across West Africa.",
      credit: "Philip Henry Gosse, public domain",
      licence: "Public domain",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Cowry_Shells_(shell_money),_Full-grown_Cowry.tiff",
    },
    sources: [
      {
        label: "Bank of Ghana — Evolution of Currency in Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/evolution-of-currency-in-ghana/",
      },
      {
        label: "British Museum — cowrie currency",
        url: "https://www.britishmuseum.org/collection/object/E_Af1902-0718-33",
      },
      {
        label: "Smithsonian NMAAHC — Cowrie shells and trade power",
        url: "https://nmaahc.si.edu/cowrie-shells-and-trade-power",
      },
    ],
  },
  {
    id: "gold-dust",
    period: "Late 13th – early 20th century",
    title: "Gold dust and brass weights (abrammuo)",
    summary:
      "Gold dust was the high-value currency of much of present-day Ghana. Traders weighed it against cast brass weights called abrammuo. The pesewa, the cedi's smallest unit, takes its name from the smallest denomination of the gold-dust regime.",
    facts: [
      "Akan goldsmiths cast millions of brass weights between about 1400 and 1908.",
      "Weights were made in many forms, including geometric shapes, animals and people.",
      "The Bank of Ghana says the pesewa replaced the British colonial penny as the smallest unit.",
    ],
    image: {
      src: "/currency/akan-gold-weight.jpg",
      alt: "A long notched brass Akan gold weight",
      caption:
        "Akan brass gold weight (abrammuo) used to measure gold dust. Gold dust circulated widely in the Gold Coast trading economy.",
      credit:
        "Unidentified Akan maker; photograph by Franko Khoury, National Museum of African Art, CC0",
      licence: "CC0",
      licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Akan_gold_weight,_notched_bar_(NMAfA_96-42-1.1).jpg",
    },
    sources: [
      {
        label: "Bank of Ghana — Evolution of Currency in Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/evolution-of-currency-in-ghana/",
      },
      {
        label: "Smithsonian — Akan gold weight",
        url: "https://www.si.edu/object/akan-gold-weight%3Anmah_1251921",
      },
      {
        label: "Princeton University Art Museum — abrammuo",
        url: "https://artmuseum.princeton.edu/art/collections/objects/36489",
      },
    ],
  },
  {
    id: "ackey",
    period: "1796 and 1818",
    title: "The ackey",
    summary:
      "The ackey was a silver currency struck for the Gold Coast in 1796 and 1818. It was linked to the African Company of Merchants and to the gold-dust trade, and was worth half a British crown, divided into eight takoe.",
    facts: [
      "The 1818 coin carries George III on one side and the African Company's arms on the other.",
      "The reverse reads FREE TRADE TO AFRICA, a slogan of the company's trading policy.",
      "Ackey coins are not the same as cowries: they were a colonial silver issue for a gold-dust economy.",
    ],
    image: {
      src: "/currency/ackey-gold-coast.jpg",
      alt: "Both sides of an 1818 Gold Coast ackey silver coin",
      caption: "A 1 ackey silver coin struck for the Gold Coast in 1818.",
      credit: "Original photograph: Jennifer McNair; Wikimedia Commons, CC BY-SA 4.0",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Ackey_Gold_Coast_silver_coin.jpg",
    },
    sources: [
      {
        label: "Smithsonian National Museum of American History — 1 Ackey, 1818",
        url: "https://americanhistory.si.edu/collections/object/nmah_1251307",
      },
      {
        label: "Museums Victoria — 1 Ackey, Gold Coast, 1818",
        url: "https://collections.museumsvictoria.com.au/items/82445",
      },
      {
        label: "Bank of Ghana — Evolution of Currency in Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/evolution-of-currency-in-ghana/",
      },
    ],
  },
  {
    id: "manillas",
    period: "15th – 20th century",
    title: "Manillas",
    summary:
      "Manillas were open brass or copper bracelets used as currency across West Africa. They served ordinary market purchases, bride price and other payments, and their size and weight varied by place and period.",
    facts: [
      "The British Museum dates their use as currency from the 15th to the 20th century.",
      "The Ashmolean describes them as the first true general-purpose currency in West Africa.",
      "They were imported in large numbers, then often exchanged by weight rather than by count.",
    ],
    image: {
      src: "/currency/manilla.jpg",
      alt: "Two dark brass manilla bracelets on a white background",
      caption:
        "Brass manillas of the kind used as currency in West African markets and trade.",
      credit: "Rosser1954, public domain",
      licence: "Public domain",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:ManillaOkhapos.JPG",
    },
    sources: [
      {
        label: "British Museum — manilla currency",
        url: "https://www.britishmuseum.org/collection/object/E_Af1909-0511-1",
      },
      {
        label: "Ashmolean Museum — a brass manilla from West Africa",
        url: "https://www.ashmolean.org/article/brass-manilla-west-africa",
      },
      {
        label: "Smithsonian National Museum of African Art — manilla",
        url: "https://www.si.edu/object/manilla%3Anmafa_71-16-16",
      },
    ],
  },
  {
    id: "british-west-african-pound",
    period: "1912 – 1958",
    title: "The British West African pound",
    summary:
      "In 1912 the West African Currency Board began issuing coins and notes for British West Africa, including the Gold Coast. The 1949 two-shilling coin shown here belongs to that colonial currency system.",
    facts: [
      "The Board was established in London in 1912.",
      "Its coins circulated in the Gold Coast, Nigeria, Sierra Leone and the Gambia.",
      "The two-shilling piece was one of the standard silver denominations.",
    ],
    image: {
      src: "/currency/bwa-two-shillings.jpg",
      alt: "Both sides of a 1949 British West Africa two-shilling coin",
      caption: "A 1949 British West Africa two-shilling coin.",
      credit: "Quadell, Wikimedia Commons, CC BY-SA 3.0",
      licence: "CC BY-SA 3.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:Two_shilling_coin_from_British_West_Africa.jpg",
    },
    sources: [
      {
        label: "The National Archives — West African Currency Board",
        url: "https://discovery.nationalarchives.gov.uk/details/r/C5173",
      },
      {
        label: "Museums Victoria — British West Africa coinage",
        url: "https://collections.museumsvictoria.com.au/items/60551",
      },
      {
        label: "Bank of Ghana — Evolution of Currency in Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/evolution-of-currency-in-ghana/",
      },
    ],
  },
  {
    id: "ghana-pound",
    period: "1958 – 1965",
    title: "The Ghana pound",
    summary:
      "After independence in 1957, Ghana issued its own pound in 1958, at par with sterling. The notes and coins carried Kwame Nkrumah's portrait and national symbols, marking a shift from colonial currency to a national issue.",
    facts: [
      "The Ghana pound kept the familiar £sd system: 20 shillings to the pound, 12 pence to the shilling.",
      "The first Ghanaian notes were issued by the Bank of Ghana.",
      "The pound was replaced when Ghana adopted the decimal cedi in 1965.",
    ],
    image: {
      src: "/currency/ghana-five-pounds-1958.png",
      alt: "Front and back of a 1958 Ghana five-pound note",
      caption:
        "A 1958 Bank of Ghana five-pound note, from the first national currency issue.",
      credit: "Bank of Ghana / Banknotes.com Gallery, public domain",
      licence: "Public domain",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:5_Ghana_Pounds_(1958).png",
    },
    sources: [
      {
        label: "Bank of Ghana — Bank notes of Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/bank-notes-of-ghana/",
      },
      {
        label: "Bank of Ghana — Evolution of Currency in Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/evolution-of-currency-in-ghana/",
      },
    ],
  },
  {
    id: "cedi",
    period: "1965 onwards",
    title: "From pounds to cedis",
    summary:
      "The cedi replaced the Ghana pound on 19 July 1965. The name comes from sedie (cowrie); the pesewa, named after the smallest gold-dust denomination, replaced the penny. A new cedi followed in 1967, further reforms came in 1979, and the currency was redenominated in 2007 at 10,000 old cedis to 1 new cedi.",
    facts: [
      "The 1965 change moved Ghana from pounds, shillings and pence to a decimal system.",
      "The Bank of Ghana says the cedi was equivalent to 8 shillings 4 pence at introduction.",
      "Current banknotes and coins are intentionally not reproduced in this historical gallery.",
    ],
    image: {
      src: "/currency/ghana-shilling-1958.jpg",
      alt: "Both sides of a 1958 Ghana one-shilling coin bearing Kwame Nkrumah",
      caption:
        "A 1958 Ghana one-shilling coin. The pound coinage was replaced by the cedi in 1965.",
      credit: "Bank of Ghana, public domain",
      licence: "Public domain",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:1_shilling_(Ghanaian_pound).jpg",
    },
    sources: [
      {
        label: "Bank of Ghana — Evolution of Currency in Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/evolution-of-currency-in-ghana/",
      },
      {
        label: "Bank of Ghana — Bank notes of Ghana",
        url: "https://www.bog.gov.gh/bank-notes-coins/bank-notes-of-ghana/",
      },
    ],
  },
];

/** Non-currency exchange media that are easier to explain than to photograph. */
export const COMMODITY_MONEY = [
  {
    title: "Cloth",
    body: "Imported and locally woven cloth served as a store of value and a standard for larger transactions, especially in long-distance trade.",
  },
  {
    title: "Salt",
    body: "Salt was scarce inland and essential for cooking and preservation, so it moved as a commodity currency along trade routes.",
  },
  {
    title: "Iron and brass",
    body: "Iron bars and brass goods were both tools and forms of wealth; their value came from the metal and the labour used to make them.",
  },
  {
    title: "Trade beads",
    body: "Glass and stone beads were imported in huge numbers and used for ornament, bride wealth and exchange, with values that varied by type and place.",
  },
];
