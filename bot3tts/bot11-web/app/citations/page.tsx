import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Badge, Card } from "@/components/ui";
import { CORE_BIBLIOGRAPHY } from "@/lib/researchData";
import { CURRENCY_ERAS } from "@/lib/currencyHistory";

export const metadata: Metadata = {
  title: "Citations & references",
  description:
    "How to cite Kwēnɔ̄kĩ́, the sources behind its language, curriculum and currency content, image credits, and acknowledgements.",
};

const PLATFORM_URL = "https://dangme-kanelo.vercel.app";

const SOURCE_GROUPS = [
  {
    title: "Language and research",
    intro:
      "Catalogue records, language references and the core Dangme bibliography. Follow the record for the edition and access conditions.",
    links: [
      {
        label: "Glottolog — Adangme (adan1247)",
        href: "https://glottolog.org/resource/languoid/id/adan1247",
        note: "Classification, dialects and bibliography. CC BY 4.0.",
      },
      {
        label: "Ethnologue — Dangme (ada)",
        href: "https://www.ethnologue.com/language/ada/",
        note: "Language identification and population. Some detail requires a subscription.",
      },
      {
        label: "Ghana Journal of Linguistics",
        href: "https://www.ajol.info/index.php/gjl",
        note: "Peer-reviewed open-access linguistics from Ghana.",
      },
      {
        label: "Journal of West African Languages",
        href: "https://journalofwestafricanlanguages.org/",
        note: "West African language description and comparative work.",
      },
      {
        label: "Legon Journal of the Humanities",
        href: "https://www.ajol.info/index.php/ljh",
        note: "Humanities scholarship from the University of Ghana.",
      },
    ],
  },
  {
    title: "Curriculum and education",
    intro:
      "Official curriculum and examination bodies. The Study syllabus links to these sources rather than copying their documents.",
    links: [
      {
        label: "NaCCA — National Council for Curriculum and Assessment",
        href: "https://nacca.gov.gh/",
        note: "Ghanaian Language curriculum and teacher guidance.",
      },
      {
        label: "WAEC Ghana",
        href: "https://www.waecgh.org/",
        note: "Examination syllabi, timetables and results information.",
      },
      {
        label: "University of Education, Winneba",
        href: "https://www.uew.edu.gh/",
        note: "Ghanaian-language teacher education and applied linguistics.",
      },
      {
        label: "University of Ghana — Linguistics",
        href: "https://www.ug.edu.gh/linguistics/",
        note: "Department page and research information.",
      },
      {
        label: "UGSpace institutional repository",
        href: "https://ugspace.ug.edu.gh/",
        note: "Theses and dissertations, including Ghanaian-language research.",
      },
    ],
  },
  {
    title: "History, currency and material culture",
    intro:
      "Museum, central-bank and archive records used in the Study > Currency history gallery.",
    links: [
      {
        label: "Bank of Ghana — Evolution of Currency in Ghana",
        href: "https://www.bog.gov.gh/bank-notes-coins/evolution-of-currency-in-ghana/",
        note: "Cowries, gold dust, the Ghana pound and the cedi.",
      },
      {
        label: "Bank of Ghana — Bank notes of Ghana",
        href: "https://www.bog.gov.gh/bank-notes-coins/bank-notes-of-ghana/",
        note: "Historical note series from 1958 onwards.",
      },
      {
        label: "British Museum — manilla currency",
        href: "https://www.britishmuseum.org/collection/object/E_Af1909-0511-1",
        note: "Manillas as currency in West Africa, 15th–20th century.",
      },
      {
        label: "Smithsonian NMAAHC — Cowrie shells and trade power",
        href: "https://nmaahc.si.edu/cowrie-shells-and-trade-power",
        note: "Cowries as money and trade goods.",
      },
      {
        label: "Smithsonian — Akan gold weight",
        href: "https://www.si.edu/object/akan-gold-weight%3Anmah_1251921",
        note: "Brass weights used to measure gold dust.",
      },
      {
        label: "Princeton University Art Museum — abrammuo",
        href: "https://artmuseum.princeton.edu/art/collections/objects/36489",
        note: "Gold weights and the gold-dust currency system.",
      },
      {
        label: "Ashmolean Museum — a brass manilla from West Africa",
        href: "https://www.ashmolean.org/article/brass-manilla-west-africa",
        note: "Manillas as general-purpose currency.",
      },
      {
        label: "The National Archives — West African Currency Board",
        href: "https://discovery.nationalarchives.gov.uk/details/r/C5173",
        note: "Administrative records of the Board, established 1912.",
      },
    ],
  },
];

const SOFTWARE = [
  {
    label: "Next.js",
    href: "https://nextjs.org/",
    note: "Web application framework, MIT licence.",
  },
  {
    label: "React",
    href: "https://react.dev/",
    note: "User-interface library, MIT licence.",
  },
  {
    label: "Flask",
    href: "https://flask.palletsprojects.com/",
    note: "Python web framework used by the legacy service, BSD-3-Clause.",
  },
  {
    label: "MarianMT / Hugging Face Transformers",
    href: "https://huggingface.co/docs/transformers/",
    note: "Neural machine translation tooling, Apache-2.0.",
  },
  {
    label: "CTranslate2",
    href: "https://opennmt.net/CTranslate2/",
    note: "Efficient inference engine, MIT licence.",
  },
];

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="font-semibold text-fg underline decoration-line-strong underline-offset-2 hover:text-accent"
    >
      {children}
    </a>
  );
}

export default function CitationsPage() {
  const images = CURRENCY_ERAS.flatMap((era) => (era.image ? [{ era: era.title, ...era.image }] : []));

  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <p className="text-xs font-bold text-accent">References</p>
        <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">
          Citations, sources and acknowledgements
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted sm:text-base">
          This page records where the platform&apos;s language, curriculum and
          historical content comes from. It is a guide for learners, teachers and
          researchers who need to cite a source properly or check a claim. The
          platform links to external material; it does not host or redistribute
          the source documents.
        </p>

        {/* How to cite -------------------------------------------------- */}
        <Card className="mt-8 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold text-fg">How to cite Kwēnɔ̄kĩ́</h2>
            <Badge>Living platform</Badge>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Cite the platform as a secondary source, and cite the original work
            whenever you use a specific translation, syllabus extract or
            historical claim. Replace the access date with the date you used the
            site.
          </p>
          <div className="mt-4 rounded-2xl border border-line bg-elevated/60 p-4">
            <p className="text-xs font-bold text-muted">APA (7th edition)</p>
            <p className="mt-1 text-sm leading-relaxed text-fg">
              Kwēnɔ̄kĩ́. (n.d.). <em>Dangme language and culture platform</em>{" "}
              [Web application]. Retrieved December 2, 2026, from {PLATFORM_URL}
            </p>
          </div>
          <div className="mt-3 rounded-2xl border border-line bg-elevated/60 p-4">
            <p className="text-xs font-bold text-muted">BibTeX</p>
            <pre className="mt-1 overflow-x-auto text-xs leading-relaxed text-fg">
{`@misc{kwenoki,
  title        = {Kwēnɔ̄kĩ́: Dangme Language and Culture Platform},
  author       = {{Kwēnɔ̄kĩ́}},
  year         = {2026},
  howpublished = {\\url{${PLATFORM_URL}}},
  note         = {Accessed 2 December 2026}
}`}
            </pre>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-subtle">
            Kwēnɔ̄kĩ́ is the system name. The platform is an integrated language
            and cultural preservation, learning, research, consultancy and
            community service; cite the part you actually used.
          </p>
        </Card>

        {/* Core bibliography ------------------------------------------- */}
        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold text-fg">Core Dangme bibliography</h2>
              <p className="mt-1 text-sm text-muted">
                Starting points for serious study. Each record opens in Glottolog,
                which lists the edition and related work.
              </p>
            </div>
            <Link href="/app/research" className="text-sm font-semibold text-accent hover:underline">
              Open the research library →
            </Link>
          </div>

          <ol className="mt-4 space-y-3">
            {CORE_BIBLIOGRAPHY.map((item) => (
              <li key={item.id} className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-sm font-bold text-fg">
                  {item.authors} ({item.year}). <em>{item.title}</em>.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{item.description}</p>
                <p className="mt-1 text-xs text-subtle">
                  {item.kind} ·{" "}
                  <ExternalLink href={item.href}>{item.source}</ExternalLink>
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Source groups ------------------------------------------------ */}
        {SOURCE_GROUPS.map((group) => (
          <section key={group.title} className="mt-10">
            <h2 className="text-2xl font-extrabold text-fg">{group.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{group.intro}</p>
            <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
              {group.links.map((link) => (
                <li key={link.href} className="px-4 py-3">
                  <ExternalLink href={link.href}>{link.label}</ExternalLink>
                  <p className="mt-0.5 text-xs leading-relaxed text-subtle">{link.note}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {/* Image credits ------------------------------------------------ */}
        <section className="mt-10">
          <h2 className="text-2xl font-extrabold text-fg">Image credits</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Historical currency and exchange images used in Study are public
            domain or openly licensed. The platform&apos;s picture library has a
            fuller credit list on the{" "}
            <Link href="/about#picture-credits" className="font-semibold text-accent hover:underline">
              About page
            </Link>
            . Images are resized for the web; no other changes are made.
          </p>
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
            {images.map((image) => (
              <li key={image.src} className="px-4 py-3">
                <p className="text-sm font-bold text-fg">{image.era}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{image.caption}</p>
                <p className="mt-1 text-xs text-subtle">
                  {image.credit} · {image.licence} ·{" "}
                  <ExternalLink href={image.sourceUrl}>source record</ExternalLink>
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Acknowledgements -------------------------------------------- */}
        <section className="mt-10">
          <h2 className="text-2xl font-extrabold text-fg">Acknowledgements</h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted">
            <p>
              Thank you to the Dangme speakers, teachers and reviewers who check
              words, phrases and translations, and to the storytellers whose
              orature gives the platform its voice. Native-speaker review remains
              the final authority on Dangme text.
            </p>
            <p>
              The translator was trained with several sources, including the
              English–Dangme sentence pairs from the MT560 collection (CC BY 4.0).
              The model and corpus are kept private; the corpus is not shipped in
              a public artifact. See the About page for the data notice.
            </p>
            <p>
              The platform is built with open-source software. Key projects are
              listed below with their licences; the full dependency list is in the
              repository.
            </p>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {SOFTWARE.map((item) => (
              <li key={item.href} className="rounded-2xl border border-line bg-surface p-3">
                <ExternalLink href={item.href}>{item.label}</ExternalLink>
                <p className="mt-0.5 text-xs text-subtle">{item.note}</p>
              </li>
            ))}
          </ul>
        </section>

        <Card className="mt-10 p-5">
          <h2 className="text-base font-extrabold text-fg">Corrections</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Found a wrong citation, a broken link or a credit that needs fixing?
            Send a correction from the translator feedback form or post it in{" "}
            <Link href="/ideas" className="font-semibold text-accent hover:underline">
              Ideas
            </Link>
            . Please include the source you checked.
          </p>
        </Card>

        <p className="mt-8 text-xs text-subtle">
          Last reviewed: 2 December 2026. This page is informational and is not a
          substitute for the licence or terms of an external source.
        </p>
      </main>
    </div>
  );
}
