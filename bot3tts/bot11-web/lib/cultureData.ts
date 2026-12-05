export type FestivalRef = { label: string; url: string };
export type FestivalImage = { src: string; alt: string; credit: string; license: string; sourceUrl: string };
export type Festival = {
  id: string;
  name: string;
  people: string;
  place: string;
  when: string;
  summary: string;
  meaning: string[];
  history: string[];
  rituals: string[];
  highlights: string[];
  culturalSignificance: string[];
  notes?: string[];
  images: FestivalImage[];
  refs: FestivalRef[];
};

export const FESTIVALS: Festival[] = [
  {
    id: "asafotufiami",
    name: "Asafotufiami (Asafotu Fiam)",
    people: "Ada (Dangme)",
    place: "Big Ada, Ada East District, Greater Accra Region, Ghana",
    when: "First week of August (annual)",
    summary:
      "Asafotufiami is Ada’s great festival of remembrance: a living re-enactment of courage, survival and homecoming. Through musketry, warrior company processions, riverbank cleansing and communal gathering, the people of Ada honour the ancestors, soldiers and chiefs whose sacrifices secured the Ada state.",
    meaning: [
      "In Dangme usage, Asafotufiam/Asafotufiami is commonly explained as ‘Divisional Firing of Musketry’. Public cultural accounts also break the name into components: Asafo (warrior companies), tu (gun/musket), and fia/fiam (shooting/firing).",
      "Beyond the literal meaning, the festival carries a moral meaning: bravery must be remembered, unity must be renewed, and misfortune must be ritually cast away so the community can face a new year with confidence.",
      "The Asafo companies are not mere performance groups; they represent organised communal defence, discipline and belonging."
    ],
    history: [
      "Ada oral and published histories connect Asafotufiami to the wars fought by the Ada/Dangme as they defended territory and established a lasting homeland. Accounts of the festival mention conflicts including the Katamanso War (1826), the Glover war (1876), Anlo invasion in 1770, and the battle of Nonobe (1750).",
      "In the period of frequent warfare, returning warriors were welcomed with rituals such as feet-washing and musket firing to announce their safe return and honour their bravery.",
      "As major wars ceased in the 1900s, the welcoming rituals were transformed into a regular festival. The community preserved the memory of soldiers, ancestors and chiefs by turning battlefield rituals into civic remembrance — Asafotufiami.",
      "Today the festival also serves as a homecoming and development moment: sons and daughters of Ada return, issues are discussed, and tradition is passed to younger generations."
    ],
    rituals: [
      "Thursday (arrival and preparation): sons and daughters, guests and well-wishers arrive in Ada. Homes are cleaned, libation is poured at family shrines, and vigils are kept.",
      "Friday dawn (company mobilisation): the two Asafo companies — Akomfode and Asorkor — beat drums to summon members and march to Luhuese on the outskirts of Big Ada.",
      "Initiation and instruction: young men who have reached the appropriate age are initiated into their Asafo companies. They are taught how to handle, load and fire a musket, and are drilled in ancient tactics of warfare and formation.",
      "Mock battle and return procession: warriors dress in traditional military attire, clad with leaves and palm branches, and return to Big Ada as conquering heroes amid musketry, drumming and war cries.",
      "Riverside cleansing at Kpomkpo-Panya: the historic departure/landing point for warriors. Asafo companies form a single file by the river, fire three consecutive volleys into the river, dip their feet and wash their hands — symbolically carrying away evil and bad omens and welcoming good for the years ahead.",
      "Community celebration: singing, dancing, musketry displays and reunion continue through the festival period, with chiefs and elders present as custodians of tradition."
    ],
    highlights: ["Akomfode and Asorkor Asafo companies", "Musketry firing and war songs", "Traditional military attire and mock battle", "Kpomkpo-Panya riverside cleansing rite", "Homecoming, drumming and communal renewal"],
    culturalSignificance: [
      "Asafotufiami preserves Ada military history as communal memory rather than private story. It teaches younger people where the community came from and what it cost to protect it.",
      "The river rite gives the festival a spiritual dimension: history is not only remembered, it is cleansed and renewed.",
      "The festival strengthens Ada identity in Ghana and the diaspora by drawing people home every year."
    ],
    notes: [
      "Membership in Asafo companies is traditionally matrilineal (by lineage), as recorded in cultural accounts (Mensah, 2013).",
      "Treat musketry as cultural performance under local authority and safety rules; do not reproduce dangerous acts outside authorised contexts."
    ],
    images: [
      {
        src: "https://commons.wikimedia.org/wiki/Special:FilePath/Ada%20Festival.jpg?width=1200",
        alt: "Ada festival scene in Ghana",
        credit: "Wikimedia Commons contributors (see file page for author)",
        license: "See Wikimedia Commons file page for license details",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Ada_Festival.jpg"
      }
    ],
    refs: [
      { label: "Wikipedia: Asafotufiam Festival", url: "https://en.wikipedia.org/wiki/Asafotufiam_Festival" },
      { label: "Encyclopaedia Africana: The War Festival (Asafotufiam) of the People of Ada in Ghana", url: "https://encyclopaediaafricana.com/the-war-festival-asafotufiam-festival-of-the-people-of-ada-in-ghana/" },
      { label: "Ghana National Commission on Culture: Festivals list", url: "https://ghanaculture.gov.gh/festivals-list/" },
      { label: "The GaDangme: Asafotufiami", url: "https://thegadangme.com/asafotufiami/" },
      { label: "Mensah, J. N. A. (2013). Traditions and Customs of GaDangmes of Ghana. (cited by Wikipedia)", url: "https://en.wikipedia.org/wiki/Asafotufiam_Festival#cite_note-:3-7" }
    ]
  },
  {
    id: "ngmayem",
    name: "Ngmayem (Ngma-yem) — Manya Krobo & Shai-Osudoku",
    people: "Manya Krobo (Dangme), with related millet observance in Shai-Osudoku",
    place: "Krobo Odumase / Somanya (Manya Krobo), Eastern Region; Dodowa (Shai-Osudoku), Greater Accra Region",
    when: "October (often the last two Sundays; annual). Shai-Osudoku Ngmayem is also announced by the Shai Traditional Council (commonly around October).",
    summary:
      "Ngmayem is the Krobo festival of millet, gratitude and communal identity. It turns the harvest into a public thanksgiving — a moment when the people return home, honour leadership, dance, remember their story, and plan the future together.",
    meaning: [
      "The name is Dangme: ‘Ngma’ means millet, and ‘yem’ means eating. Ngmayem literally points to the eating/celebration of newly harvested millet.",
      "The festival’s meaning is therefore both agricultural and spiritual: the land has yielded, the community has survived another cycle, and the people must give thanks together.",
      "By choosing millet as the symbol, the festival preserves a specifically Krobo agricultural memory and identity."
    ],
    history: [
      "Ngmayem was introduced and established in 1944 during the reign of Konor Nene Azu Mate Kole, paramount chief of Manya Krobo.",
      "It replaced an earlier festival called Yeliyem (‘eating of yam’), which focused on newly harvested yam. The change reflected the importance of millet cultivation among Krobo people and created a festival centred on thanksgiving and communal identity (Modern Ghana; Wikipedia/Ngmayem).",
      "The festival is strongly associated with Manya Krobo, especially Odumase Krobo and Somanya, and is celebrated in October.",
      "The Shai Traditional Council also celebrates Ngmayem in Dodowa (Shai Osudoku District), showing a wider Dangme millet-heritage observance. Local arrangements and programme details can differ by traditional area."
    ],
    rituals: [
      "Thanksgiving ceremonies: chiefs, elders and community members gather to give thanks for harvest and life.",
      "Durbar of chiefs and people: traditional rulers sit in state; the community pays homage and receives messages.",
      "Drumming, dancing and cultural performance: Krobo music and dance bring the story into the body — joy is made public.",
      "Development and social dialogue: leaders use the occasion to address social and developmental issues affecting Krobo people (a long-standing feature noted in public records).",
      "Homecoming: Krobo people living outside the traditional area return for family reunions, remembrance and community business."
    ],
    highlights: ["Millet thanksgiving", "Grand durbar at Odumase/Somanya", "Krobo drumming and dance", "Homecoming and family reunion", "Community development dialogue"],
    culturalSignificance: [
      "Ngmayem shows how tradition can be renewed without being lost: a yam festival became a millet festival, but the purpose — thanksgiving, identity and unity — remained.",
      "It is a civic as well as cultural event: the durbar is both celebration and public forum.",
      "For the diaspora, Ngmayem is a yearly call home — a reminder that culture is kept by gathering."
    ],
    notes: [
      "Dates and programmes are announced by the relevant traditional council each year.",
      "When writing or announcing local programme details, confirm with the Manya Krobo or Shai-Osudoku Traditional Council."
    ],
    images: [
      {
        src: "https://commons.wikimedia.org/wiki/Special:FilePath/Woman%20at%20Odumase%20Krobo%20(21993289238).jpg?width=1200",
        alt: "Woman at Odumase Krobo wearing traditional powder glass beads",
        credit: "David Stanley from Nanaimo, Canada",
        license: "CC BY 2.0 (via Wikimedia Commons)",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Woman_at_Odumase_Krobo_(21993289238).jpg"
      }
    ],
    refs: [
      { label: "Wikipedia: Ngmayem", url: "https://en.wikipedia.org/wiki/Ngmayem" },
      { label: "Modern Ghana: The Manya Krobo Annual Ngmayem Festival", url: "https://www.modernghana.com/news/652710/the-manya-krobo-annual-ngmayem-festival.html" },
      { label: "Modern Ghana: Shai chiefs unveil 2025 Ngmayem Festival (Dodowa/Shai Osudoku)", url: "https://www.modernghana.com/news/1426883/shai-chiefs-unveil-2025-ngmayem-festival.html" },
      { label: "Ghana Embassy Berlin: Festival (archived)", url: "https://web.archive.org/web/20200813074601/https://ghanaemberlin.de/travel-tourism/festival/" },
      { label: "Kropp Dakubu, M. E. (2013). Dangme-English Dictionary (cited by Wikipedia)", url: "https://en.wikipedia.org/wiki/Ngmayem#cite_note-4" }
    ]
  },
  {
    id: "kloyosikplem",
    name: "Kloyosikplemi (Kloyosikplem)",
    people: "Yilo Krobo (Dangme)",
    place: "Somanya / Yilo Krobo Traditional Area, Eastern Region, Ghana (including pilgrimage to Krobo Mountain/Kloyom)",
    when: "November (annual; exact dates set by the Yilo Krobo Traditional Council)",
    summary:
      "Kloyosikplemi is Yilo Krobo’s festival of return, memory and resilience. It commemorates the 1892 eviction from Krobo Mountain and turns a painful history into a yearly act of unity: the people come home, climb the mountain, pour libation, and celebrate who they still are.",
    meaning: [
      "The name is explained as ‘The Descent from Krobo Mountain’ (Kloyo/Klo = Krobo Mountain; sikplemi/descent). It marks the historical descent/eviction and the community’s continuing relationship with the mountain.",
      "The festival’s deeper meaning is ancestral strength: a people who were forced off their sacred home did not lose themselves. They remember, return, and rebuild."
    ],
    history: [
      "Krobo Mountain was the home and ritual centre of the Krobo people for hundreds of years (The GaDangme; GhanaRemembers).",
      "In 1892, the British colonial government forcibly evicted Krobos from the Krobo Mountain. The Kloyosikplemi festival was instituted in 1992 by the people of Yilo Krobo to commemorate the centenary of that eviction (Ghana National Commission on Culture; GhanaRemembers; Ghana News Agency).",
      "The mountain remains a place of pilgrimage during the festival, although much of the original settlement was destroyed by British forces (The GaDangme; GhanaRemembers)."
    ],
    rituals: [
      "Homecoming: Krobo people living outside Krobo land return to their father’s home, making the festival a reunion before it becomes a public spectacle.",
      "Community clean-up: the town is cleaned communally as an act of shared responsibility.",
      "Pilgrimage to Klowem (Krobo Mountain): before the climb, priests pour libation and spiritually clear the way. The ascent is a symbolic reconnection with ancestral space.",
      "Mini durbar/entertainment after descent: after returning from the mountain, the people gather for music, dance and celebration.",
      "Grand Durbar: the following Saturday, chiefs, queen mothers, priests/priestesses and the whole community gather. Cultural displays include drumming, dancing and re-enactments connected to the 1892 eviction.",
      "Traditional leadership and development focus: the festival also provides space for unity and development planning; recent themes have included tourism and infrastructure development (GNA)."
    ],
    highlights: ["Pilgrimage to Krobo Mountain (Klowem)", "Libation and ancestral remembrance", "Grand Durbar at Somanya", "Re-enactment of the 1892 eviction story", "Homecoming and community clean-up"],
    culturalSignificance: [
      "Kloyosikplemi is a festival of historical justice in memory: it refuses to let colonial violence erase Krobo belonging.",
      "It teaches the youth that heritage is not abstract — it is a mountain, a path, a libation, a song, and a gathered people.",
      "Academic work on the festival (Dankwa, Asare-Kumi & Eshun, 2019, UEW) notes its cultural values and social/religious/economic functions for Yilo Krobo."
    ],
    notes: [
      "The mountain pilgrimage can be physically demanding; visitors should follow local guidance and respect sacred protocols.",
      "Festival schedules and themes are set annually by the Yilo Krobo Traditional Council."
    ],
    images: [
      {
        src: "https://commons.wikimedia.org/wiki/Special:FilePath/Umbrella%20Rock.jpg?width=1200",
        alt: "Umbrella Rock in the Eastern Region of Ghana, near the Krobo/Boti area",
        credit: "Wikimedia Commons contributors (see file page for author)",
        license: "See Wikimedia Commons file page for license details",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Umbrella_Rock.jpg"
      }
    ],
    refs: [
      { label: "Ghana National Commission on Culture: Kloyo Sikplemi Festival", url: "https://ghanaculture.gov.gh/kloyo-sikplemi-festival-november/" },
      { label: "The GaDangme: Kloyosikplemi", url: "https://thegadangme.com/kloyosikplemi/" },
      { label: "GhanaRemembers: Kloyosikplemi Festival", url: "https://ghanaremembers.com/stories/culture/kloyosikplemi-festival-honouring-a-century-of-krobo-history-and-heritage-in-eastern-region.html" },
      { label: "Ghana News Agency: Yilo Krobo Traditional Council launches 2024 Kloyosikplem festival", url: "https://gna.org.gh/2024/08/yilo-krobo-traditional-council-launches-2024-kloyosikplem-festival/" },
      { label: "Dankwa, Asare-Kumi & Eshun (2019), UEW record: Background, Cultural Values and Functions of Traditional Festivals in Ghana: The Case of Kloyosikplemi", url: "https://www.uew.edu.gh/dsse/staff/isaaceshun/publications/30006/detail" },
      { label: "All of Ghana: Kloyosikplemi; The Celebration of the Klo Mountain Descents", url: "https://allofghana.com/kloyosikplemi-the-celebration-of-the-klo-mountain-descents/" }
    ]
  },
  {
    id: "dipo",
    name: "Dipo",
    people: "Krobo and Shai (Dangme)",
    place: "Krobo Odumase (Manya Krobo) and Shai areas, Eastern Region, Ghana",
    when: "April (annual; by traditional schedule)",
    summary:
      "Dipo is the Krobo/Shai puberty rite of passage that marks a girl’s transition into womanhood. It combines ritual, moral instruction, family honour, music and public celebration — and in modern Ghana it also invites careful conversation about culture, dignity, consent and girls’ rights.",
    meaning: [
      "Dipo marks transition from girlhood to womanhood and social readiness for adult responsibility and marriage (within the tradition).",
      "It is a school of values: the initiates are taught womanhood, domestic responsibility, sexuality, childbirth and communal etiquette by elder women.",
      "It is also a public statement of identity: beads, cloth, dance and procession make Krobo womanhood visible and celebrated."
    ],
    history: [
      "Public accounts attribute the institution of Dipo to a priestess known as Klowɛki.",
      "Dipo is practiced by the people of Krobo Odumase and Shai in the Eastern Region of Ghana, and is held yearly around April for girls in the traditional age range (commonly reported as roughly 15–20/25, depending on source).",
      "The rite has become one of Ghana’s best-known puberty rites and attracts cultural interest and tourism, while also drawing scholarly and human-rights discussion."
    ],
    rituals: [
      "Announcement and selection: the Dipo chief priest (Nako) sends messengers to announce the season; families present eligible daughters.",
      "Shaving and dressing: on the first day, initiates’ heads are shaved and they are dressed in cloth around the waist to knee level by a ritual mother — signifying transition from childhood to adulthood.",
      "Procession: the initiates (dipo-yo) are paraded through the community.",
      "Ritual bath and libation: the chief priest pours libation, asks blessings, and performs purification rites. A goat may be presented by parents; its blood is used in the foot-washing rite in the tradition described by sources, symbolically addressing barrenness/ill fortune.",
      "Virginity test (traditional): the initiate sits on a sacred stone as proof of virginity — a requirement in the tradition as described by sources. Girls found pregnant or not virgins may be ostracised in traditional practice; this is a major point of modern ethical debate.",
      "Seclusion and instruction: for about a week, ritual mothers teach cooking, housekeeping, sex education, childbirth, nurturing, seduction and expected marital conduct.",
      "Klama dance and public outdooring: initiates learn and perform the Klama dance. They are dressed in rich kente cloth and beads (waist, neck, arms), then celebrated publicly as women ready for marriage inquiries."
    ],
    highlights: ["Klama dance", "Kente cloth and beads", "Ritual mothers’ instruction", "Public procession and celebration", "Family and community honour"],
    culturalSignificance: [
      "Dipo is a structured form of gender socialisation and cultural transmission (Abbey & Nasidi, 2023; Ampofo, 2001 as cited in scholarship). It teaches ideals of womanhood, morality and responsibility.",
      "Material symbols — beads, cloth, body adornment — communicate status change and identity (Sackey, 2013 as cited).",
      "Modern debates focus on bodily autonomy, privacy, gender stereotypes and the rights of girls. Some communities have modified aspects (for example, allowing covering) while preserving cultural meaning. Any presentation of Dipo should respect culture and also uphold the dignity and rights of girls and women."
    ],
    notes: [
      "Because Dipo involves minors and sensitive bodily/cultural practices, avoid sensationalism. Do not share or encourage non-consensual images; follow local consent and child-protection standards.",
      "When discussing Dipo, distinguish respectful cultural description from endorsement of harmful practices."
    ],
    images: [
      {
        src: "https://commons.wikimedia.org/wiki/Special:FilePath/Dipo%20Odumase%20Krobo%2014.jpg?width=1200",
        alt: "Dipo rite in Odumase Krobo, Ghana",
        credit: "Wikimedia Commons contributors (see file page for author)",
        license: "See Wikimedia Commons file page for license details",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Dipo_Odumase_Krobo_14.jpg"
      },
      {
        src: "https://commons.wikimedia.org/wiki/Special:FilePath/Woman%20at%20Odumase%20Krobo%20(21993289238).jpg?width=1200",
        alt: "Woman at Odumase Krobo wearing powder glass bead necklaces",
        credit: "David Stanley from Nanaimo, Canada",
        license: "CC BY 2.0",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Woman_at_Odumase_Krobo_(21993289238).jpg"
      }
    ],
    refs: [
      { label: "Wikipedia: Dipo", url: "https://en.wikipedia.org/wiki/Dipo" },
      { label: "Ghana National Commission on Culture: Dipo (Puberty rites) Festival", url: "https://ghanaculture.gov.gh/festivals-list/" },
      { label: "Abbey, E. A. & Nasidi, N. A. (2023). Krobo girls and Dipo puberty rites of passage... IJMA. DOI: 10.4314/ijma.v2i19.4", url: "https://doi.org/10.4314/ijma.v2i19.4" },
      { label: "Sewu, N. D. (2023). Relevance of the Performance of the Dipo Rite... SAJSSH. DOI: 10.48165/sajssh.2023.4308", url: "https://doi.org/10.48165/sajssh.2023.4308" },
      { label: "GreenViews: Dipo rites in Ghana (overview)", url: "https://greenviewsresidential.com/dipo-rites/" },
      { label: "GhanaWeb: Puberty rites from Ghana", url: "https://www.ghanaweb.com/GhanaHomePage/tribes/puberty_rites.php" }
    ]
  },
  {
    id: "dzohayem",
    name: "Dzohayem / Osudoku traditional festival observances",
    people: "Osudoku (Dangme)",
    place: "Asutsuare / Osudoku Traditional Area, Greater Accra Region, Ghana",
    when: "Varies by traditional calendar (confirm with Osudoku Traditional Council)",
    summary:
      "Osudoku traditional observances in the Asutsuare/Osudoku area are part of Dangme communal life: a time for homecoming, respect for chiefs and elders, thanksgiving, and cultural continuity. Public English documentation is limited, so local traditional authority remains the best source for specific yearly rites and dates.",
    meaning: [
      "A communal time for unity, gratitude and reaffirmation of Osudoku identity and belonging.",
      "Like other Dangme festivals, it links the living community to ancestors, land and traditional authority."
    ],
    history: [
      "Osudoku (around Asutsuare and the lower Volta area) is one of the Dangme traditional areas. Public festival listings include Osudoku/Asutsuare among Ghana’s traditional festival communities.",
      "The Osudoku area also participates in wider Dangme cultural observances (for example, Ngmayem is celebrated in the Shai-Osudoku district context by traditional council announcement), showing the shared but locally distinct Dangme festival landscape."
    ],
    rituals: [
      "Libation and respect to chiefs, elders and ancestors (as practiced in traditional observance).",
      "Community gathering, music, drumming and dance.",
      "Homecoming and discussion of local development/social matters.",
      "Specific yearly rites should be confirmed with the Osudoku Traditional Council."
    ],
    highlights: ["Osudoku heritage", "Homecoming", "Traditional authority and elders", "Dangme community continuity"],
    culturalSignificance: [
      "Smaller or less-documented festivals are as culturally important as famous ones. The lack of English online documentation is not a lack of cultural value.",
      "Recording and verifying Osudoku festival knowledge with local custodians is an important cultural-preservation opportunity."
    ],
    notes: [
      "This entry is intentionally cautious: public English sources are limited. Before publishing event-specific dates/rites, verify with the Osudoku Traditional Council or authorised local sources.",
      "If you have verified local information, add it with source attribution and community permission."
    ],
    images: [
      {
        src: "https://commons.wikimedia.org/wiki/Special:FilePath/Ada%20Festival.jpg?width=1200",
        alt: "A Dangme cultural festival gathering in Ghana (Ada festival image used as a general Dangme cultural illustration)",
        credit: "Wikimedia Commons contributors (see file page for author)",
        license: "See Wikimedia Commons file page for license details",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Ada_Festival.jpg"
      }
    ],
    refs: [
      { label: "Wikipedia: List of festivals in Ghana (Osudoku/Asutsuare)", url: "https://en.wikipedia.org/wiki/List_of_festivals_in_Ghana" },
      { label: "Ghana National Commission on Culture: Festivals list", url: "https://ghanaculture.gov.gh/festivals-list/" },
      { label: "Modern Ghana: Shai chiefs unveil 2025 Ngmayem Festival (Shai-Osudoku context)", url: "https://www.modernghana.com/news/1426883/shai-chiefs-unveil-2025-ngmayem-festival.html" }
    ]
  }
];

export const CULTURE_REFERENCES: FestivalRef[] = [
  { label: "Ghana National Commission on Culture — Festivals", url: "https://ghanaculture.gov.gh/festivals/" },
  { label: "Ghana National Commission on Culture — Festivals list", url: "https://ghanaculture.gov.gh/festivals-list/" },
  { label: "Wikipedia — List of festivals in Ghana", url: "https://en.wikipedia.org/wiki/List_of_festivals_in_Ghana" },
  { label: "The GaDangme (cultural articles)", url: "https://thegadangme.com/" }
];
