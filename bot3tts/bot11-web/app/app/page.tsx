"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { AuthError, getJson } from "@/lib/api";
import { SUBJECTS, GAME_COUNT } from "@/lib/games";
import { EmptyState, LinkButton } from "@/components/ui";
import SubjectArt from "@/components/SubjectArt";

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
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {SUBJECTS.map((subject) => (
              <li key={subject.key}>
                <Link
                  href={`/app/subjects/${subject.key}`}
                  className="group block h-full overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-accent"
                >
                  <div className="aspect-[16/9] overflow-hidden border-b border-line">
                    <SubjectArt subject={subject.key} />
                  </div>
                  <div className="p-3 sm:p-4">
                    <h2 className="font-bold leading-tight text-fg group-hover:text-accent sm:text-lg">
                      {subject.title}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted">
                      {subject.games.length} {subject.games.length === 1 ? "game" : "games"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
