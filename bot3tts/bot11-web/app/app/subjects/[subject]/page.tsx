"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import SiteNav from "@/components/SiteNav";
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
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Reveal>
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-fg"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5m0 0 6-6m-6 6 6 6" />
            </svg>
            All subjects
          </Link>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 items-start gap-4">
              <IconTile size="lg">{subject.emoji}</IconTile>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
                  Subject
                </p>
                <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">{subject.title}</h1>
                <p className="mt-2 max-w-2xl text-muted">{subject.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge tone="accent">
                    {subject.games.length} {subject.games.length === 1 ? "activity" : "activities"}
                  </Badge>
                  <Badge>
                    Levels 1–{MAX_LEVEL}
                  </Badge>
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

            {user && (
              <Link
                href="/app/profile"
                className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2 shadow-[var(--shadow-soft)] transition-colors hover:border-line-strong"
              >
                <Avatar src={user.avatar_url} name={fullName || user.username} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-fg">{fullName || user.username}</span>
                  <span className="block text-[11px] text-subtle">Your progress</span>
                </span>
              </Link>
            )}
          </div>
        </Reveal>

        <Reveal className="mt-6">
          <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
            <p className="text-sm font-bold text-fg">How levels work</p>
            <p className="min-w-0 flex-1 text-sm text-muted">
              Leave <span className="font-semibold text-accent">Auto</span> on and a round of 3+
              questions at 80% accuracy moves you up. Tap a number to stay at that level.
            </p>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: MAX_LEVEL }, (_, index) => index + 1).map((value) => (
                <span
                  key={value}
                  className="grid h-7 w-7 place-items-center rounded-full border border-line bg-elevated text-[11px] font-bold text-muted"
                  title={LEVEL_LABELS[value - 1]}
                >
                  {value}
                </span>
              ))}
            </div>
          </Card>
        </Reveal>

        <Stagger className="mt-7 grid gap-4 sm:grid-cols-2">
          {subject.games.map((game) => {
            const saved = levels[game.key];
            return (
              <StaggerItem key={game.key} className="h-full">
                <Link href={game.href} className="group block h-full">
                  <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-card)] sm:p-6">
                    <div className={cn("pointer-events-none absolute inset-x-0 -top-20 h-36 bg-gradient-to-br opacity-70 blur-2xl transition-opacity group-hover:opacity-100", game.tone)} />
                    <div className="relative flex items-start justify-between gap-3">
                      <IconTile>{game.emoji}</IconTile>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {saved ? (
                          <>
                            <Badge tone="accent">Level {saved.level}</Badge>
                            {saved.auto && <Badge tone="success">Auto</Badge>}
                          </>
                        ) : (
                          <Badge>Levels 1–{MAX_LEVEL}</Badge>
                        )}
                      </div>
                    </div>
                    <h2 className="relative mt-4 text-lg font-extrabold text-fg">{game.title}</h2>
                    <p className="relative mt-1 flex-1 text-sm leading-relaxed text-muted">{game.desc}</p>
                    <span className="relative mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-accent">
                      Play
                      <svg className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14m0 0-6-6m6 6-6 6" />
                      </svg>
                    </span>
                  </div>
                </Link>
              </StaggerItem>
            );
          })}
        </Stagger>

        <Reveal className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-elevated/50 px-5 py-4">
            <p className="text-sm text-muted">
              Browse another subject:
            </p>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.filter((item) => item.key !== subject.key).map((item) => (
                <Link
                  key={item.key}
                  href={`/app/subjects/${item.key}`}
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
                >
                  {item.emoji} {item.title}
                </Link>
              ))}
            </div>
          </div>
        </Reveal>
      </main>
    </div>
  );
}
