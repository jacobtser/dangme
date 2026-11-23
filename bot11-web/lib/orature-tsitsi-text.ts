// The full bilingual text of "Tsítsí Kaka Dódómĩ́" (The Song of Unity).
// Dangme is kept exactly as told; the English follows the meaning rather than
// translating word for word.

export type LessonLine = {
  /** The Dangme line, in the storyteller's own words. */
  dangme: string;
  /** The English reading that sits directly beneath it. */
  english: string;
};

export type LessonPart = {
  id: string;
  number: number;
  title: string;
  lines: LessonLine[];
};

export const TSITSI_PARTS: LessonPart[] = [
  {
    id: "part-1",
    number: 1,
    title: "The call to the story",
    lines: [
      {
        dangme:
          "Yɛɛ́ɛ́, wa yā wa yā wa yā wa yā wa yā  wa yā  blɛoo.",
        english:
          "Yeahhh! We are going, we are going, we are going, we are going, we are going, we are going, slowly.",
      },
      {
        dangme:
          "Tsítsí kaka dódómĩ́ ɔ̃, Tsítsí kaka dódómĩ́, Tsítsí kaka dódómĩ́ ɔ̃, Tsítsí kaka dódóm",
        english:
          "The chichi kaka dodomi, chichi kaka dodomi, the chichi kaka dodomi, chichi kaka dodom!",
      },
      {
        dangme: "Kákē peemĩ́ lɛ hĩ ooooo, Tsítsí kaka dódóm!",
        english: "It is unity that is good, ooooh! Chichi kaka dodom!",
      },
      {
        dangme:
          "Yɛɛ́ɛ́, wa mã̄ hyɛ lohwé étɛ̃̄ komɛ̃̄ a kákē peemĩ ɔ̃, benɛ̃́ ba lɛ hã́, ɛhɛ̃ɛ̃́ɛ̃́.",
        english:
          "Yeahhh! Let us look at how the unity of three creatures came about, eheee.",
      },
      {
        dangme:
          "Tsítsí kaka dódómĩ́, Tsítsí kaka dódómĩ́ o, Tsítsí kaka dódómĩ́, Tsítsí kaka dódóm. Kake peemĩ́ lɛ hĩ ooooo, Tsítsí kaka dódóm!",
        english:
          "Chichi kaka dodomi, chichi kaka dodomi, oh, chichi kaka dodomi, chichi kaka dodom. It is unity that is good, ooooh! Chichi kaka dodom!",
      },
      {
        dangme:
          "Kake peemĩ́ lɛ hĩ o hwɛ́! Tsítsí kaka dódóó, kákē peemĩ́ lɛ hĩ ooooo, Tsítsí kaka dódóm!",
        english:
          "Behold, it is unity that is good! Chichi kaka dodoo, it is unity that is good, ooooh, chichi kaka dodom!",
      },
    ],
  },
  {
    id: "part-2",
    number: 2,
    title: "The three creatures",
    lines: [
      {
        dangme:
          "Hwɛ, lohwe étɛ̃̄ komɛ̃̄ hĩsĩ̄ ɔ̃, a pee kákē kɛ nyɛɛ́, kákē pɛ ké tsítsí, kákē pɛ ké káká, kákē pɛ ké dódó",
        english:
          "Behold, there lived three creatures who dwelt together in harmony. One sang “chichi,” another sang “kaka,” and another sang “dodo.”",
      },
      {
        dangme: "Tsítsí, kaka, dódóm, Tsítsí kaka dódó, Tsítsí kaka dodo.",
        english: "Chichi, kaka, dodom, chichi kaka dodo, chichi kaka dodo.",
      },
      {
        dangme:
          "A kákē peemĩ̄ pɛ mĩ ɔ hã́ nɛ̃́ a nã nɔ̃́ n’ã ye ɔ, kákē peemĩ̄ pɛ mĩ nɛ̃ ɔ hã́ nɛ̃́ a nã nɔ̃́ n’ã ye ɔ.",
        english:
          "Their singing together was what put food before them; this united singing was their livelihood.",
      },
    ],
  },
  {
    id: "part-3",
    number: 3,
    title: "The farmer",
    lines: [
      {
        dangme:
          "Nɛ̃ nyũmũ̄ ko hĩsĩ̄ ɔ̃, jãm’ã nyũmũ̄ akuafo, nyũmũ̄ ɔ n’ɔ e húɔ̃̄ ngmɔ̃̄. E hṹɔ̃̄ koko ngmɔ̃̄, nɛ̃ hṹɔ̃̄ ngmã̄ ngmɔ̃̄, nɛ̃ hṹɔ̃̄ blɛfó ngmɔ̃̄, nɛ̃ hṹɔ̃̄ mɔ̃́ ngmɔ̃̄.",
        english:
          "Now, there also lived a man, a farmer, and this man worked the land. He grew cocoa, he grew millet, he grew maize, and he grew rice.",
      },
      {
        dangme:
          "Nɛ ké e ngɛ ngmɔ̃̄ ɔ̃ nɔ̃ nɛ̃ lohwe n’ɔ mɛ̃ ba mãã́ sĩ ɔ̃, nɛ̃ a ngɛ pee ɔ kɛkɛ e ngɔ hã́ nyũmũ̄ ɔ̃ kɛ̃kɛ̃ ngmɛ̃ domĩ nɔ̃. E mãã́ mĩ omɔ̃́ púé sĩ̄, e mãã́ mĩ koko púé sĩ̄, e mãã́ mĩ blɛfó púé sĩ̄, e mãã́ mĩ ngmã̄ púé sĩ̄ ɔ̃.",
        english:
          "Whenever he was on his farm and these creatures came to perch and began to sing, the man would be so happy that he started to dance. He would pour out rice for them, pour out cocoa for them, pour out maize for them, and pour out millet for them.",
      },
      {
        dangme:
          "A mãã́ ye nĩ́ n’ɔ hluu, a bé ngɛ́ n’ã́ mãã́ ye oo, kɛkɛ a je he kɛ ho.",
        english:
          "They would eat plenty of this food, eating until they were completely full, oo, and then they would go away.",
      },
      {
        dangme:
          "Lɔɔ he ɔ, a pɛ mĩ ɔ hã́ nɛ̃́ a nã nɔ̃́ nɛ̃ a ye ɔ, nɛ̃ a tɔɔ́, nɛ̃ a jeé.",
        english:
          "So it was their melody that gave them food to eat; it left them satisfied, and they went on their way.",
      },
    ],
  },
  {
    id: "part-4",
    number: 4,
    title: "The quarrel",
    lines: [
      {
        dangme:
          "Nɛ̃ ligbī ɔ ko basu ɔ, nɛ̃ pɛ ba sɛ a kpɛtíī. Hwɛɛ́, nɛ̃nɛ̃́ pɛ ké tsítsí ɔ e k’í mĩ̄ hã́ wa nã nɔ̃́ ye ɔ nɛ̃, nɛ̃nɛ̃́ pɛ ké káká ɔ e k’í mĩ̄ hã́ wa nã nɔ̃́ ye o, nɛ̃nɛ̃́ pɛ ké dodo ɔ e k’í mĩ̄ hã́ wa nã nɔ̃́ ye oo.",
        english:
          "Then, one day, a dispute broke out among them. Behold, the one who sings chichi said, “It is because of me that we have food to eat.” The one who sings kaka said, “It is because of me that we have food to eat.” The one who sings dodo said, “It is because of me that we have food to eat,” oo.",
      },
    ],
  },
  {
    id: "part-5",
    number: 5,
    title: "The three trials",
    lines: [
      {
        dangme:
          "Lɔɔ he ɔ pɛ sɛ a kpɛtí, kɛ nɛ̃ a kpɛtí ba gbá. Nɛ̃nɛ̃́ pɛ ké tsítsí ɔ ké í ya ye nɔ̃́ mã́ ba oo. Tsítsí ya ngmɔ̃̄ ɔ̃ nɔ̃. Lɛ hṹ e ya mã sĩ̄: tsítsí, tsíitsí, tsíi, tsítsítsítsí, tsítsítsí, tsítsí, tsítsí, tsítsí............",
        english:
          "Because of this, a quarrel arose among them and led to their parting. The one who sings chichi said, “I am going to eat something and come back, oo.” Chichi went to the farm. It went and perched there: chichi, chi, chichi, chi, chi, chichichi…",
      },
      {
        dangme:
          "Nyũmũ̄ hyɛ́we lɛ pó, nĩ́tsṹmĩ ɔ̃ nɔ̃̄ e ngɛ́. E pɛ hluu ɔ e nã kãã́ pɔtɔ lɛ ɔ kɛ nɛ̃ e je ngmɔ̃ nɔ̃, kɛ nɛ̃ e ba dé mɛ̃ kɛ̃́ ɔ̃ “i pɛ hluu ɔ pɔtɔ mĩ. Nyũmũ̄ ɔ̃ plɛ́we nɛ̃́ hyɛ mĩ po”. Káká dé lɛ ké, “aa, í pɛ mĩ ɔ̃ lɛ ngɔɔ nɛ̃́”. Káká hṹ ya ngmɔ̃̄ ɔ̃ nɔ̃̄; lɛ hṹ e ya mã̄ sĩ̄ “ká, kákáká, ká..............................................................................”",
        english:
          "The man did not even glance at it; he was absorbed in his work. It sang for a long time, and when it realised it was growing tired, it left the farm, went back to the others and told them, “I sang and sang until I was worn out, and the man would not even turn to look at me.” Kaka said, “Aah, it is my melody that sounds sweet.” Then Kaka also went to the farm; it too went and perched: “ka, kakaka, ka…”",
      },
      {
        dangme:
          "Lɛ hṹ e pɛ hluu ɔ nyũmũ̄ ɔ̃ ngɛ lɛ hyɛe ɔ, e hwé dadé nɔ̃̄ kãã́ e mãã́ ngmɛ̃ ‘nɔ̃. E ké “é, nyũmũ̄ ɔ̃ mãã́ gbe mĩ̄”.",
        english:
          "It too sang for a long time, and this time the man began to stare at it. He raised his machete as if to strike it. Kaka cried, “Eh! The man is going to kill me!”",
      },
      {
        dangme:
          "Kɛkɛ nɛ̃ je kɛ hō, nɛ̃ ‘ya dé mɛ̃ ké “í pɛ mĩ ɔ ngɔ́ɛ́ hã́ nyũmũ̄ ɔ̃ mwɛ́nɛ́ nɛ ɔ, e piɛ bɔɔ́ nɛ̃́ nyũmũ̄ ɔ po í mĩ oo.",
        english:
          "Then it left and went to tell the others, “My melody is not sweet to the man today; he very nearly cut me, oo.”",
      },
      {
        dangme:
          "Nɛ̃ dódó hṹ dé mɛ ké ɔ “ãaa, tsí dé nyɛ̃, ímĩ̄ dódó ɔ ye pɛ mĩ̄ lɛ hã́ wa nã nɔ̃́ ye ɔ nɛ̃́”.",
        english:
          "Then Dodo spoke up and said to them, “Aaa! Did I not tell you? It is I, Dodo, whose melody gives us food to eat.”",
      },
      {
        dangme:
          "Dódó ya ngmɔ̃̄ ɔ̃ nɔ̃, dódó hṹ ya mã sĩ̄, lɛ̃ hṹ e ya ngɛ pɛe konɛ̃́ nyũmũ̄ ɔ nɛ̃́ hã́ lɛ nɔ̃́, kɛ e ngɛ pɛ mĩ nɔ̃̄ “dómdóm...........................”. ",
        english:
          "Dodo also went to the farm. It too went and perched, and kept on sounding so that the man would give it some food, and it sang, “domdom…”",
      },
      {
        dangme:
          "Hyɛ̃̄, e pɛ hluu ɔ nyũmũ̄ ɔ̃ hyɛ́we lɛ pó ɔ, yũmũ̄ ɔ̃ hyɛ́we lɛ pó.",
        english:
          "Behold, it sang for so long, yet the man would not even look at it.",
      },
      {
        dangme:
          "E kɛ̃ tɛ́ ko ɔ, e ngɔ̃ lú lɛ ɔ, e piɛ bɔɔ́ nɛ̃́ e nãnē kũ̄.",
        english:
          "He picked up a stone and threw it at the creature. It very nearly broke its leg.",
      },
      {
        dangme:
          "Oya, n’ɛ̃ nã kãã́ e pɛ mĩ́ ɔ̃, e ngɔɛ́ hã́ nyũmũ̄ ɔ̃.",
        english:
          "At once, it realised that its melody was not pleasing to the man.",
      },
      {
        dangme:
          "Lɛ̃ hṹ e te kɛ ba, lɛ ‘ba dé a bí ɔmɛ̃ ké “ímĩ̄ hṹ yē pɛmĩ̄ ɔ̃, e ngɔ́ɛ́ hã́ nyũmũ̄ ɔ̃, e piɛ bɔɔ́ nɛ̃́ nyũmũ̄ ɔ̃ kũ í nãnē pó, kɛ tɛ́ nɛ̃́ fia mĩ̄”.",
        english:
          "It too flew back and told its companions, “My melody, too, is not pleasing to the man. He nearly broke my leg with the stone he threw at me.”",
      },
    ],
  },
  {
    id: "part-6",
    number: 6,
    title: "Realisation and reconciliation",
    lines: [
      {
        dangme: "A ba nã kãã́ k’á peé kákē kɛ pɛ lókō e hĩ ooo.",
        english:
          "They came to realise that their melody is good only when they sing it as one, oo.",
      },
      {
        dangme:
          "Lɔɔ he jãã, a ba sɛ̃ɛ̃́ a kpɛtí nĩ́, n’ã ba dla a kpɛtí, nɛ̃ a búá a he nyã oo, n’ã pee kákē.",
        english:
          "For this reason, they came to settle their differences and make peace; they gathered together, oo, and became one.",
      },
      {
        dangme: "Kákē pɛ ké tsítsí, kákē pɛ ké káká, kákē pɛ ké dódó.",
        english: "One sang chichi, one sang kaka, one sang dodo.",
      },
      {
        dangme: "Tsítsí, kaka, dódóm, Tsítsí kaka dódó, Tsítsí kaka dodo.",
        english: "Chichi, kaka, dodom, chichi kaka dodo, chichi kaka dodo.",
      },
      {
        dangme:
          "Tsítsí kaka dódómĩ́, kákē peemĩ̄ lɛ hĩ oo, hwɛɛ, Tsítsí kaka dódóó kákē peemĩ̄ lɛ hĩ oo, Tsítsí kaka dódó!",
        english:
          "Chichi kaka dodomi, it is unity that is good, oo. Behold! Chichi kaka dodoo, it is unity that is good, oo, chichi kaka dodo!",
      },
      {
        dangme:
          "Kákē peemĩ̄ lɛ hĩ, o nṹ? Tsítsí kákáa dódóm, kake peemĩ́ lɛ hĩ ooooo, Tsítsí kaka dódóm!",
        english:
          "It is unity that is good, do you hear? Chichi kakaa dodom, it is unity that is good, ooooh, chichi kaka dodom!",
      },
    ],
  },
  {
    id: "part-7",
    number: 7,
    title: "The return and the reward",
    lines: [
      {
        dangme:
          "Oyá nɛ̃́ lowhí n’ɔ mɛ̃̄ a ngmɛ̃ pɛmĩ̄ nɔ̃ kɛkɛ nɛ̃’ ngɔ nyũmũ̄ ɔ̃ nyã, kɛkɛ nɛ̃ e ké “jíjē nyɛ̃ ho dáa lóko nyɛ̃ bé gbleé ɔ?",
        english:
          "Immediately, the creatures began to sing together, and the man was overjoyed. He said, “Where have you been, that you stayed away and never came?",
      },
      {
        dangme:
          "I hyɛ̄ nyɛ̃ blɔm hluu, Í nã́we nyɛ̃ o, lóko nyɛ̃ bé gbleé nɛ kpaá kō nyɛ̃ bā ló?”",
        english:
          "I waited for you for so long. I could not see you, oo. You stayed away, and now at last you have come!”",
      },
      {
        dangme:
          "E ngmɛ̃ ngɔ̃ nɔ̃̄ hã́ lɛ, kɛ nɛ̃ e ngmɛ̃ domĩ̄ nɔ̃̄, Tsítsí kaka dódóm, Tsítsí kaka dódóm, Tsítsí kaka dódóm, Tsítsí kaka dódóm, Tsítsí kaka dódóm.",
        english:
          "It delighted him, and he began to dance: chichi kaka dodom, chichi kaka dodom, chichi kaka dodom, chichi kaka dodom, chichi kaka dodom.",
      },
      {
        dangme:
          "Tsítsí kaka dódómĩ́, kákē peemĩ̄ lɛ hĩ oo. Hwɛɛ́, Tsítsí kaka dódóó kákē peemĩ̄ lɛ hĩ oo, Tsítsí kaka dódó!",
        english:
          "Chichi kaka dodomi, it is unity that is good, oo. Behold! Chichi kaka dodoo, it is unity that is good, oo, chichi kaka dodo!",
      },
      {
        dangme:
          "E hã́ oyá n’ɔ ɔ, kɛkɛ nɛ̃ a pɛ mĩ̄ ɔ̃ ngɔ hã́ nyũmũ̄ ɔ̃ oo, nɛ̃ e mĩ omɔ̃́ púé sĩ̄, e mĩ koko púé sĩ̄, kɛ’ nɛ̃ mĩ ngmã̄ púé sĩ̄, e mĩ bɛfó púé sĩ̄, kɛkɛ nɛ̃ a ye nĩ́ n’ɔ nɛ̃ a tɔ nã́ã́.",
        english:
          "At once the man gave to them, for their melody was now sweet to him, oo. He poured out rice for them, poured out cocoa, poured out millet, and poured out maize, and they ate this food and were satisfied.",
      },
    ],
  },
  {
    id: "part-8",
    number: 8,
    title: "The lesson for living",
    lines: [
      {
        dangme:
          "Wa nã kã́ã́ k’ó kɛ ó nyɛ̃mĩ́ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké o. K’ó kɛ ó hũɛ̃́ lɛ ngɛɛ, hã́ nɛ̃́ ngɛ̃ pee káké. K’ó kɛ ó tsɛ̄ lɛ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké oo, kákē peemĩ̄ lɛ hĩ oo. Tsítsí kaka dódóm!",
        english:
          "We have learned that if you live with your sibling, you must be united. If you live with your friend, you must be united. If you live with your father, you must be united, oo. It is unity that is good, oo. Chichi kaka dodom!",
      },
      {
        dangme:
          "Kɛkɛ kɛ ó nyɛ̃mĩ́ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké. K’ó kɛ ó tsɛ̄ lɛ ngɛɛ, hã́ nɛ̃́ ngɛ̃ pee káké. K’ó kɛ ó yo lɛ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké. K’ó kɛ ó nyɛ̃mĩ́ lɛ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké, ó kɛ ó hṹɛ̃ lɛ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké. Nyɛ̃ blá nɛ̃́ nyɛ̃ tsṹ ɔ̃ nĩ́? Lɛɛ́ nyɛ̃́ pee kákē oo, kákē peemĩ̄ lɛ hĩ oo. Tsítsí kaka dódóm!",
        english:
          "And when you live with your sibling, you must unite. When you live with your father, you must unite. If you live with your wife, you must unite. If you live with your sibling, you must unite. If you live with your friend, you must unite. Do you work together? Then you too must unite, oo. It is unity that is good, oo. Chichi kaka dodom!",
      },
      {
        dangme:
          "Tsítsí kaka dódómĩ́, kake peemĩ́ lɛ hĩ o hwɛ́! Tsítsí kaka dódóó, kake peemĩ́ lɛ hĩ ooooo, Tsítsí kaka dódóm!",
        english:
          "Chichi kaka dodomi, it is unity that is good, oh, behold! Chichi kaka dodo’o, it is unity that is good, ooooh, chichi kaka dodom!",
      },
      {
        dangme:
          "Tsítsí kaka dódómĩ́, kake peemĩ́ lɛ hĩ o hwɛ́! Tsítsí kaka dódóó, kákē peemĩ́ lɛ hĩ ooooo, Tsítsí kaka dódóm!",
        english:
          "Chichi kaka dodomi, it is unity that is good, oh, behold! Chichi kaka dodo’o, it is unity that is good, ooooh, chichi kaka dodom!",
      },
      {
        dangme:
          "Kákē peemĩ̄ lɛ hĩ o nṹ! Tsítsí kákáa dódóm, Kake peemĩ́ lɛ hĩ ooooo, Tsítsí kaka dódóm!",
        english:
          "It is unity that is good, oo, do you hear! Chichi kakaa dodom, it is unity that is good, ooooh, chichi kaka dodom!",
      },
      {
        dangme:
          "Kɛkɛ kɛ ó yo ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké, k’ó kɛ ó bí lɛ ngɛɛ, hã́ nɛ̃́ ngɛ̃ pee káké oo, k’ó kɛ ó nyɛ̃mĩ́ lɛ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké oo, k’ó kɛ ó nyɛ̃mĩ́ lɛ ngɛ, hã́ nɛ̃́ ngɛ̃ pee káké, kákē peemĩ̄ hĩ oo. Tsítsí kakaa dódómĩ oooooo!",
        english:
          "And if you live with your wife, you must unite. If you live with your child, you must unite, oo. If you live with your sibling, you must unite, oo. If you live with your sibling, you must unite. It is unity that is good, oo. Chichi kakaa dodomi, oooooh!",
      },
    ],
  },
];
