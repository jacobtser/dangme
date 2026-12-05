export type FestivalRef = { label: string; url: string };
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
  notes?: string[];
  refs: FestivalRef[];
};

export const FESTIVALS: Festival[] = [
  {
    id: "asafotufiami",
    name: "Asafotufiami (Asafotu Fiam)",
    people: "Ada (Dangme)",
    place: "Big Ada, Ada East, Greater Accra Region",
    when: "First week of August (annual)",
    summary:
      "A historic Ada festival of remembrance that honours warriors, ancestors and chiefs through musketry, procession and communal cleansing.",
    meaning: [
      "In Dangme usage, ‘Asafotufiam/Asafotufiami’ is explained as divisional firing of musketry; ‘Asafo’ refers to warrior companies and ‘tu’ to a gun/musket.",
      "The festival keeps alive Ada memories of conflict, survival, leadership and collective identity."
    ],
    history: [
      "Ada oral history links the festival to the many wars fought by the Dangme/Ada people as they defended and established their territory, including conflicts such as the Katamanso War (1826), the Glover war (1876), attacks involving Anlo in 1770 and the battle of Nonobe (1750), as reported in public accounts of the festival.",
      "When large-scale wars ended, the homecoming rituals for returning warriors (including feet-washing and musket firing) were transformed into a public festival to celebrate soldiers, ancestors and past chiefs who secured Ada’s survival."
    ],
    rituals: [
      "Thursday: arrivals, house cleaning, libation at family shrines and vigil.",
      "Friday dawn: the two Asafo companies (Akomfode and Asorkor) beat drums and march to Luhuese on the outskirts of Big Ada.",
      "Young men of age are initiated into Asafo companies and taught musket handling/loading/firing and traditional battle formation.",
      "A mock battle and procession return to Big Ada in traditional military attire with leaves and palm branches, amid musketry and war cries.",
      "At Kpomkpo-Panya (historic departure/return point by the riverside), companies fire three volleys into the river, dip feet and wash hands to cast away misfortune and welcome good in the year ahead."
    ],
    highlights: ["Asafo companies (Akomfode, Asorkor)", "Musketry firing (symbolic)", "War attire and mock battle", "Riverside cleansing at Kpomkpo-Panya", "Durbar and communal celebration"],
    notes: [
      "Membership in Asafo companies is traditionally matrilineal (by lineage), as recorded in public cultural accounts.",
      "Treat musketry as a cultural performance under local authority and safety rules."
    ],
    refs: [
      { label: "Wikipedia: Asafotufiam Festival", url: "https://en.wikipedia.org/wiki/Asafotufiam_Festival" },
      { label: "Encyclopaedia Africana: The War Festival (Asafotufiam)", url: "https://encyclopaediaafricana.com/the-war-festival-asafotufiam-festival-of-the-people-of-ada-in-ghana/" },
      { label: "Ghana Culture: Festivals list", url: "https://ghanaculture.gov.gh/festivals-list/" }
    ]
  },
  {
    id: "ngmayem",
    name: "Ngmayem (Ngma-yem)",
    people: "Manya Krobo (Dangme), with related millet observances in Shai-Osudoku",
    place: "Krobo Odumase / Somanya (Manya Krobo), Eastern Region; Dodowa (Shai-Osudoku has its own Ngmayem observance)",
    when: "October (often the last two Sundays; annual)",
    summary:
      "A Manya Krobo harvest thanksgiving centred on millet (ngma), celebrating food, identity and development after the earlier yam festival (Yeliyem).",
    meaning: [
      "The name comes from Dangme: ‘Ngma’ (millet) and ‘yem’ (eat) — the eating/celebration of newly harvested millet.",
      "It marks gratitude for harvest and communal renewal."
    ],
    history: [
      "Ngmayem was introduced and established in 1944 during the reign of Konor Nene Azu Mate Kole (paramount chief of Manya Krobo).",
      "It replaced an earlier festival, Yeliyem (‘eating of yam’), reflecting the agricultural importance of millet among the Krobo and creating a festival focused on thanksgiving and communal identity."
    ],
    rituals: [
      "Traditional ceremonies led by chiefs, elders and the Manya Krobo community.",
      "Thanksgiving ceremonies, drumming, dancing and a grand durbar of chiefs and people.",
      "Community leaders address social and development issues affecting Krobo people.",
      "Family/homecoming gatherings that reunite Krobo people living outside the traditional area."
    ],
    highlights: ["Millet harvest thanksgiving", "Durbar of chiefs", "Drumming and dancing", "Homecoming and development dialogue"],
    notes: [
      "Shai Traditional Council also celebrates Ngmayem in Dodowa (Shai Osudoku District), showing the wider Dangme millet-heritage observance; local customs may differ by traditional area."
    ],
    refs: [
      { label: "Wikipedia: Ngmayem", url: "https://en.wikipedia.org/wiki/Ngmayem" },
      { label: "Modern Ghana: Shai chiefs unveil 2025 Ngmayem Festival", url: "https://www.modernghana.com/news/1426883/shai-chiefs-unveil-2025-ngmayem-festival.html" },
      { label: "Ghana Embassy Berlin: Festivals (archived reference)", url: "https://web.archive.org/web/20200813074601/https://ghanaemberlin.de/travel-tourism/festival/" }
    ]
  },
  {
    id: "kloyosikplem",
    name: "Kloyosikplemi (Kloyosikplem)",
    people: "Yilo Krobo (Dangme)",
    place: "Somanya / Yilo Krobo, Eastern Region",
    when: "Usually November (annual; exact week set by traditional council)",
    summary:
      "The Yilo Krobo festival of ancestral strength and homecoming, remembered for the return to the Krobo Mountain and the unity of Yilo Krobo people.",
    meaning: [
      "Public accounts describe Kloyosikplemi as a festival of ancestral strength/heritage and communal renewal for Yilo Krobo.",
      "It honours ancestors and reinforces Yilo Krobo identity and unity."
    ],
    history: [
      "Yilo Krobo tradition connects the festival to Krobo history, including the experience around Krobo Mountain and the community’s resilience and return/homecoming.",
      "It is celebrated by Yilo Krobo communities with the traditional council and elders leading the observance."
    ],
    rituals: [
      "A pilgrimage/visit to Krobo Mountain (Kloyom) is a central feature in many celebrations.",
      "Durbar of chiefs and people, libation and thanksgiving.",
      "Cultural performances: drumming, dancing, singing and display of Krobo heritage.",
      "Community development discussions and homecoming activities."
    ],
    highlights: ["Krobo Mountain (Kloyom) visit", "Durbar of chiefs", "Ancestral remembrance", "Krobo drumming and dance"],
    notes: [
      "Details can vary by year and by local traditional arrangements; confirm the year’s programme with the Yilo Krobo Traditional Council."
    ],
    refs: [
      { label: "Wikipedia: List of festivals in Ghana (Kloyosikplem)", url: "https://en.wikipedia.org/wiki/List_of_festivals_in_Ghana" },
      { label: "Ghana-Net: Festivals of Ghana (month guide)", url: "https://ghana-net.com/festivals-of-ghana/" },
      { label: "Ghana Culture: Festivals list", url: "https://ghanaculture.gov.gh/festivals-list/" }
    ]
  },
  {
    id: "dipo",
    name: "Dipo",
    people: "Krobo and Shai (Dangme)",
    place: "Krobo Odumase (Manya Krobo) and Shai areas, Eastern Region",
    when: "April (annual; by traditional schedule)",
    summary:
      "A revered Krobo/Shai puberty rite of passage that prepares young women for adulthood through instruction, ritual and public celebration.",
    meaning: [
      "Dipo marks transition from girlhood to womanhood and readiness for adult responsibility.",
      "It is also a cultural institution for teaching values, identity and community expectations (and is discussed in modern debates about rights and tradition)."
    ],
    history: [
      "Oral accounts attribute the institution of Dipo to a priestess known as Klowɛki.",
      "It has long been practiced among Krobo (and in Shai areas) and remains one of Ghana’s most widely known traditional rites."
    ],
    rituals: [
      "Announcement by the chief priest (Nako) and presentation of eligible girls by families.",
      "Head shaving and dressing in cloth (signifying transition).",
      "Ritual bath/libation by the priest; goats may be presented by families for purification/blessing rites.",
      "The sacred-stone virginity test is a traditional requirement (a practice that has generated contemporary human-rights/cultural debate).",
      "A period of seclusion and instruction by elder women on domestic skills, womanhood, sexuality, childbirth and social responsibilities.",
      "Klama dance, dressing in kente/beads and public celebration; families may begin marriage inquiries afterward."
    ],
    highlights: ["Klama dance", "Beads and kente", "Elder women’s instruction", "Community procession", "Cultural identity"],
    notes: [
      "Dipo is both culturally significant and publicly debated; modern communities and advocates discuss consent, privacy, dignity and girls’ rights. Present it with respect for culture and for the wellbeing/rights of girls and women."
    ],
    refs: [
      { label: "Wikipedia: Dipo", url: "https://en.wikipedia.org/wiki/Dipo" },
      { label: "Ghana Culture: Dipo (Puberty rites) Festival", url: "https://ghanaculture.gov.gh/festivals-list/" },
      { label: "GreenViews: Dipo rites (overview)", url: "https://greenviewsresidential.com/dipo-rites/" }
    ]
  },
  {
    id: "dzohayem",
    name: "Dzohayem / Osudoku (Asutsuare) festival observances",
    people: "Osudoku (Dangme)",
    place: "Asutsuare / Osudoku Traditional Area, Greater Accra Region",
    when: "Varies by traditional calendar (check local traditional council)",
    summary:
      "Osudoku traditional observances bring the community together around heritage, leadership and local identity in the Asutsuare/Osudoku area.",
    meaning: [
      "A community moment for thanksgiving, unity and respect for Osudoku tradition and authority.",
    ],
    history: [
      "Osudoku (around Asutsuare and the lower Volta area) maintains traditional festival observances as part of Dangme cultural life.",
      "Public listings identify Osudoku/Asutsuare festival observances among Ghana’s traditional festivals; local details are held by the traditional council."
    ],
    rituals: [
      "Libation and respect to elders/chiefs.",
      "Community gathering, music and dance.",
      "Homecoming and local development conversations (varies by year)."
    ],
    highlights: ["Osudoku heritage", "Community homecoming", "Traditional leadership"],
    notes: [
      "Publicly available English documentation is limited compared with the larger festivals. Verify specific dates/rites with the Osudoku Traditional Council before publishing event-specific claims."
    ],
    refs: [
      { label: "Wikipedia: List of festivals in Ghana (Osudoku/Asutsuare)", url: "https://en.wikipedia.org/wiki/List_of_festivals_in_Ghana" },
      { label: "Ghana Culture: Festivals list", url: "https://ghanaculture.gov.gh/festivals-list/" }
    ]
  }
];