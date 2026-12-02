/**
 * The historical half of Study > Currency.
 *
 * The interactive converters above answer "how much?"; this section answers
 * "what came before?" It shows only historical objects, not current notes and
 * coins, and gives every image a credit and every claim a source.
 */

import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import {
  COMMODITY_MONEY,
  CURRENCY_ERAS,
  CURRENCY_INTRO,
  type CurrencyEra,
} from "@/lib/currencyHistory";

function SourceList({ era }: { era: CurrencyEra }) {
  return (
    <ul className="mt-3 space-y-1">
      {era.sources.map((source) => (
        <li key={source.url} className="text-xs leading-relaxed text-subtle">
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer noopener"
            className="underline decoration-line underline-offset-2 hover:text-accent"
          >
            {source.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function CurrencyHistory() {
  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-accent">History of exchange</p>
            <h2 className="mt-1 text-xl font-extrabold text-fg">
              Cowries, gold dust and the road to the cedi
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{CURRENCY_INTRO}</p>
          </div>
          <Badge tone="accent">Historical objects only</Badge>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {COMMODITY_MONEY.map((item) => (
            <div key={item.title} className="rounded-2xl border border-line bg-elevated/50 p-4">
              <p className="text-sm font-bold text-fg">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-subtle">
          Currency is also a language subject: the Dangme names and the counting
          system are practised in the converter above. Read the{" "}
          <Link href="/citations" className="font-semibold text-accent hover:underline">
            citations and references
          </Link>{" "}
          for the full source list and image credits.
        </p>
      </Card>

      <div className="space-y-4">
        {CURRENCY_ERAS.map((era, index) => (
          <Card key={era.id} className="overflow-hidden">
            <div className="grid gap-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              {era.image ? (
                <figure className="border-b border-line bg-elevated/40 md:border-b-0 md:border-r">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={era.image.src}
                    alt={era.image.alt}
                    loading={index === 0 ? "eager" : "lazy"}
                    className="h-56 w-full object-contain p-4 md:h-full md:min-h-64"
                  />
                  <figcaption className="border-t border-line px-4 py-2 text-[11px] leading-relaxed text-subtle">
                    {era.image.caption}{" "}
                    <a
                      href={era.image.sourceUrl}
                      target="_blank"
                      rel="noreferrer noopener license"
                      className="underline decoration-line underline-offset-2 hover:text-accent"
                    >
                      {era.image.credit}
                    </a>
                    {era.image.licenceUrl ? (
                      <>
                        {" · "}
                        <a
                          href={era.image.licenceUrl}
                          target="_blank"
                          rel="noreferrer noopener license"
                          className="underline decoration-line underline-offset-2 hover:text-accent"
                        >
                          {era.image.licence}
                        </a>
                      </>
                    ) : (
                      <> · {era.image.licence}</>
                    )}
                  </figcaption>
                </figure>
              ) : null}

              <div className="p-5">
                <p className="text-xs font-bold text-accent">{era.period}</p>
                <h3 className="mt-0.5 text-lg font-extrabold text-fg">{era.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{era.summary}</p>
                <ul className="mt-3 space-y-1.5">
                  {era.facts.map((fact) => (
                    <li key={fact} className="flex gap-2 text-xs leading-relaxed text-muted">
                      <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
                <SourceList era={era} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-bold text-fg">How to read this gallery</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Dates describe when an object or currency circulated, not when every
          Dangme community used it. The Gold Coast was a trading network with
          many currencies and local conventions. Images are public domain or
          openly licensed; each caption links to its source, and the platform
          does not reproduce current Ghanaian banknotes or coins.
        </p>
      </Card>
    </div>
  );
}
