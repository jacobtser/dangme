"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  formatDate,
  occasionFor,
  upcomingOccasions,
  type Greeting,
  type Occasion,
  type UpcomingOccasion,
} from "@/lib/greetings";

type Snapshot = {
  date: Greeting;
  today: Occasion | null;
  next: UpcomingOccasion[];
};

/** `YYYY-MM-DD` in local time, for calendar links. */
export function isoDay(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function when(item: UpcomingOccasion): string {
  if (item.daysAway === 1) return "Tomorrow";
  const label = item.date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return item.daysAway < 14 ? `${label}, in ${item.daysAway} days` : label;
}

/**
 * Today's date in English and Dangme, today's occasion if there is one, and
 * the next three. Each occasion opens the calendar on that day.
 */
export default function TodayBanner() {
  const [snap, setSnap] = useState<Snapshot | null>(null);

  useEffect(() => {
    const refresh = () => {
      const now = new Date();
      setSnap({
        date: formatDate(now),
        today: occasionFor(now),
        next: upcomingOccasions(now, 150)
          .filter((item) => item.daysAway > 0)
          .slice(0, 3),
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!snap) {
    return <div className="h-48 rounded-2xl border border-line bg-surface" aria-hidden />;
  }

  return (
    <section aria-label="Today" className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-3 sm:px-5">
        <p className="font-bold text-fg">{snap.date.english}</p>
        <p className="dialect text-muted">{snap.date.dangme}</p>
      </div>

      {snap.today ? (
        <Link
          href={`/calendar?date=${isoDay(new Date())}`}
          className="block border-b border-line bg-gold-100/70 px-4 py-3 transition-colors hover:bg-gold-100 sm:px-5 dark:bg-gold-500/10"
        >
          <span className="font-bold text-fg">Today is {snap.today.name}</span>
          {snap.today.dangme ? (
            <span className="dialect block text-accent">{snap.today.dangme}</span>
          ) : null}
        </Link>
      ) : null}

      <ul>
        {snap.next.map((item) => (
          <li
            key={`${item.occasion.id}-${isoDay(item.date)}`}
            className="border-b border-line"
          >
            <Link
              href={`/calendar?date=${isoDay(item.date)}`}
              className="flex items-baseline justify-between gap-3 px-4 py-3 transition-colors hover:bg-elevated sm:px-5"
            >
              <span className="min-w-0 font-semibold text-fg">{item.occasion.name}</span>
              <span className="shrink-0 text-sm text-muted">{when(item)}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            href="/calendar"
            className="block rounded-b-2xl px-4 py-3 text-sm font-bold text-accent transition-colors hover:bg-elevated sm:px-5"
          >
            Open the calendar
          </Link>
        </li>
      </ul>
    </section>
  );
}
