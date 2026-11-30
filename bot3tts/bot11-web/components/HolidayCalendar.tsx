"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, cn } from "@/components/ui";
import {
  DAYS,
  MONTHS,
  formatDate,
  occasionFor,
  upcomingOccasions,
  type Occasion,
  type UpcomingOccasion,
} from "@/lib/greetings";

const SCOPE_LABEL: Record<Occasion["scope"], string> = {
  ghana: "Public holiday",
  africa: "African observance",
  world: "World observance",
};

const SCOPE_TONE: Record<Occasion["scope"], "gold" | "success" | "neutral"> = {
  ghana: "gold",
  africa: "success",
  world: "neutral",
};

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function monthCells(month: Date): Date[] {
  const first = startOfMonth(month);
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
  return Array.from(
    { length: 42 },
    (_, index) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  );
}

type Focus = { date: Date; key: string } | null;

/**
 * A month calendar with Dangme day and month names.
 *
 * Days that carry a public holiday or observance are marked in gold. Tapping a
 * marked day explains it; the "Coming up" list jumps straight to a future
 * holiday, which is what the homepage notice links to.
 */
export default function HolidayCalendar({
  focus = null,
  initialDate,
  className,
}: {
  focus?: Focus;
  /** `YYYY-MM-DD`: open on this day (links from the home page use it). */
  initialDate?: string;
  className?: string;
}) {
  const [month, setMonth] = useState<Date | null>(null);
  const [selected, setSelected] = useState<Date | null>(null);
  const [upcoming, setUpcoming] = useState<UpcomingOccasion[]>([]);

  useEffect(() => {
    const now = new Date();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(initialDate ?? "");
    const start = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : now;
    const opening = Number.isNaN(start.getTime()) ? now : start;
    setMonth(startOfMonth(opening));
    setSelected(opening);
    setUpcoming(upcomingOccasions(now, 150).slice(0, 5));
  }, [initialDate]);

  useEffect(() => {
    if (!focus) return;
    setMonth(startOfMonth(focus.date));
    setSelected(focus.date);
  }, [focus]);

  const cells = useMemo(() => (month ? monthCells(month) : []), [month]);
  const selectedOccasion = selected ? occasionFor(selected) : null;
  const today = useMemo(() => new Date(), []);

  function goToMonth(delta: number) {
    setMonth((current) => {
      if (!current) return current;
      return new Date(current.getFullYear(), current.getMonth() + delta, 1);
    });
  }

  function pick(date: Date) {
    setSelected(date);
    if (month && date.getMonth() !== month.getMonth()) {
      setMonth(startOfMonth(date));
    }
  }

  if (!month) {
    return (
      <div
        className={cn(
          "min-h-[22rem] rounded-2xl border border-line bg-surface",
          className,
        )}
        aria-hidden
      />
    );
  }

  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-lg font-extrabold text-fg">
            {MONTHS[month.getMonth()].english}{" "}
            <span className="text-subtle">{month.getFullYear()}</span>
          </p>
          <p className="dialect text-sm text-accent">{MONTHS[month.getMonth()].dangme}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToMonth(-1)}
            aria-label="Previous month"
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setMonth(startOfMonth(now));
              setSelected(now);
            }}
            className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => goToMonth(1)}
            aria-label="Next month"
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
          >
            →
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1" role="grid" aria-label="Month calendar">
        {DAYS.map((day) => (
          <div
            key={day.english}
            role="columnheader"
            className="pb-1 text-center text-[10px] font-bold text-subtle"
          >
            <span className="sm:hidden">{day.english.slice(0, 1)}</span>
            <span className="hidden sm:inline">{day.english.slice(0, 3)}</span>
          </div>
        ))}
        {cells.map((date) => {
          const inMonth = date.getMonth() === month.getMonth();
          const occasion = occasionFor(date);
          const isToday = sameDay(date, today);
          const isSelected = selected ? sameDay(date, selected) : false;
          return (
            <button
              key={date.toISOString()}
              type="button"
              onClick={() => pick(date)}
              aria-label={`${formatDate(date).english}${
                occasion ? ` — ${occasion.name}` : ""
              }`}
              aria-pressed={isSelected}
              className={cn(
                "relative grid h-9 place-items-center rounded-xl text-sm transition-colors sm:h-10",
                !inMonth && "text-subtle/40",
                inMonth && !occasion && "text-fg hover:bg-elevated",
                occasion && "font-bold text-gold-600 hover:bg-gold-100/70 dark:text-gold-300 dark:hover:bg-gold-500/15",
                isToday && "ring-1 ring-accent/50",
                isSelected && "bg-accent-soft text-accent ring-2 ring-accent",
              )}
            >
              {date.getDate()}
              {occasion ? (
                <span
                  aria-hidden
                  className="absolute bottom-1 h-1 w-1 rounded-full bg-gold-500"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-elevated/50 px-4 py-3">
        {selected ? (
          <>
            <p className="text-xs font-semibold text-muted">{formatDate(selected).english}</p>
            <p className="dialect text-xs text-subtle">{formatDate(selected).dangme}</p>
            {selectedOccasion ? (
              <div className="mt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-fg">{selectedOccasion.name}</p>
                  <Badge tone={SCOPE_TONE[selectedOccasion.scope]}>
                    {SCOPE_LABEL[selectedOccasion.scope]}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-fg">{selectedOccasion.english}</p>
                <p className="dialect mt-0.5 text-sm text-accent">{selectedOccasion.dangme}</p>
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted">
                No public holiday or observance on this day. Use it to practise the date in
                Dã́ngme.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">Tap a day to see its occasion.</p>
        )}
      </div>

      {upcoming.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-[11px] font-bold text-subtle">
            Coming up
          </p>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {upcoming.map((item) => (
              <li key={`${item.occasion.id}-${item.date.toISOString()}`}>
                <button
                  type="button"
                  onClick={() => pick(item.date)}
                  className="flex w-full items-baseline justify-between gap-2 rounded-lg px-1.5 py-1 text-left text-sm transition hover:bg-elevated"
                >
                  <span className="min-w-0 truncate font-semibold text-fg">
                    {item.occasion.name}
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold text-subtle">
                    {item.daysAway === 0
                      ? "today"
                      : item.daysAway === 1
                        ? "tomorrow"
                        : `in ${item.daysAway} days`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-subtle">
        Gold marks a public holiday or observance. Eids follow the moon sighting, so treat
        those dates as close guides.
      </p>
    </div>
  );
}
