"use client";

import { useEffect, useState } from "react";
import { Badge, Card } from "@/components/ui";
import HolidayCalendar from "@/components/HolidayCalendar";
import { currentUser } from "@/lib/api";
import { displayName } from "@/lib/user";
import {
  DAYS,
  MONTHS,
  WISHES,
  formatDate,
  formatTime,
  occasionFor,
  timeGreeting,
  upcomingDaysOff,
  upcomingOccasions,
  welcomePleasantry,
  type DayOffGroup,
  type Greeting,
  type Occasion,
} from "@/lib/greetings";

type Upcoming = { id: string; name: string; dateLabel: string; date: Date };

type Snapshot = {
  greeting: Greeting;
  date: Greeting;
  time: string;
  pleasantry: Greeting;
  occasion: Occasion | null;
  daysOff: DayOffGroup[];
  observances: Upcoming[];
};

const SCOPE_LABEL: Record<Occasion["scope"], string> = {
  ghana: "Ghana",
  africa: "Africa",
  world: "World",
};

function shortDate(date: Date): string {
  return `${DAYS[date.getDay()].english.slice(0, 3)} ${date.getDate()} ${
    MONTHS[date.getMonth()].english.slice(0, 3)
  }`;
}

function useToday() {
  const [snap, setSnap] = useState<Snapshot | null>(null);

  useEffect(() => {
    const refresh = () => {
      const now = new Date();
      setSnap({
        greeting: timeGreeting(now),
        date: formatDate(now),
        time: formatTime(now),
        pleasantry: welcomePleasantry(now),
        occasion: occasionFor(now),
        // Keep the visible calendar notice short: the next three days off,
        // with the date and a countdown. Everything else is tucked away below.
        daysOff: upcomingDaysOff(now, 400, 1),
        observances: upcomingOccasions(now, 90)
          .filter((u) => u.occasion.scope !== "ghana" && u.daysAway > 0)
          .slice(0, 1)
          .map((u) => ({
            id: u.occasion.id,
            name: u.occasion.name,
            dateLabel: shortDate(u.date),
            date: u.date,
          })),
      });
    };

    refresh();
    // The original banner refreshes its greeting every minute so the
    // morning/afternoon/evening switch happens without a reload.
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return snap;
}

export default function TodayBanner({
  variant = "full",
  name,
}: {
  variant?: "full" | "compact";
  name?: string;
}) {
  const snap = useToday();
  const [accountName, setAccountName] = useState("");
  const [focus, setFocus] = useState<{ date: Date; key: string } | null>(null);

  function focusCalendar(date: Date) {
    setFocus({ date, key: `${date.toISOString()}-${Date.now()}` });
    window.setTimeout(() => {
      const target =
        document.getElementById("calendar") ?? document.getElementById("banner-calendar");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  }

  // The homepage banner has no name prop, so it asks for the session itself.
  // On the hub the full name is passed down directly and this call is skipped.
  useEffect(() => {
    if (name?.trim()) return;
    currentUser()
      .then((user) => setAccountName(displayName(user)))
      .catch(() => {
        /* signed-out visitors simply see the generic greeting */
      });
  }, [name]);

  const who = (name?.trim() || accountName).trim();
  const greetingLine = snap
    ? who
      ? `${snap.greeting.dangme} ${who}!`
      : snap.greeting.dangme
    : "Welcome!";

  if (variant === "compact") {
    return (
      <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border border-line bg-surface px-4 py-2 text-sm shadow-[var(--shadow-soft)]">
        <span className="dialect font-semibold text-fg">{greetingLine}</span>
        <span className="text-accent">{snap ? snap.greeting.english : ""}</span>
        <span className="text-subtle">·</span>
        <span className="text-muted">{snap ? snap.date.english : ""}</span>
        {snap && snap.daysOff[0] && (
          <>
            <span className="text-subtle">·</span>
            <span className="text-muted">
              Next day off: <span className="font-semibold text-fg">{snap.daysOff[0].names[0]}</span>{" "}
              {snap.daysOff[0].countdown}
            </span>
          </>
        )}
        {snap?.occasion && <Badge tone="gold">{snap.occasion.name}</Badge>}
        <a
          href="/calendar"
          className="font-semibold text-accent underline decoration-accent/30 underline-offset-4 transition hover:decoration-accent"
        >
          Calendar
        </a>
      </div>
    );
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Today{snap ? ` · ${snap.time}` : ""}
          </p>
          <h2 className="dialect mt-1 text-xl font-extrabold text-fg sm:text-2xl">
            {greetingLine}
          </h2>
          <p className="mt-1 text-sm font-semibold text-fg">
            {snap ? snap.greeting.english : ""}
            {who ? `, ${who}` : ""}
          </p>
          <p className="dialect mt-2 text-sm text-accent">
            {snap ? snap.pleasantry.dangme : ""}
          </p>
          <p className="mt-1 text-xs text-muted">{snap ? snap.pleasantry.english : ""}</p>
          <p className="mt-3 text-sm font-semibold text-fg">{snap ? snap.date.english : "\u00a0"}</p>
          <p className="dialect text-sm text-muted">{snap ? snap.date.dangme : "\u00a0"}</p>
        </div>

        {snap?.occasion && (
          <div className="rounded-2xl border border-gold-400/40 bg-gold-100/60 p-4 dark:bg-gold-500/10">
            <Badge tone="gold">{SCOPE_LABEL[snap.occasion.scope]} occasion</Badge>
            <p className="mt-2 font-bold text-fg">{snap.occasion.name}</p>
            <p className="mt-1 text-sm text-fg">{snap.occasion.english}</p>
            <p className="dialect mt-1 text-sm text-accent">{snap.occasion.dangme}</p>
          </div>
        )}
      </div>

      {snap && snap.daysOff.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            Next days off
          </p>
          <ul className="mt-2 space-y-1.5">
            {snap.daysOff.map((day) => (
              <li key={day.id}>
                <button
                  type="button"
                  onClick={() => focusCalendar(day.start)}
                  className="flex w-full flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-xl px-1 py-1 text-left text-sm transition hover:bg-elevated"
                >
                  <span className="font-semibold text-fg">{day.names.join(" & ")}</span>
                  <span className="text-muted">{day.dateLabel}</span>
                  <span className="rounded-full bg-elevated px-2 py-0.5 text-[11px] font-semibold text-muted">
                    {day.countdown}
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-accent">
                    {day.holidayCount === 1 ? "1 day off" : `${day.holidayCount} days off`}
                  </span>
                  <span className="ml-auto text-[11px] font-semibold text-subtle">Calendar →</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {snap && snap.observances.length > 0 && (
        <details className="mt-4 border-t border-line pt-4">
          <summary className="cursor-pointer select-none text-xs font-bold uppercase tracking-wider text-muted">
            More dates to note
          </summary>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {snap.observances.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => focusCalendar(item.date)}
                  className="flex w-full justify-between gap-3 rounded-lg px-1.5 py-1 text-left transition hover:bg-elevated"
                >
                  <span className="text-fg">{item.name}</span>
                  <span className="shrink-0 text-muted">{item.dateLabel}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <details className="mt-5 border-t border-line pt-4">
        <summary className="cursor-pointer select-none text-xs font-bold uppercase tracking-wider text-muted">
          Good wishes for every occasion
        </summary>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {WISHES.map((w) => (
            <li
              key={w.id}
              className="flex items-start gap-2 rounded-2xl border border-line bg-elevated/50 px-3 py-2"
            >
              <span aria-hidden>{w.emoji}</span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-fg">{w.english}</span>
                <span className="dialect block text-sm text-accent">{w.dangme}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
      <div id="banner-calendar" className="mt-5 scroll-mt-24 border-t border-line pt-5">
        <HolidayCalendar focus={focus} />
      </div>
    </Card>
  );
}
