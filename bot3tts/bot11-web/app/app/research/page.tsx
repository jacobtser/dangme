"use client";

/**
 * Research library.
 *
 * General and Professional accounts get the full shelves; Student accounts keep
 * the syllabus and learning modules. Every entry is a link to the catalogue,
 * journal or archive that holds the work, never a copied PDF.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Badge, Card, EmptyState, LinkButton, Loader, cn } from "@/components/ui";
import { AuthError, currentUser, errorMessage, type CurrentUser } from "@/lib/api";
import { canAccess, roleInfo } from "@/lib/roles";
import {
  ARCHIVES,
  RESEARCH_INTRO,
  RESEARCH_LEVELS,
  RESEARCH_NOTES,
  type ResearchAccess,
  type ResearchItem,
} from "@/lib/researchData";

type Phase = "loading" | "signedout" | "restricted" | "ready" | "error";

const ACCESS_TONE: Record<ResearchAccess, "neutral" | "accent" | "gold"> = {
  "Open access": "accent",
  "Subscription or library": "gold",
  "Archive or in person": "neutral",
};

function matches(item: ResearchItem, query: string): boolean {
  if (!query) return true;
  const hay = [item.title, item.authors, item.year, item.description, item.kind, item.source]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(query);
}

function ResourceCard({ item }: { item: ResearchItem }) {
  return (
    <a
      href={item.href}
      target="_blank"
      rel="noreferrer noopener"
      className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-accent"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={ACCESS_TONE[item.access]}>{item.access}</Badge>
        <span className="text-xs font-semibold text-subtle">{item.kind}</span>
      </div>
      <h3 className="mt-3 text-base font-extrabold leading-snug text-fg group-hover:text-accent">
        {item.title}
      </h3>
      {item.authors ? (
        <p className="mt-1 text-sm font-semibold text-muted">
          {item.authors}
          {item.year ? ` · ${item.year}` : ""}
        </p>
      ) : null}
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{item.description}</p>
      <p className="mt-3 text-xs font-semibold text-subtle">
        {item.source} <span aria-hidden>↗</span>
      </p>
    </a>
  );
}

export default function ResearchPage() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [message, setMessage] = useState("");
  const [levelId, setLevelId] = useState(RESEARCH_LEVELS[0]?.id ?? "undergraduate");
  const [query, setQuery] = useState("");

  useEffect(() => {
    currentUser()
      .then((me) => {
        setUser(me);
        setPhase(canAccess(me.user_type, "research") ? "ready" : "restricted");
      })
      .catch((err) => {
        if (err instanceof AuthError) setPhase("signedout");
        else {
          setMessage(errorMessage(err));
          setPhase("error");
        }
      });
  }, []);

  const term = query.trim().toLowerCase();
  const level = RESEARCH_LEVELS.find((entry) => entry.id === levelId) ?? RESEARCH_LEVELS[0];
  const items = useMemo(
    () => (level ? level.items.filter((item) => matches(item, term)) : []),
    [level, term],
  );
  const archiveItems = useMemo(() => ARCHIVES.filter((item) => matches(item, term)), [term]);
  const role = roleInfo(user?.user_type);

  return (
    <div className="min-h-dvh">
      <SiteNav active="research" />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-bold text-accent">Research library</p>
            <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">
              Dangme language, culture and education
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">{RESEARCH_INTRO}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface px-4 py-3">
            <p className="text-xs font-semibold text-subtle">Your account</p>
            <p className="mt-0.5 text-sm font-bold text-fg">{role.label}</p>
            <Link
              href="/app/settings"
              className="mt-1 inline-block text-xs font-semibold text-accent hover:underline"
            >
              Change role or settings
            </Link>
          </div>
        </div>

        {phase === "loading" ? (
          <div className="flex justify-center py-24">
            <Loader label="Opening the research library…" size="lg" />
          </div>
        ) : phase === "signedout" ? (
          <EmptyState
            className="mt-10"
            icon="🔐"
            title="Sign in to open the research library"
            body="The library is available to General and Professional accounts. Student accounts keep the syllabus, study modules and games."
            action={
              <Link
                href="/login"
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
              >
                Sign in
              </Link>
            }
          />
        ) : phase === "restricted" ? (
          <EmptyState
            className="mt-10"
            icon="🎓"
            title="The research library is for General and Professional accounts"
            body="Student accounts get the class-by-class syllabus, study modules, games and the student community. A teacher, researcher or consultant can switch to General or Professional in Settings."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link
                  href="/app/settings"
                  className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
                >
                  Open settings
                </Link>
                <Link
                  href="/app/study"
                  className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-fg"
                >
                  Go to Study
                </Link>
              </div>
            }
          />
        ) : phase === "error" ? (
          <Card className="mt-10 p-6">
            <h2 className="text-lg font-bold text-fg">The library could not open</h2>
            <p className="mt-1 text-sm text-muted">{message || "Please try again."}</p>
          </Card>
        ) : (
          <>
            <div className="mt-8 flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search the library — Dangme, grammar, curriculum, archive…"
                className="w-full rounded-full border border-line bg-canvas px-4 py-2.5 text-sm text-fg outline-none focus:border-accent"
                aria-label="Search the research library"
              />
              <span className="shrink-0 text-xs text-subtle">
                {level?.items.length ?? 0} core items · {ARCHIVES.length} archives
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {RESEARCH_LEVELS.map((entry) => {
                const active = entry.id === level?.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setLevelId(entry.id)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-full border px-4 py-2 text-sm font-bold transition-colors",
                      active
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
                    )}
                  >
                    {entry.short}
                  </button>
                );
              })}
            </div>

            {level ? (
              <section className="mt-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold text-fg">{level.label}</h2>
                    <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
                      {level.description}
                    </p>
                  </div>
                  <LinkButton href="/citations" variant="secondary" size="sm">
                    Citations &amp; references
                  </LinkButton>
                </div>
                {items.length === 0 ? (
                  <EmptyState
                    className="mt-5"
                    icon="🔍"
                    title="No item matches that search"
                    body="Try a shorter term, or clear the search to see the whole shelf."
                  />
                ) : (
                  <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((item) => (
                      <ResourceCard key={item.id} item={item} />
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            <section className="mt-10">
              <h2 className="text-xl font-extrabold text-fg">Archives and primary sources</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
                For fieldwork notes, historical records, objects and unpublished
                material. Always ask the archive about access before travelling.
              </p>
              {archiveItems.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
                  No archive matches that search.
                </p>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {archiveItems.map((item) => (
                    <ResourceCard key={item.id} item={item} />
                  ))}
                </div>
              )}
            </section>

            <section className="mt-10 grid gap-4 md:grid-cols-3">
              {RESEARCH_NOTES.map((note) => (
                <Card key={note.title} className="p-5">
                  <h3 className="text-sm font-extrabold text-fg">{note.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{note.body}</p>
                </Card>
              ))}
            </section>

            <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <h2 className="text-base font-extrabold text-fg">Need the full source list?</h2>
                <p className="mt-1 text-sm text-muted">
                  The citations page collects the platform citation, bibliography,
                  image credits and acknowledgements in one place.
                </p>
              </div>
              <Link
                href="/citations"
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
              >
                Open citations
              </Link>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
