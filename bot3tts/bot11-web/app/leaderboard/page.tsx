"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import SiteNav from "@/components/SiteNav";
import Avatar from "@/components/Avatar";
import { AuthError, currentUser, type Leaderboard, type LeaderRow, leaderboard } from "@/lib/api";
import { Reveal } from "@/components/motion";
import { Badge, Button, EmptyState, ErrorCard, IconTile, LinkButton, Loader, cn } from "@/components/ui";

type Phase = "loading" | "ready" | "signedout" | "error";

const GAME_LABELS: Record<string, string> = {
  overall: "Overall",
  vocab: "Vocabulary",
  number: "Numbers",
  math: "Math",
  currency: "Currency",
  picture: "Pictures",
  boggle: "Spelling bee",
  hangman: "Hangman",
  "memory-match": "Memory",
  "time-seasons": "Time & seasons",
};

const medal = (rank: number) =>
  rank;

export default function LeaderboardPage() {
  const [data, setData] = useState<Leaderboard | null>(null);
  const [tab, setTab] = useState("overall");
  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [canChat, setCanChat] = useState(false);

  useEffect(() => {
    currentUser()
      .then((user) => setCanChat((user.user_type ?? "general") === "student"))
      .catch(() => setCanChat(false));
  }, []);

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const res = await leaderboard("overall", 50);
      setData(res);
      setPhase("ready");
    } catch (e) {
      if (e instanceof AuthError) {
        setPhase("signedout");
      } else {
        setLoadError(e);
        setPhase("error");
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const tabs = useMemo(() => {
    if (!data) return ["overall"];
    const withRows = Object.entries(data.per_game)
      .filter(([, rows]) => rows.length > 0)
      .map(([key]) => key);
    return ["overall", ...withRows];
  }, [data]);

  const rows: LeaderRow[] = useMemo(() => {
    if (!data) return [];
    if (tab === "overall") return data.overall ?? [];
    return data.per_game[tab] ?? [];
  }, [data, tab]);

  return (
    <div className="min-h-dvh">
      <SiteNav active="leaderboard" />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-3xl font-extrabold text-fg sm:text-4xl">Leaderboard</h1>
                <p className="mt-1 text-muted">Scores from every game, updated as you play.</p>
              </div>
            </div>
            <LinkButton href="/app" variant="secondary" size="md">
              Back to games
            </LinkButton>
          </div>
        </Reveal>

        {phase === "loading" && (
          <div className="flex justify-center py-24">
            <Loader label="Loading standings…" size="lg" inline={false} />
          </div>
        )}

        {phase === "signedout" && (
          <Reveal className="mt-8">
            <EmptyState
              icon="🔐"
              title="Sign in to see the leaderboard"
              body="Your ranking and every board appear once you're signed in."
              action={<LinkButton href="/login">Sign in</LinkButton>}
            />
          </Reveal>
        )}

        {phase === "error" && (
          <Reveal className="mt-8">
            <ErrorCard error={loadError} onRetry={load} title="Could not load the leaderboard" />
          </Reveal>
        )}

        {phase === "ready" && (
          <>
            <div className="mt-7 flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-sm font-semibold transition-all duration-300",
                    tab === t
                      ? "bg-accent text-on-accent"
                      : "border border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
                  )}
                >
                  {GAME_LABELS[t] ?? t}
                </button>
              ))}
            </div>

            <div className="mt-6 overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-card)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-elevated/60 text-xs font-bold text-subtle">
                    <tr>
                      <th className="px-5 py-3.5">#</th>
                      <th className="px-5 py-3.5">Player</th>
                      <th className="px-5 py-3.5 text-right">Score</th>
                      <th className="hidden px-5 py-3.5 text-right sm:table-cell">Rounds</th>
                      <th className="hidden px-5 py-3.5 text-right sm:table-cell">Best</th>
                      <th className="hidden px-5 py-3.5 text-right sm:table-cell">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const me = data?.current_user === r.username;
                      return (
                        <tr
                          key={`${r.rank}-${r.username}`}
                          className={cn(
                            "border-b border-line/70 transition-colors last:border-0",
                            me ? "bg-accent-soft/70" : "hover:bg-elevated/50",
                          )}
                        >
                          <td className="px-5 py-3.5 font-bold text-subtle">{medal(r.rank)}</td>
                          <td className="px-5 py-3.5">
                            <span className="flex items-center gap-2.5">
                              {r.avatar_url ? (
                                <Avatar src={r.avatar_url} name={r.username} size="sm" />
                              ) : (
                                <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-xs font-bold uppercase text-on-accent">
                                  {r.username.slice(0, 1)}
                                </span>
                              )}
                              <span className="font-semibold text-fg">{r.username}</span>
                              {me && <Badge tone="accent">You</Badge>}
                              {canChat && !me && r.is_student ? (
                                <a
                                  href={`/app/messages?with=${encodeURIComponent(r.username)}`}
                                  aria-label={`Chat with ${r.username}`}
                                  title={`Chat with ${r.username}`}
                                  className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-accent hover:text-accent"
                                >
                                  <svg
                                    aria-hidden
                                    viewBox="0 0 24 24"
                                    className="h-4 w-4"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                                  </svg>
                                </a>
                              ) : null}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold text-accent">
                            {r.total_score.toLocaleString()}
                          </td>
                          <td className="hidden px-5 py-3.5 text-right text-muted sm:table-cell">{r.plays}</td>
                          <td className="hidden px-5 py-3.5 text-right text-muted sm:table-cell">
                            {r.best_score.toLocaleString()}
                          </td>
                          <td className="hidden px-5 py-3.5 text-right text-muted sm:table-cell">{r.avg_accuracy}%</td>
                        </tr>
                      );
                    })}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-14 text-center text-muted">
                          No scores yet for {GAME_LABELS[tab] ?? tab}. Play a round to appear here.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-2">
              <div className="rounded-3xl border border-line bg-surface p-5">
                <h2 className="text-lg font-bold text-fg">Game averages</h2>
                <p className="mt-1 text-sm text-muted">Average score and accuracy across players for each game.</p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs font-bold text-subtle"><tr><th className="py-2 pr-3">Game</th><th className="py-2 pr-3 text-right">Players</th><th className="py-2 pr-3 text-right">Avg score</th><th className="py-2 text-right">Avg accuracy</th></tr></thead>
                    <tbody>
                      {Object.entries(data?.per_game ?? {}).filter(([, rows]) => rows.length > 0).map(([key, rows]) => {
                        const avgScore = Math.round(rows.reduce((s, r) => s + r.total_score, 0) / rows.length);
                        const avgAcc = (rows.reduce((s, r) => s + r.avg_accuracy, 0) / rows.length).toFixed(1);
                        return (
                          <tr key={key} className="border-t border-line/70">
                            <td className="py-2 pr-3 font-semibold text-fg">{GAME_LABELS[key] ?? key}</td>
                            <td className="py-2 pr-3 text-right text-muted">{rows.length}</td>
                            <td className="py-2 pr-3 text-right text-muted">{avgScore.toLocaleString()}</td>
                            <td className="py-2 text-right text-muted">{avgAcc}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-3xl border border-line bg-surface p-5">
                <h2 className="text-lg font-bold text-fg">Your summary</h2>
                <p className="mt-1 text-sm text-muted">How you compare in each game.</p>
                <div className="mt-4 space-y-2">
                  {Object.entries(data?.per_game ?? {}).map(([key, rows]) => {
                    const me = rows.find((r) => r.username === data?.current_user);
                    if (!me) return null;
                    return (
                      <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-elevated/40 px-3 py-2 text-sm">
                        <span className="font-semibold text-fg">{GAME_LABELS[key] ?? key}</span>
                        <span className="text-muted">#{me.rank} · {me.total_score.toLocaleString()} pts · {me.avg_accuracy}% · {me.plays} rounds</span>
                      </div>
                    );
                  })}
                  {!Object.entries(data?.per_game ?? {}).some(([, rows]) => rows.some((r) => r.username === data?.current_user)) && (
                    <p className="text-sm text-muted">Play a game to see your personal summary here.</p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
