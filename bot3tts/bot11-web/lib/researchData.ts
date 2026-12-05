/**
 * The research library.
 *
 * This is a curated gateway, not a repository of copied papers. Every item
 * points to a catalogue, journal, archive or publisher page so the reader can
 * check the current version and the access conditions for themselves. The
 * citations were checked against Glottolog's Adangme bibliography.
 */

export type ResearchAccess = "Open access" | "Subscription or library" | "Archive or in person";

export type ResearchItem = {
  id: string;
  title: string;
  authors?: string;
  year?: string;
  description: string;
  kind: string;
  access: ResearchAccess;
  href: string;
  source: string;
};

export type ResearchLevel = {
  id: string;
  label: string;
  short: string;
  description: string;
  items: ResearchItem[];
};

export const RESEARCH_INTRO =
  "A working library for Dangme language, culture and education. The shelves move from introductory surveys to doctoral and advanced research, then to journals and archives. Links open the catalogue, journal or archive record; this platform does not host or redistribute the papers. Check each source's access conditions and cite the version you actually read.";

export const CORE_BIBLIOGRAPHY: ResearchItem[] = [
  {
    id: "kropp-1987",
    title: "The Dangme Language: An Introductory Survey",
    authors: "Kropp Dakubu, Mary Esther",
    year: "1987",
    description:
      "The standard introductory survey of Dangme: sounds, grammar and basic structures. The natural first book for a serious learner or undergraduate.",
    kind: "Book",
    access: "Subscription or library",
    href: "https://glottolog.org/resource/reference/id/37783",
    source: "Glottolog reference record",
  },
  {
    id: "kropp-1968",
    title: "A comparative study of Gã and Adangme with special reference to the verb",
    authors: "Kropp, Mary Esther",
    year: "1968",
    description:
      "A comparative grammatical study of Gã and Adangme, focused on the verb. Useful for understanding the Ga-Dangme branch and its shared structures.",
    kind: "Doctoral thesis",
    access: "Subscription or library",
    href: "https://glottolog.org/resource/reference/id/573747",
    source: "Glottolog reference record",
  },
  {
    id: "zimmermann-1858",
    title: "Adãṅme-Appendix",
    authors: "Zimmermann, J.",
    year: "1858",
    description:
      "A nineteenth-century Basel Mission sketch of Adangme, appended to a Gã grammar. A primary source for the history of Dangme description.",
    kind: "Historical grammar sketch",
    access: "Archive or in person",
    href: "https://glottolog.org/resource/reference/id/478671",
    source: "Glottolog reference record",
  },
  {
    id: "capo-1989",
    title: "On Proto-Ga-Dangme Vowel System",
    authors: "Capo, Hounkpati B. Christophe",
    year: "1989",
    description:
      "A comparative-historical treatment of the Proto-Ga-Dangme vowel system, published in Afrika und Übersee. Advanced phonology reading.",
    kind: "Journal article",
    access: "Subscription or library",
    href: "https://glottolog.org/resource/reference/id/176849",
    source: "Glottolog reference record",
  },
  {
    id: "kropp-2006",
    title: "Earliest Ga-Dangme culture from a linguistic point of view",
    authors: "Kropp Dakubu, Mary Esther",
    year: "2006",
    description:
      "A linguistic perspective on early Ga-Dangme culture, in the proceedings Accra Before Colonial Times. Bridges language history and cultural history.",
    kind: "Conference paper",
    access: "Subscription or library",
    href: "https://glottolog.org/resource/reference/id/302775",
    source: "Glottolog reference record",
  },
  {
    id: "fodor-1975",
    title:
      "Pallas und andere afrikanische Vokabularien vor dem 19. Jahrhundert: Ein Beitrag zur Forschungsgeschichte",
    authors: "Fodor, István",
    year: "1975 [1789]",
    description:
      "A study of early African vocabularies, including an eighteenth-century Adangme wordlist. For research on the history of documentation rather than modern usage.",
    kind: "Historical bibliography",
    access: "Archive or in person",
    href: "https://glottolog.org/resource/reference/id/43877",
    source: "Glottolog reference record",
  },
];

export const APRONTI_WORKS: ResearchItem[] = [
  {
    id: "apronti-1967-thesis",
    title: "A phonetic and phonological study of the nominal piece in Dangme",
    authors: "Apronti, E. O.",
    year: "1967",
    description:
      "Doctoral thesis (University of London) on Dangme phonetics and phonology, with detailed treatment of the nominal piece. A foundational source for Dangme sound structure and tone.",
    kind: "Doctoral thesis",
    access: "Subscription or library",
    href: "https://search.worldcat.org/search?q=Apronti+phonetic+phonological+nominal+piece+Dangme+1967",
    source: "WorldCat / University of London",
  },
  {
    id: "apronti-1969-orthographies",
    title: "New Orthographies for Ga and Dangme",
    authors: "Apronti, E. O.",
    year: "1969",
    description:
      "Report on the committees that revised Ga orthography and devised the first agreed Dangme orthography, explaining the symbol and word-division decisions. Published in the Institute of African Studies Research Review.",
    kind: "Journal article",
    access: "Open access",
    href: "https://pdfproc.lib.msu.edu/?file=%2FDMC%2FAfrican%20Journals%2Fpdfs%2FInstitue%20of%20African%20Studies%20Research%20Review%2F1969v6n1%2Fasrv006001005.pdf",
    source: "Institute of African Studies Research Review / MSU African e-Journals",
  },
  {
    id: "apronti-1969-writing",
    title: "The Writing of Dangme",
    authors: "Apronti, E. O.",
    year: "1969",
    description:
      "The monograph that set out the agreed Dangme orthography (letters, clusters, vowels and word division). The basis for later standardisation work and for the revised Dangme Ngmami B?.",
    kind: "Monograph",
    access: "Archive or in person",
    href: "https://search.worldcat.org/search?q=ti%3AThe+Writing+of+Dangme+Apronti",
    source: "Institute of African Studies, University of Ghana / WorldCat",
  },
  {
    id: "apronti-dakubu-1972",
    title: "Towards a dialect geography of Dangme",
    authors: "Apronti, E. O.; Kropp Dakubu, M. E.",
    year: "1972",
    description:
      "A dialect-geography study of Dangme, mapping variation across the Dangme area. Widely cited in later work on Dangme dialects and mutual intelligibility.",
    kind: "Journal article",
    access: "Open access",
    href: "https://pdfproc.lib.msu.edu/?file=%2FDMC%2FAfrican+Journals%2Fpdfs%2FInstitue+of+African+Studies+Research+Review%2F1972v8n3%2Fasrv008003005.pdf",
    source: "Institute of African Studies Research Review / MSU African e-Journals",
  },
  {
    id: "apronti-1972-postpositions",
    title: "Why postpositions?",
    authors: "Apronti, E. O.",
    year: "1972",
    description:
      "Conference paper presented at the 10th West African Languages Congress (WALC), Accra. Cited in Ga-Dangme linguistic bibliographies; locate through library catalogues or conference proceedings.",
    kind: "Conference paper",
    access: "Subscription or library",
    href: "https://search.worldcat.org/search?q=Apronti+Why+postpositions+WALC+1972",
    source: "10th West African Languages Congress / WorldCat",
  },
  {
    id: "apronti-1973-oral-literature",
    title: "On Naming \"Traditional Oral Literature\"",
    authors: "Apronti, E. O.",
    year: "1973",
    description:
      "A discussion of how oral verbal art should be named and defined, arguing against limiting 'literature' to written texts. Relevant to the study of Dangme oral tradition.",
    kind: "Journal article",
    access: "Open access",
    href: "https://pdfproc.lib.msu.edu/?file=%2FDMC%2FAfrican%20Journals%2Fpdfs%2FInstitue%20of%20African%20Studies%20Research%20Review%2F1973v9n3%2Fasrv009003007.pdf",
    source: "Institute of African Studies Research Review / MSU African e-Journals",
  },
  {
    id: "apronti-1990-writing-revised",
    title: "Dangme Ngmami B? (The Writing of Dangme), revised edition",
    authors: "Apronti, E. O.",
    year: "1990",
    description:
      "Revised edition of the Dangme orthography guide, used as the basis for Dangme standardisation and writing. Cited across Dangme linguistics and education work.",
    kind: "Reference work",
    access: "Archive or in person",
    href: "https://search.worldcat.org/search?q=ti%3ADangme+Ngmami+Apronti+1990",
    source: "University of Ghana, Legon / WorldCat",
  },
];

export const RESEARCH_LEVELS: ResearchLevel[] = [
  {
    id: "undergraduate",
    label: "Undergraduate",
    short: "BA / BEd",
    description:
      "Start with a survey and a reference grammar, then use the open journals for shorter papers and teaching ideas.",
    items: [
      ...CORE_BIBLIOGRAPHY.filter((item) => ["kropp-1987", "kropp-1968"].includes(item.id)),
      {
        id: "glottolog",
        title: "Glottolog — Adangme",
        description:
          "The reference catalogue for the language: classification, dialects, endangerment status and a bibliography. A good place to check a citation before you use it.",
        kind: "Bibliography",
        access: "Open access",
        href: "https://glottolog.org/resource/languoid/id/adan1247",
        source: "Glottolog 5.4",
      },
      {
        id: "ethnologue",
        title: "Ethnologue — Dangme",
        description:
          "Language identification, population and dialect information. Ethnologue's detailed entries require a subscription, but the language page is a useful starting point.",
        kind: "Language reference",
        access: "Subscription or library",
        href: "https://www.ethnologue.com/language/ada/",
        source: "Ethnologue",
      },
      {
        id: "nacca",
        title: "NaCCA — Ghanaian Language curriculum",
        description:
          "The national curriculum and teacher guidance for Ghanaian languages. Basic schools localise the generic curriculum for Dangme.",
        kind: "Curriculum",
        access: "Open access",
        href: "https://nacca.gov.gh/",
        source: "National Council for Curriculum and Assessment",
      },
      {
        id: "gjl",
        title: "Ghana Journal of Linguistics",
        description:
          "Peer-reviewed, open-access linguistics from Ghana. Search the archive for Dangme, Ga-Dangme and Ghanaian language education.",
        kind: "Journal",
        access: "Open access",
        href: "https://www.ajol.info/index.php/gjl",
        source: "African Journals Online",
      },
    ],
  },
  {
    id: "apronti",
    label: "Dr. E. O. Apronti",
    short: "Apronti",
    description:
      "Works by Dr. Emmanuel Odoi Apronti (Institute of African Studies, University of Ghana), whose research and committee work established the first agreed Dangme orthography and documented Dangme phonology and dialects. Links go to the journal archive, catalogue or library record; this platform does not host or redistribute the papers.",
    items: APRONTI_WORKS,
  },
  {
    id: "masters",
    label: "Master's",
    short: "MA / MEd / MPhil",
    description:
      "Move from description to comparison, corpus work and classroom research. Use the university repositories to find theses you can read in full.",
    items: [
      ...CORE_BIBLIOGRAPHY.filter((item) => ["capo-1989", "kropp-2006"].includes(item.id)),
      {
        id: "ugspace",
        title: "UGSpace — University of Ghana institutional repository",
        description:
          "Theses and dissertations from the University of Ghana, including work in linguistics, Ghanaian languages and education. Search by language name and department.",
        kind: "Thesis repository",
        access: "Open access",
        href: "https://ugspace.ug.edu.gh/",
        source: "University of Ghana",
      },
      {
        id: "uew-ir",
        title: "UEW institutional repository",
        description:
          "Research from the University of Education, Winneba, including Ghanaian-language education, applied linguistics and teacher education.",
        kind: "Thesis repository",
        access: "Open access",
        href: "https://ir.uew.edu.gh/",
        source: "University of Education, Winneba",
      },
      {
        id: "knust-ir",
        title: "KNUST institutional repository",
        description:
          "Theses and research outputs from Kwame Nkrumah University of Science and Technology. Useful for language, culture and education angles outside the older universities.",
        kind: "Thesis repository",
        access: "Open access",
        href: "https://ir.knust.edu.gh/",
        source: "KNUST",
      },
      {
        id: "ajol-search",
        title: "African Journals Online — search Dangme",
        description:
          "A single search across African-published journals. Start here for short papers, book reviews and conference reports that never appear in a commercial index.",
        kind: "Journal index",
        access: "Open access",
        href: "https://www.ajol.info/index.php/index/search/search?query=Dangme",
        source: "AJOL",
      },
      {
        id: "worldcat",
        title: "WorldCat — search Dangme",
        description:
          "Find books, theses and archival materials in libraries worldwide, then request them through interlibrary loan.",
        kind: "Library catalogue",
        access: "Open access",
        href: "https://search.worldcat.org/search?q=Dangme",
        source: "OCLC WorldCat",
      },
    ],
  },
  {
    id: "doctoral",
    label: "PhD & advanced research",
    short: "PhD / postdoctoral",
    description:
      "Historical sources, comparative grammar and the open web of scholarship. Read the primary source, check the edition, and record the archive or catalogue number.",
    items: [
      ...CORE_BIBLIOGRAPHY.filter((item) => ["zimmermann-1858", "fodor-1975", "capo-1989"].includes(item.id)),
      {
        id: "glottolog-refs",
        title: "Glottolog — full Adangme bibliography",
        description:
          "The most complete machine-readable bibliography for the language, with reference records and links to digitised copies where they exist.",
        kind: "Bibliography",
        access: "Open access",
        href: "https://glottolog.org/resource/languoid/id/adan1247",
        source: "Glottolog 5.4",
      },
      {
        id: "jstor",
        title: "JSTOR — search Dangme",
        description:
          "Back runs of Africanist journals and older monographs. Many items are subscription-only; check your university library before paying.",
        kind: "Journal archive",
        access: "Subscription or library",
        href: "https://www.jstor.org/action/doBasicSearch?Query=Dangme",
        source: "JSTOR",
      },
      {
        id: "google-scholar",
        title: "Google Scholar — search Dangme",
        description:
          "Broad discovery across journals, theses and books. Use it to find citations, then follow the link to the publisher or repository record.",
        kind: "Search engine",
        access: "Open access",
        href: "https://scholar.google.com/scholar?q=Dangme+language",
        source: "Google Scholar",
      },
      {
        id: "jwal",
        title: "Journal of West African Languages",
        description:
          "A long-running journal for West African language description and comparative work. Search the archive for Ga-Dangme and related Kwa languages.",
        kind: "Journal",
        access: "Open access",
        href: "https://journalofwestafricanlanguages.org/",
        source: "JWAL",
      },
      {
        id: "legon-jh",
        title: "Legon Journal of the Humanities",
        description:
          "Humanities scholarship from the University of Ghana, including language, literature, history and culture. Open access through AJOL.",
        kind: "Journal",
        access: "Open access",
        href: "https://www.ajol.info/index.php/ljh",
        source: "University of Ghana / AJOL",
      },
    ],
  },
];

export const ARCHIVES: ResearchItem[] = [
  {
    id: "ias",
    title: "Institute of African Studies, University of Ghana",
    description:
      "Research, seminars and archival collections on Ghanaian languages and cultures. Start with the institute's library and ask about unpublished fieldwork.",
    kind: "Research institute",
    access: "Archive or in person",
    href: "https://ias.ug.edu.gh/",
    source: "University of Ghana",
  },
  {
    id: "ghana-library",
    title: "Ghana Library Authority",
    description:
      "The public library network, including reference collections and local history material. A practical route to books that are not digitised.",
    kind: "Library network",
    access: "Archive or in person",
    href: "https://ghanalibrary.org/",
    source: "Ghana Library Authority",
  },
  {
    id: "british-museum",
    title: "British Museum — Gold Coast collections",
    description:
      "Objects, photographs and archival records from the Gold Coast, including currency and trade material. Search the online collection before requesting a study visit.",
    kind: "Museum collection",
    access: "Open access",
    href: "https://www.britishmuseum.org/collection/search?keyword=Gold+Coast",
    source: "British Museum",
  },
  {
    id: "nmafa",
    title: "Smithsonian National Museum of African Art",
    description:
      "African art and material culture, including Akan gold weights and West African currency objects. Many records are online with high-resolution images.",
    kind: "Museum collection",
    access: "Open access",
    href: "https://africa.si.edu/",
    source: "Smithsonian",
  },
  {
    id: "uk-national-archives",
    title: "The National Archives (UK) — West African Currency Board",
    description:
      "Administrative records of the West African Currency Board, established in 1912. For monetary and colonial history rather than language research.",
    kind: "Government archive",
    access: "Archive or in person",
    href: "https://discovery.nationalarchives.gov.uk/details/r/C5173",
    source: "The National Archives",
  },
];

export const RESEARCH_NOTES = [
  {
    title: "Check the edition",
    body: "Older Dangme texts use different orthographies. Record which edition and which spelling system you read before quoting a form.",
  },
  {
    title: "Respect community knowledge",
    body: "Field recordings, interviews and family histories belong to the people who shared them. Ask for consent before reusing or publishing them.",
  },
  {
    title: "Cite the platform correctly",
    body: "If you use a translation, a syllabus extract or a historical entry from this platform, cite it as a secondary source and follow the original source it points to.",
  },
];
