import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import HolidayCalendar from "@/components/HolidayCalendar";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Dangme days, months, public holidays and observances.",
};

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const params = await searchParams;
  const date = Array.isArray(params.date) ? params.date[0] : params.date;

  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-bold text-fg">Calendar</h1>
        <p className="mt-1 text-muted">
          Day and month names in Dangme, with Ghana&apos;s public holidays and other observances.
          Tap a marked day to read about it.
        </p>
        <HolidayCalendar className="mt-6" initialDate={date} />
      </main>
    </div>
  );
}
