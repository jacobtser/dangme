"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { AuthError, communityPeople, errorMessage, getJson, postJson, type CommunityPerson } from "@/lib/api";
import { SUBJECTS } from "@/lib/games";
import { Button, Card, EmptyState, Loader } from "@/components/ui";

type Challenge = { id: number; challenger: string; opponent: string; game_type: string; status: string; challenger_score: number|null; challenger_accuracy: number|null; opponent_score: number|null; opponent_accuracy: number|null; winner_id: number|null; is_mine: boolean; challenger_id: number; opponent_id: number };

const GAME_OPTIONS = SUBJECTS.flatMap((s) => s.games.map((g) => ({ key: g.key, label: g.title, href: g.href })));

export default function ChallengesPage() {
  const [items, setItems] = useState<Challenge[]>([]);
  const [people, setPeople] = useState<CommunityPerson[]>([]);
  const [opponent, setOpponent] = useState("");
  const [gameType, setGameType] = useState(GAME_OPTIONS[0]?.key ?? "vocab");
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | "create" | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await getJson<{ success: boolean; challenges: Challenge[] }>("/api/challenges");
      setItems(r.challenges ?? []);
      setMsg(null);
    } catch (e) { if (e instanceof AuthError) setSignedOut(true); else setMsg(errorMessage(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 8000); return () => window.clearInterval(t); }, [load]);
  useEffect(() => { communityPeople().then((r) => setPeople(r.people ?? [])).catch(() => {}); }, []);

  async function create() {
    if (!opponent) return;
    setBusy("create"); setMsg(null);
    try { await postJson("/api/challenges", { opponent_username: opponent, game_type: gameType }); await load(); setMsg("Challenge sent."); }
    catch (e) { setMsg(errorMessage(e, "Could not create challenge.")); }
    finally { setBusy(null); }
  }

  async function act(id: number, action: "accept"|"decline"|"submit-latest") {
    setBusy(id); setMsg(null);
    try { await postJson(`/api/challenges/${id}/${action}`, {}); await load(); }
    catch (e) { setMsg(errorMessage(e, "Action failed.")); }
    finally { setBusy(null); }
  }

  return (
    <div className="min-h-dvh">
      <SiteNav active="challenges" />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-fg">Live challenges</h1>
        <p className="mt-1 text-muted">Challenge another learner to the same game. Play your round, then submit your latest result to compare scores.</p>

        {signedOut && <EmptyState className="mt-8" title="Sign in to play challenges" body="Challenges are saved to your account." action={<Link href="/login" className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">Sign in</Link>} />}

        {!signedOut && (
          <>
            <Card className="mt-8 p-5">
              <h2 className="text-lg font-bold text-fg">Create a challenge</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="text-sm">
                  <span className="mb-1 block font-semibold text-muted">Opponent</span>
                  <select value={opponent} onChange={(e) => setOpponent(e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-fg">
                    <option value="">Select a learner</option>
                    {people.map((p) => <option key={p.id} value={p.username}>{p.name} (@{p.username})</option>)}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-semibold text-muted">Game</span>
                  <select value={gameType} onChange={(e) => setGameType(e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-fg">
                    {GAME_OPTIONS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
                  </select>
                </label>
                <div className="flex items-end">
                  <Button onClick={() => void create()} disabled={!opponent || busy === "create"}>{busy === "create" ? "Sending..." : "Send challenge"}</Button>
                </div>
              </div>
              {msg && <p className="mt-3 text-sm text-muted">{msg}</p>}
            </Card>

            <section className="mt-8">
              <h2 className="text-xl font-bold text-fg">Your challenges</h2>
              {loading ? <div className="flex justify-center py-10"><Loader label="Loading challenges…" /></div> : (
                <div className="mt-4 space-y-3">
                  {items.map((c) => {
                    const game = GAME_OPTIONS.find((g) => g.key === c.game_type);
                    const mine = c.is_mine;
                    const other = mine ? c.opponent : c.challenger;
                    const myScore = mine ? c.challenger_score : c.opponent_score;
                    const theirScore = mine ? c.opponent_score : c.challenger_score;
                    return (
                      <Card key={c.id} className="p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-fg">{game?.label ?? c.game_type} <span className="text-muted font-normal">vs {other}</span></p>
                            <p className="mt-1 text-sm text-muted">Status: {c.status}{c.status === "completed" ? (c.winner_id ? (c.winner_id === (mine ? c.challenger_id : c.opponent_id) ? " · You won" : " · You lost") : " · Tie") : ""}</p>
                            <p className="mt-1 text-sm text-muted">You: {myScore ?? "—"} {myScore !== null ? `(${(mine ? c.challenger_accuracy : c.opponent_accuracy) ?? 0}%)` : ""} · Them: {theirScore ?? "—"}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {game && <Link href={game.href} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-fg hover:border-accent hover:text-accent">Open game</Link>}
                            {!mine && c.status === "pending" && <Button size="sm" onClick={() => void act(c.id, "accept")} disabled={busy===c.id}>Accept</Button>}
                            {!mine && c.status === "pending" && <Button size="sm" variant="secondary" onClick={() => void act(c.id, "decline")} disabled={busy===c.id}>Decline</Button>}
                            {(c.status === "pending" || c.status === "accepted") && <Button size="sm" variant="secondary" onClick={() => void act(c.id, "submit-latest")} disabled={busy===c.id}>Submit my latest result</Button>}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                  {items.length === 0 && <p className="text-sm text-muted">No challenges yet. Create one above.</p>}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
