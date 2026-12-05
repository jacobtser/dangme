import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { FESTIVALS, CULTURE_REFERENCES } from "@/lib/cultureData";

export const metadata: Metadata = {
  title: "Culture & festivals",
  description: "A researched, cited guide to Dangme festivals, history, meaning and rituals.",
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
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-subtle">Culture & heritage</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-fg sm:text-5xl">Dangme festivals</h1>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-muted">
          Among the Dangme people of Ghana, a festival is never just a celebration. It is history made visible —
          a public return to memory, ancestry, harvest, courage, womanhood, prayer, music and community. From the
          musketry of Ada to the millet thanksgiving of Krobo and the mountain pilgrimage of Yilo Krobo, each
          festival carries a people’s story in its own language of ritual.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
          This guide is researched and cited. It summarises meaning, history, rituals, cultural significance and
          highlights for major Dangme festivals. Where local practice varies by town, year or traditional council,
          that is noted. For event-specific dates and sacred protocols, follow the relevant traditional council.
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
                <div className="max-w-3xl">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">{f.people}</p>
                  <h2 className="mt-2 text-2xl font-bold text-fg sm:text-3xl">{f.name}</h2>
                  <p className="mt-2 text-sm text-muted">{f.place}</p>
                  <p className="mt-1 text-sm font-semibold text-subtle">{f.when}</p>
                </div>
              </div>

              <p className="mt-5 max-w-4xl text-base leading-8 text-fg/90">{f.summary}</p>

              {f.images?.length ? (
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {f.images.map((img) => (
                    <figure key={img.src} className="overflow-hidden rounded-2xl border border-line bg-elevated/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.src} alt={img.alt} className="h-64 w-full object-cover bg-muted/10" loading="lazy" />
                      <figcaption className="px-4 py-3 text-xs leading-6 text-muted">
                        <span className="block">{img.alt}</span>
                        <span className="block mt-1">Credit: {img.credit}. License: {img.license}. </span>
                        <a href={img.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline decoration-line underline-offset-2">Image source</a>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : null}

              <div className="mt-8 grid gap-8 lg:grid-cols-2">
                <Section title="Meaning" items={f.meaning} />
                <Section title="History" items={f.history} />
                <Section title="Rituals and what happens" items={f.rituals} />
                <Section title="Cultural significance" items={f.culturalSignificance} />
                <Section title="Highlights to look for" items={f.highlights} />
                {f.notes?.length ? <Section title="Careful notes" items={f.notes} /> : <div />}
              </div>

              <div className="mt-8 border-t border-line pt-5">
                <h3 className="text-sm font-bold text-fg">References & citations</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {f.refs.map((r, i) => (
                    <li key={r.url} className="flex gap-2 text-muted">
                      <span className="shrink-0 font-semibold text-subtle">[{i + 1}]</span>
                      <span>
                        {r.label}.{" "}
                        <a href={r.url} target="_blank" rel="noopener noreferrer" className="break-all text-accent underline decoration-line underline-offset-2 hover:text-fg">{r.url}</a>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>

        <section className="mt-12 rounded-3xl border border-line bg-elevated/40 p-5 sm:p-7">
          <h2 className="text-2xl font-bold text-fg">General references</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {CULTURE_REFERENCES.map((r) => (
              <li key={r.url} className="text-muted">
                {r.label}: <a href={r.url} target="_blank" rel="noopener noreferrer" className="break-all text-accent underline decoration-line underline-offset-2">{r.url}</a>
              </li>
            ))}
          </ul>
          <h2 className="mt-8 text-2xl font-bold text-fg">Academic integrity & respect</h2>
          <p className="mt-3 text-sm leading-7 text-muted">
            This page is a curated public-knowledge summary with source links. It does not replace oral history,
            traditional authority, or primary field research. Festival details vary by town, year and council.
            For programme dates, sacred protocols, dress, photography, or participation, consult the relevant
            traditional council and elders. Images are sourced from Wikimedia Commons and credited with author,
            licence and source link on each image.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted">
            See also <Link href="/calendar" className="text-accent underline decoration-line underline-offset-2">Calendar</Link> and <Link href="/app/orature" className="text-accent underline decoration-line underline-offset-2">Orature</Link>.
          </p>
        </section>
      </main>
    </div>
  );
}
