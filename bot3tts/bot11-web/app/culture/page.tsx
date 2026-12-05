import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { FESTIVALS } from "@/lib/cultureData";

export const metadata: Metadata = {
  title: "Culture & festivals",
  description: "A researched guide to Dangme festivals, history, meaning and rituals.",
};

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-sm font-bold uppercase tracking-wide text-subtle">{title}</h3>
      <ul className="mt-2 space-y-2 text-sm leading-7 text-muted">
        {items.map((item) => (
          <li key={item} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden /> <span>{item}</span></li>
        ))}
      </ul>
    </div>
  );
}

export default function CulturePage() {
  return (
    <div className="min-h-dvh">
      <SiteNav active="culture" />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-subtle">Culture</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-fg sm:text-5xl">Dangme festivals</h1>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-muted">
          The Dangme people of Ghana carry history in public: in drumbeats, processions, sacred spaces, harvests,
          and homecomings. These festivals are not just dates on a calendar — they are living records of courage,
          faith, family, food, and identity across Ada, Krobo, Shai, Osudoku, Ningo, Prampram and Kpone.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
          This page is a researched guide. It explains the meaning, history, rituals and highlights of major Dangme
          festivals, with references for every major claim. Where local practice varies, confirm details with the
          relevant traditional council.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FESTIVALS.map((f) => (
            <a key={f.id} href={`#${f.id}`} className="rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent">
              <p className="font-bold text-fg">{f.name}</p>
              <p className="mt-1 text-sm text-muted">{f.people}</p>
              <p className="mt-2 text-xs font-semibold text-subtle">{f.when}</p>
            </a>
          ))}
        </div>

        <div className="mt-12 space-y-10">
          {FESTIVALS.map((f) => (
            <article key={f.id} id={f.id} className="scroll-mt-24 rounded-3xl border border-line bg-surface p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">{f.people}</p>
                  <h2 className="mt-2 text-2xl font-bold text-fg sm:text-3xl">{f.name}</h2>
                  <p className="mt-2 text-sm text-muted">{f.place} · {f.when}</p>
                </div>
              </div>

              <p className="mt-5 text-base leading-8 text-fg/90">{f.summary}</p>

              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <Section title="Meaning" items={f.meaning} />
                <Section title="History" items={f.history} />
                <Section title="Rituals and what happens" items={f.rituals} />
                <Section title="Highlights to look for" items={f.highlights} />
              </div>

              {f.notes?.length ? (
                <div className="mt-6 rounded-2xl border border-line bg-elevated/40 p-4">
                  <h3 className="text-sm font-bold text-fg">Careful notes</h3>
                  <ul className="mt-2 space-y-2 text-sm leading-7 text-muted">
                    {f.notes.map((n) => <li key={n}>{n}</li>)}
                  </ul>
                </div>
              ) : null}

              <div className="mt-6 border-t border-line pt-4">
                <h3 className="text-sm font-bold text-fg">References</h3>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {f.refs.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-accent underline decoration-line underline-offset-2 hover:text-fg">{r.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>

        <section className="mt-12 rounded-3xl border border-line bg-elevated/40 p-5 sm:p-7">
          <h2 className="text-2xl font-bold text-fg">A note on respect and accuracy</h2>
          <p className="mt-3 text-sm leading-7 text-muted">
            Dangme culture is living and local. The same festival name can have different details across towns,
            years and traditional councils. This guide gives a careful, sourced overview; for programme dates,
            sacred protocols, dress, photography rules, or participation, follow the guidance of the local traditional
            council and elders.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted">
            See also the <Link href="/calendar" className="text-accent underline decoration-line underline-offset-2">Calendar</Link> for public holidays and observances, and <Link href="/app/orature" className="text-accent underline decoration-line underline-offset-2">Orature</Link> for Dangme stories told by speakers.
          </p>
        </section>
      </main>
    </div>
  );
}
