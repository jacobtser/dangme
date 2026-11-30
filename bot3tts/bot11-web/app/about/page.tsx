import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import credits from "@/lib/image-credits.json";

export const metadata: Metadata = {
  title: "About",
  description: "What Kwēnɔ̄kĩ́ is, where its content comes from, and credits.",
};

type Credit = {
  english: string;
  dangme: string;
  author: string;
  license: string;
  license_url: string;
  source: string;
};

export default function AboutPage() {
  const rows = credits as Credit[];

  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-bold text-fg">About Kwēnɔ̄kĩ́</h1>
        <p className="mt-3 text-lg text-fg">
          Kwēnɔ̄kĩ́ helps people learn Dangme: translating between Dangme and English, listening to
          stories, studying sounds, numbers and words, and practising with short games.
        </p>
        <p className="mt-3 text-muted">
          Translations come from a model trained for Dangme and from a dictionary. They are not always
          right. When you see a mistake, send a correction from the translator, and suggest
          improvements in{" "}
          <Link href="/ideas" className="font-bold text-accent hover:underline">
            Ideas
          </Link>
          .
        </p>

        <h2 className="mt-10 text-2xl font-bold text-fg">Stories</h2>
        <p className="mt-2 text-muted">Orature stories are told by Kenney Nyanya.</p>

        <h2 className="mt-10 text-2xl font-bold text-fg">Data</h2>
        <p className="mt-2 text-muted">
          The translator was trained with several sources, including the English–Dangme sentence
          pairs from the MT560 collection (CC BY 4.0).
        </p>

        <h2 id="picture-credits" className="mt-10 scroll-mt-24 text-2xl font-bold text-fg">
          Picture credits
        </h2>
        <p className="mt-2 text-muted">
          Most pictures in Study and the picture game come from Wikimedia Commons. The pictures below
          are credited to their authors under the licence shown; the others are in the public
          domain. Our copies are resized.
        </p>
        <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
          {rows.map((row) => (
            <li key={`${row.english}-${row.source}`} className="py-2">
              <span className="font-bold text-fg">{row.english}</span>
              {row.dangme ? <span className="dialect text-muted"> ({row.dangme})</span> : null}
              <span className="text-muted">: </span>
              <a
                href={row.source}
                target="_blank"
                rel="noopener noreferrer"
                className="text-fg underline decoration-line-strong underline-offset-2 hover:text-accent"
              >
                {row.author || "Wikimedia Commons contributor"}
              </a>
              <span className="text-muted">, </span>
              {row.license_url ? (
                <a
                  href={row.license_url}
                  target="_blank"
                  rel="noopener noreferrer license"
                  className="text-muted underline decoration-line underline-offset-2 hover:text-accent"
                >
                  {row.license}
                </a>
              ) : (
                <span className="text-muted">{row.license}</span>
              )}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
