"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { AuthError, getJson } from "@/lib/api";
import { SUBJECTS } from "@/lib/games";
import { Card, EmptyState, Loader } from "@/components/ui";

type UserStats = {
  success: boolean;
  username?: string;
  overall?: { total_plays: number; total_score: number; avg_accuracy: number; games_unlocked: number };
};

type Levels = { success: boolean; levels?: Record<string, { level: number; auto: boolean }> };

export default function ProgressPage() {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [levels, setLevels] = useState<Levels | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    Promise.all([getJson<UserStats>("/api/leaderboard/user"), getJson<Levels>("/api/game-levels")])
      .then(([s, l]) => { setStats(s); setLevels(l); })
      .catch((e) => { if (e instanceof AuthError) setSignedOut(true); else setError("Could not load your progress."); });
  }, []);

  const levelMap = levels?.levels ?? {};
  const played = Object.keys(levelMap).length;

  return (
    <div className="min-h-dvh">
      <SiteNav active="progress" />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-fg">My progress</h1>
        <p className="mt-1 text-muted">Your levels, scores, and where to practice next.</p>

        {signedOut && <EmptyState className="mt-8" title="Sign in to see your progress" body="Your game levels and scores are saved to your account." action={<Link href="/login" className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">Sign in</Link>} />}
        {!signedOut && !stats && !error && <div className="flex justify-center py-16"><Loader label="Loading progress…" size="lg" inline={false} /></div>}
        {error && <Card className="mt-8 p-6 text-center text-muted">{error}</Card>}

        {stats?.overall && (
          <>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Games played", value: stats.overall.total_plays },
                { label: "Total score", value: stats.overall.total_score },
                { label: "Average accuracy", value: `${stats.overall.avg_accuracy}%` },
                { label: "Games tried", value: stats.overall.games_unlocked },
              ].map((item) => (
                <Card key={item.label} className="p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-subtle">{item.label}</p>
                  <p className="mt-2 text-2xl font-bold text-fg">{item.value}</p>
                </Card>
              ))}
            </div>

            <section className="mt-10">
              <h2 className="text-xl font-bold text-fg">Levels by game</h2>
              <p className="mt-1 text-sm text-muted">Level moves up when you score 80% or more on Auto (max 5).</p>
              <div className="mt-4 space-y-4">
                {SUBJECTS.map((subject) => (
                  <Card key={subject.key} className="p-4">
                    <p className="font-bold text-fg">{subject.title}</p>
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {subject.games.map((game) => {
                        const row = levelMap[game.key];
                        return (
                          <li key={game.key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-elevated/40 px-3 py-2">
                            <Link href={game.href} className="min-w-0 text-sm font-semibold text-fg hover:text-accent truncate">{game.title}</Link>
                            <span className="shrink-0 text-xs font-bold text-muted">Level {row?.level ?? 1}{row?.auto === false ? " (manual)" : ""}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </Card>
                ))}
              </div>
            </section>

            <p className="mt-8 text-sm text-muted">
              {played === 0 ? "Play a game to start tracking progress." : `You have played ${played} game${played === 1 ? "" : "s"} so far.`}{" "}
              <Link href="/leaderboard" className="font-semibold text-accent hover:underline">See the leaderboard</Link>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
