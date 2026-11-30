"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import TodayBanner from "@/components/TodayBanner";
import Avatar from "@/components/Avatar";
import { AuthError, getJson } from "@/lib/api";
import { displayName } from "@/lib/user";
import { SUBJECTS, GAME_COUNT } from "@/lib/games";
import { MotionCard, Stagger, StaggerItem, Reveal } from "@/components/motion";
import { EmptyState, IconTile, LinkButton } from "@/components/ui";

type User = {
  id: number;
  username: string;
  full_names?: string[];
  is_admin?: boolean;
  avatar_url?: string | null;
};

export default function HubPage() {
  const [user, setUser] = useState<User | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    getJson<User>("/api/user")
      .then(setUser)
      .catch((e) => {
        if (e instanceof AuthError) setSignedOut(true);
      });
  }, []);

  const fullName = user ? displayName(user) : "";

  return (
    <div className="min-h-dvh">
      <SiteNav active="games" />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              {user && (
                <Avatar
                  src={user.avatar_url}
                  name={fullName || user.username}
                  size="lg"
                  alt={`${fullName || user.username}'s profile picture`}
                  className="hidden shadow-[var(--shadow-card)] sm:grid"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
                  Games &amp; learning
                </p>
                <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">
                  {user ? (
                    <>
                      <span className="dialect text-accent">Mo hēe Anyɛmĩ́</span>, {fullName}!
                    </>
                  ) : (
                    "Choose a subject to begin"
                  )}
                </h1>
                {user && fullName !== user.username && (
                  <p className="mt-1 text-sm font-semibold text-subtle">@{user.username}</p>
                )}
                <p className="mt-2 text-muted">
                  {GAME_COUNT} activities across {SUBJECTS.length} subjects. Every game has five
                  levels that follow your progress.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <LinkButton href="/leaderboard" variant="secondary" size="md">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 21h8m-4-4v4M6 4h12v5a6 6 0 0 1-12 0V4zm12 1h2a2 2 0 0 1 0 4h-2M6 5H4a2 2 0 0 0 0 4h2" /></svg>
                Leaderboard
              </LinkButton>
              <LinkButton href="/translate" variant="secondary" size="md">
                Open translator
              </LinkButton>
              <LinkButton href="/connect" variant="secondary" size="md">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>
                Open on phone
              </LinkButton>
            </div>
          </div>
        </Reveal>

        <Reveal className="mt-6">
          <TodayBanner name={fullName} />
        </Reveal>

        {process.env.NODE_ENV !== "production" && (
          <Reveal className="mt-3">
            <Link
              href="/connect"
              className="group flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 shadow-[var(--shadow-soft)] transition-colors hover:border-line-strong"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-xl">
                📱
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-fg">Test on your phone</span>
                <span className="block text-xs text-muted sm:text-sm">
                  Same Wi-Fi, laptop hotspot, or mobile data — open the connection guide with QR codes.
                </span>
              </span>
              <svg
                className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-1"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14m0 0-6-6m6 6-6 6" />
              </svg>
            </Link>
          </Reveal>
        )}

        {signedOut && (
          <Reveal className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-gold-400/40 bg-gold-100/70 px-5 py-4 dark:bg-gold-500/10">
              <p className="text-sm text-fg">Sign in to load your levels and save your score.</p>
              <LinkButton href="/login" size="sm">Sign in</LinkButton>
            </div>
          </Reveal>
        )}

        {GAME_COUNT === 0 ? (
          <EmptyState className="mt-10" icon="🎮" title="No games available" body="Try another activity." />
        ) : (
          <Stagger className="mt-8 grid gap-5 sm:grid-cols-2">
            {SUBJECTS.map((subject) => (
              <StaggerItem key={subject.key} className="h-full">
                <Link href={`/app/subjects/${subject.key}`} className="block h-full">
                  <MotionCard className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)] transition-colors duration-300 hover:border-line-strong sm:p-7">
                    <div className={`pointer-events-none absolute inset-x-0 -top-24 h-44 bg-gradient-to-br ${subject.tone} opacity-80 blur-2xl transition-opacity duration-300 group-hover:opacity-100`} />
                    <div className="relative flex items-start justify-between gap-4">
                      <IconTile size="lg">{subject.emoji}</IconTile>
                      <span className="rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-bold text-subtle backdrop-blur">
                        {subject.games.length} {subject.games.length === 1 ? "activity" : "activities"}
                      </span>
                    </div>
                    <h2 className="relative mt-5 text-xl font-extrabold text-fg">{subject.title}</h2>
                    <p className="relative mt-1 flex-1 text-sm leading-relaxed text-muted">
                      {subject.description}
                    </p>
                    <div className="relative mt-4 flex flex-wrap gap-1.5">
                      {subject.games.slice(0, 4).map((game) => (
                        <span
                          key={game.key}
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated/70 px-2.5 py-1 text-[11px] font-semibold text-muted"
                        >
                          <span aria-hidden>{game.emoji}</span>
                          {game.title}
                        </span>
                      ))}
                      {subject.games.length > 4 && (
                        <span className="inline-flex items-center rounded-full border border-line bg-elevated/70 px-2.5 py-1 text-[11px] font-semibold text-subtle">
                          +{subject.games.length - 4} more
                        </span>
                      )}
                    </div>
                    <span className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-accent">
                      Open subject
                      <svg className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m0 0-6-6m6 6-6 6" /></svg>
                    </span>
                  </MotionCard>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </main>
    </div>
  );
}
