import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import HolidayCalendar from "@/components/HolidayCalendar";

export const metadata: Metadata = {
  title: "Calendar — Kwēnɔ̄kĩ́",
  description: "Dangme days, months, and holidays.",
};

export default function CalendarPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">Calendar</h1>
        <div className="mt-6">
          <HolidayCalendar />
        </div>
      </main>
    </div>
  );
}
