/**
 * Dates, time-based greetings and occasion pleasantries.
 *
 * The time-based greetings and the Dangme day/month names are taken straight
 * from the original Flask project (`static/js/app_main.js` and
 * `game_time_seasons.py`). Holiday wish lines are curated from the project's
 * own Dangme dictionary (data/MODEL_TRAINER.json) — keep them in sync if the
 * dictionary is revised.
 */

export type Greeting = { english: string; dangme: string };

/* ---------------------------------------------------------------- calendar -- */

/** JS `getDay()` index (0 = Sunday) → Dangme + English day names. */
export const DAYS: Greeting[] = [
  { english: "Sunday", dangme: "Hɔgba" },
  { english: "Monday", dangme: "Hɔɛgbí" },
  { english: "Tuesday", dangme: "Pɛplɛgbi" },
  { english: "Wednesday", dangme: "Sɔ̄" },
  { english: "Thursday", dangme: "So" },
  { english: "Friday", dangme: "Soha" },
  { english: "Saturday", dangme: "Hɔ" },
];

export const MONTHS: Greeting[] = [
  { english: "January", dangme: "Jɔ̃ne" },
  { english: "February", dangme: "Lãmĩ" },
  { english: "March", dangme: "Mããle" },
  { english: "April", dangme: "Nɔ̃ɔ̃le" },
  { english: "May", dangme: "Ongɔɔmã" },
  { english: "June", dangme: "Osabú" },
  { english: "July", dangme: "Yomle" },
  { english: "August", dangme: "Mãya" },
  { english: "September", dangme: "Lemɔ" },
  { english: "October", dangme: "Kɔle" },
  { english: "November", dangme: "Sɛklɛ" },
  { english: "December", dangme: "Mãja" },
];

/* ---------------------------------------------------------- time greeting -- */

/**
 * 05–11 morning · 12–16 afternoon · 17–20 evening · otherwise night.
 */
export function timeGreeting(date: Date): Greeting {
  const hour = date.getHours();
  if (hour >= 22 || hour < 12) return { english: "Good morning", dangme: "Í ngã́ã́ mo" };
  if (hour >= 12 && hour < 17) return { english: "Good afternoon", dangme: "Í haā mo?" };
  if (hour >= 17 && hour < 21) return { english: "Good evening", dangme: "Í táá mo ámā?" };
  return { english: "Good night", dangme: "Ó kɛ hwɔm'" };
}

/** A locale-independent date, rendered in English and in Dangme. */
export function formatDate(date: Date): Greeting {
  const day = DAYS[date.getDay()];
  const month = MONTHS[date.getMonth()];
  const d = date.getDate();
  const y = date.getFullYear();
  return {
    // English keeps the familiar "Tuesday, October 20, 2026" order.
    english: `${day.english}, ${month.english} ${d}, ${y}`,
    // Dangme follows the original welcome banner: day, date month year.
    dangme: `${day.dangme}, ${d} ${month.dangme} ${y}`,
  };
}

/** The clock line shown in the original welcome banner (e.g. 2:05 PM). */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * The welcome pleasantry shown under the time greeting.
 *
 * These four lines are copied verbatim from `displayWelcomeMessage()` in
 * `static/js/app_main.js`, so the Next.js hub greets people exactly the same
 * way as the original Flask app. The English line is a plain-language gloss
 * for learners who are still finding their feet in Dangme.
 */
export function welcomePleasantry(date: Date): Greeting {
  const hour = date.getHours();
  if (hour >= 22 && hour < 12) {
    return {
      dangme: "O bɔ mɔ̃́dé kã̄ o je ligbī ɔ sĩ̄sĩ̄ kɛ Dã́ngme kasémĩ̄",
      english: "Good morning — start your day with Dangme learning.",
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      dangme: "Jã nɔ̃́ũũ, ímĩ̄ hṹ í sũɔ̃̄ Dã́ngme be kĩ́kɛ̃ nɛ ɔ",
      english: "It is afternoon — keep your Dangme practice going.",
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      dangme: "Gbɔkuɛ nĩ́kasémĩ be su!",
      english: "Evening study time has arrived!",
    };
  }
  return {
    dangme: "Gbɔkuɛ nĩ́kasémĩ ngɔɔ",
    english: "Evening study is here — a quiet moment to learn.",
  };
}

/* --------------------------------------------------------------- occasions -- */

export type OccasionScope = "ghana" | "africa" | "world";

export type Occasion = {
  id: string;
  /** What the day is called. */
  name: string;
  english: string;
  dangme: string;
  scope: OccasionScope;
};

type DatedOccasion = Occasion & { resolve: (year: number) => Date | null };

function fixed(id: string, name: string, month: number, day: number, english: string, dangme: string, scope: OccasionScope): DatedOccasion {
  return {
    id, name, english, dangme, scope,
    resolve: (year) => new Date(year, month - 1, day),
  };
}

/** Anonymous Gregorian algorithm — Easter Sunday for a given year. */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function shift(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** First Friday of December — Ghana's National Farmers' Day. */
function farmersDay(year: number): Date {
  const dec = new Date(year, 11, 1);
  const offset = (5 - dec.getDay() + 7) % 7; // 5 = Friday
  return new Date(year, 11, 1 + offset);
}

/**
 * Approximate Gregorian dates for the two Eids. Islamic months drift ~11 days
 * a year and Ghana confirms the exact date by moon sighting, so treat these as
 * close guides rather than official dates.
 */
const EID: Record<number, { fitr: [number, number]; adha: [number, number] }> = {
  2025: { fitr: [3, 31], adha: [6, 7] },
  2026: { fitr: [3, 20], adha: [5, 27] },
  2027: { fitr: [3, 10], adha: [5, 17] },
  2028: { fitr: [2, 26], adha: [5, 5] },
  2029: { fitr: [2, 15], adha: [4, 24] },
  2030: { fitr: [2, 5], adha: [4, 13] },
};

function eid(key: "fitr" | "adha"): (year: number) => Date | null {
  return (year) => {
    const e = EID[year];
    if (!e) return null;
    const [m, d] = e[key];
    return new Date(year, m - 1, d);
  };
}

export const OCCASIONS: DatedOccasion[] = [
  /* ------------------------------------------------------------ Ghana ---- */
  fixed("new-year", "New Year's Day", 1, 1, "Happy New Year!", "Oklí bɔ̃ne!", "ghana"),
  fixed("constitution-day", "Constitution Day", 1, 7, "Happy Constitution Day!", "Yehowa nɛ jɔɔ mo.", "ghana"),
  fixed("independence-day", "Independence Day", 3, 6, "Happy Independence Day, Ghana!", "Mó! Ghana!", "ghana"),
  {
    id: "good-friday", name: "Good Friday", scope: "ghana",
    english: "Blessed Good Friday", dangme: "Jɔɔmi nɛ ba o nɔ!",
    resolve: (y) => shift(easterSunday(y), -2),
  },
  {
    id: "easter-monday", name: "Easter Monday", scope: "ghana",
    english: "Happy Easter!", dangme: "Jɔɔmi nɛ ba o nɔ!",
    resolve: (y) => shift(easterSunday(y), 1),
  },
  fixed("may-day", "May Day (Workers' Day)", 5, 1, "Happy Workers' Day!", "O ní tsumi nɛ ye manye!", "ghana"),
  {
    id: "eid-fitr", name: "Eid al-Fitr", scope: "ghana",
    english: "Eid Mubarak!", dangme: "Jɔɔmi nɛ ba o nɔ!", resolve: eid("fitr"),
  },
  {
    id: "eid-adha", name: "Eid al-Adha", scope: "ghana",
    english: "Eid Mubarak!", dangme: "Jɔɔmi nɛ ba o nɔ!",
    resolve: eid("adha"),
  },
  fixed("founders-day", "Founders' Day", 8, 4, "Happy Founders' Day!", "Mó!", "ghana"),
  fixed("nkrumah-day", "Kwame Nkrumah Memorial Day", 9, 21, "Honouring Kwame Nkrumah today", "Tue mi jɔmi nɛ hi o we ɔ mi!", "ghana"),
  {
    id: "farmers-day", name: "National Farmers' Day", scope: "ghana",
    english: "Happy Farmers' Day!", dangme: "O ní tsumi nɛ ye manye!",
    resolve: farmersDay,
  },
  fixed("christmas", "Christmas Day", 12, 25, "Merry Christmas!", "Oklí bɔ̃ne!", "ghana"),
  fixed("boxing-day", "Boxing Day", 12, 26, "Happy Boxing Day!", "Oklí bɔ̃ne!", "ghana"),

  /* ------------------------------------------------------------ Africa --- */
  fixed("africa-day", "Africa Day", 5, 25, "Happy Africa Day!", "Wa suɔ wa sibi.", "africa"),
  fixed("african-child", "Day of the African Child", 6, 16, "Happy Day of the African Child!", "Nyɛ hɛ mi nɛ ba nyami!", "africa"),
  fixed("mandela-day", "Nelson Mandela International Day", 7, 18, "Happy Mandela Day!", "Tue mi jɔmi nɛ hi o we ɔ mi!", "africa"),

  /* ------------------------------------------------------------ World ---- */
  fixed("valentines", "Valentine's Day", 2, 14, "Happy Valentine's Day!", "Wa suɔ wa sibi.", "world"),
  fixed("womens-day", "International Women's Day", 3, 8, "Happy International Women's Day!", "Nyɛ hɛ mi nɛ ba nyami!", "world"),
  fixed("happiness-day", "International Day of Happiness", 3, 20, "Happy Day!", "Jɔɔmi nɛ ba o nɔ!", "world"),
  fixed("earth-day", "Earth Day", 4, 22, "Happy Earth Day!", "Tue mi jɔmi nɛ hi o we ɔ mi!", "world"),
  fixed("environment-day", "World Environment Day", 6, 5, "Happy World Environment Day!", "Tue mi jɔmi nɛ hi o we ɔ mi!", "world"),
  fixed("peace-day", "International Day of Peace", 9, 21, "Peace to you!", "Tue mi jɔmi nɛ hi o we ɔ mi!", "world"),
  fixed("food-day", "World Food Day", 10, 16, "Happy World Food Day!", "O ní tsumi nɛ ye manye!", "world"),
  fixed("un-day", "United Nations Day", 10, 24, "Happy United Nations Day!", "Wa suɔ wa sibi.", "world"),
  fixed("childrens-day", "World Children's Day", 11, 20, "Happy World Children's Day!", "Nyɛ hɛ mi nɛ ba nyami!", "world"),
  fixed("aids-day", "World AIDS Day", 12, 1, "World AIDS Day", "Mawu nɛ tsa mo!", "world"),
  fixed("human-rights-day", "Human Rights Day", 12, 10, "Happy Human Rights Day!", "Wa suɔ wa sibi.", "world"),
];

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** The occasion that falls on `date`, if any. */
export function occasionFor(date: Date): Occasion | null {
  for (const o of OCCASIONS) {
    const when = o.resolve(date.getFullYear());
    if (when && sameDay(when, date)) return o;
  }
  return null;
}

export type UpcomingOccasion = { occasion: Occasion; date: Date; daysAway: number };

/** Occasions coming up within `withinDays` (today included, as `daysAway = 0`). */
export function upcomingOccasions(date: Date, withinDays = 30): UpcomingOccasion[] {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const horizon = shift(today, withinDays);
  const found: UpcomingOccasion[] = [];

  for (const o of OCCASIONS) {
    for (const year of [date.getFullYear(), date.getFullYear() + 1]) {
      const when = o.resolve(year);
      if (!when) continue;
      if (when < today || when > horizon) continue;
      found.push({
        occasion: o,
        date: when,
        daysAway: Math.round((when.getTime() - today.getTime()) / 86_400_000),
      });
    }
  }

  return found.sort((a, b) => a.daysAway - b.daysAway);
}

export type DayOffGroup = {
  id: string;
  /** One or more holidays that fall on consecutive days. */
  names: string[];
  start: Date;
  end: Date;
  /** Whole days from today to the first holiday (0 = today). */
  daysAway: number;
  /** Number of public holidays covered by this group. */
  holidayCount: number;
  /** Example: "Fri 25 – Sat 26 Dec". */
  dateLabel: string;
  /** Example: "in 66 days". */
  countdown: string;
};

function shortDate(date: Date): string {
  const day = DAYS[date.getDay()].english.slice(0, 3);
  const month = MONTHS[date.getMonth()].english.slice(0, 3);
  return `${day} ${date.getDate()} ${month}`;
}

function countdownLabel(daysAway: number): string {
  if (daysAway === 0) return "today";
  if (daysAway === 1) return "tomorrow";
  return `in ${daysAway} days`;
}

/**
 * The next statutory days off, grouped when holidays run back-to-back
 * (Christmas Day + Boxing Day, for example).
 *
 * The important thing for a learner is not the greeting — it is *when* the
 * break starts and how many days away it is. Keeping the list to three
 * groups makes the calendar notice short enough to read at a glance.
 */
export function upcomingDaysOff(date: Date, withinDays = 400, limit = 3): DayOffGroup[] {
  const holidays = upcomingOccasions(date, withinDays).filter(
    (u) => u.occasion.scope === "ghana",
  );

  const grouped: UpcomingOccasion[][] = [];
  for (const holiday of holidays) {
    const last = grouped[grouped.length - 1];
    const previous = last?.[last.length - 1];
    if (last && previous && holiday.daysAway === previous.daysAway + 1) {
      last.push(holiday);
    } else {
      grouped.push([holiday]);
    }
  }

  return grouped.slice(0, limit).map((group) => {
    const first = group[0];
    const last = group[group.length - 1];
    return {
      id: group.map((g) => g.occasion.id).join("+"),
      names: group.map((g) => g.occasion.name),
      start: first.date,
      end: last.date,
      daysAway: first.daysAway,
      holidayCount: group.length,
      dateLabel:
        group.length === 1
          ? shortDate(first.date)
          : `${shortDate(first.date)} – ${shortDate(last.date)}`,
      countdown: countdownLabel(first.daysAway),
    };
  });
}

/* ------------------------------------------------------- personal wishes -- */

/** Everyday good wishes for a personal milestone — no date attached. */
export const WISHES: (Occasion & { emoji: string })[] = [
  

  
];
