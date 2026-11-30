"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import SubjectArt from "@/components/SubjectArt";
import Avatar from "@/components/Avatar";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Badge, Card, EmptyState, IconTile, LinkButton, cn } from "@/components/ui";
import { AuthError, currentUser, gameLevels, type CurrentUser } from "@/lib/api";
import { getSubject, SUBJECTS } from "@/lib/games";
import { LEVEL_LABELS, MAX_LEVEL } from "@/lib/levels";
import { displayName } from "@/lib/user";

type Levels = Record<string, { level: number; auto: boolean }>;

/**
 * A subject's full game-holder page. The hub links here instead of opening a
 * dropdown, so every activity gets room for its description, level and status.
 */
export default function SubjectPage() {
  const params = useParams<{ subject: string }>();
  const key = typeof params?.subject === "string" ? params.subject : "";
  const subject = getSubject(key);

  const [user, setUser] = useState<CurrentUser | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [levels, setLevels] = useState<Levels>({});

  useEffect(() => {
    currentUser()
      .then(setUser)
      .catch((error) => {
        if (error instanceof AuthError) setSignedOut(true);
      });
    gameLevels()
      .then((data) => {
        if (data.success) setLevels(data.levels ?? {});
      })
      .catch(() => {
        /* levels are a progressive enhancement */
      });
  }, []);

  if (!subject) {
    return (
      <div className="min-h-dvh">
        <SiteNav active="games" />
        <main className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <EmptyState
            icon="🧭"
            title="Subject not found"
            body="That collection does not exist. Pick a subject from the games hub."
            action={<LinkButton href="/app">All subjects</LinkButton>}
          />
        </main>
      </div>
    );
  }

  const savedCount = subject.games.filter((game) => levels[game.key]).length;
  const fullName = user ? displayName(user) : "";

  return (
    <div className="min-h-dvh">
      <SiteNav active="games" />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <Reveal>
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-fg"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5m0 0 6-6m-6 6 6 6" />
            </svg>
            Games
          </Link>

          <div className="mt-4 aspect-[16/6] overflow-hidden rounded-2xl border border-line sm:aspect-[16/5]">
            <SubjectArt subject={subject.key} />
          </div>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 items-start gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl font-bold text-fg">{subject.title}</h1>
                <p className="mt-2 max-w-2xl text-muted">{subject.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {user ? (
                    <Badge tone={savedCount ? "success" : "neutral"}>
                      {savedCount}/{subject.games.length} levels saved
                    </Badge>
                  ) : (
                    <Badge>{signedOut ? "Sign in to save levels" : "Guest levels"}</Badge>
                  )}
                </div>
              </div>
            </div>

          </div>
        </Reveal>

        <p className="mt-4 text-sm text-muted">
          Every game has levels 1 to 5. Leave the level on Auto and it moves up when you get at least
          80% of a round right.
        </p>

        <ul className="mt-6 border-t border-line">
          {subject.games.map((game) => {
            const saved = levels[game.key];
            return (
              <li key={game.key} className="border-b border-line">
                <Link href={game.href} className="group flex items-center justify-between gap-3 py-4">
                  <span className="min-w-0">
                    <span className="block text-lg font-bold text-fg group-hover:text-accent">{game.title}</span>
                    <span className="block text-sm text-muted">{game.desc}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    {saved ? (
                      <span className="block text-xs text-muted">
                        Level {saved.level}
                        {saved.auto ? ", auto" : ""}
                      </span>
                    ) : null}
                    <span className="mt-0.5 inline-block rounded-xl bg-accent px-4 py-2 text-sm font-bold text-on-accent">
                      Play
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <nav aria-label="Other game groups" className="mt-8">
          <p className="text-sm font-bold text-fg">More games</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUBJECTS.filter((item) => item.key !== subject.key).map((item) => (
              <Link
                key={item.key}
                href={`/app/subjects/${item.key}`}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-fg transition-colors hover:border-accent hover:text-accent"
              >
                {item.title}
              </Link>
            ))}
          </div>
        </nav>
      </main>
    </div>
  );
}
