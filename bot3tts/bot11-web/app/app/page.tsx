"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { AuthError, getJson } from "@/lib/api";
import { SUBJECTS, GAME_COUNT } from "@/lib/games";
import { EmptyState, LinkButton } from "@/components/ui";

export default function HubPage() {
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    getJson("/api/user").catch((e) => {
      if (e instanceof AuthError) setSignedOut(true);
    });
  }, []);

  return (
    <div className="min-h-dvh">
      <SiteNav active="games" />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-fg">Games</h1>
            <p className="mt-1 text-muted">Short rounds, five levels each. Your level moves up as you get answers right.</p>
          </div>
          <LinkButton href="/leaderboard" variant="secondary">
            Leaderboard
          </LinkButton>
        </div>

        {signedOut && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
            <p className="text-fg">Sign in to save your levels and score.</p>
            <LinkButton href="/login" size="sm">
              Sign in
            </LinkButton>
          </div>
        )}

        {GAME_COUNT === 0 ? (
          <EmptyState className="mt-10" title="No games are available right now" body="Try again later." />
        ) : (
          <div className="mt-8 grid gap-x-10 gap-y-10 md:grid-cols-2">
            {SUBJECTS.map((subject) => (
              <section key={subject.key} aria-labelledby={`subject-${subject.key}`}>
                <div className="flex items-baseline justify-between gap-3 border-b-2 border-fg pb-2">
                  <h2 id={`subject-${subject.key}`} className="text-xl font-bold text-fg">
                    {subject.title}
                  </h2>
                  <Link
                    href={`/app/subjects/${subject.key}`}
                    className="text-sm font-bold text-accent hover:underline"
                  >
                    Levels
                  </Link>
                </div>
                <p className="mt-2 text-sm text-muted">{subject.description}</p>
                <ul className="mt-2">
                  {subject.games.map((game) => (
                    <li key={game.key} className="border-b border-line">
                      <Link href={game.href} className="group flex items-baseline justify-between gap-3 py-3">
                        <span className="min-w-0">
                          <span className="block font-bold text-fg group-hover:text-accent">{game.title}</span>
                          <span className="block text-sm text-muted">{game.desc}</span>
                        </span>
                        <span className="shrink-0 text-sm font-bold text-accent">Play</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
