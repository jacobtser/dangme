"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { AuthError, getJson } from "@/lib/api";
import { Card, EmptyState, Loader } from "@/components/ui";

type GameRow = { game_type: string; plays: number; total_score: number; avg_score: number; avg_accuracy: number; best_score: number; correct_answers: number; total_questions: number; wrong_answers: number; global_avg_score: number; global_avg_accuracy: number; level: number };
type ModuleRow = { module: string; actions: number; last: string | null };
type PhoneticRow = { area: string; avg_accuracy: number; wrong_answers: number; plays: number; advice: string };
type EvalData = { success: boolean; overall?: { plays: number; total_score: number; avg_accuracy: number; games_played: number }; games?: GameRow[]; modules?: ModuleRow[]; phonetics?: PhoneticRow[]; weak_games?: GameRow[] };

const LABELS: Record<string, string> = { vocab:"Vocabulary", number:"Numbers", math:"Math", currency:"Currency", picture:"Pictures", boggle:"Boggle", hangman:"Spelling Bee / Hangman", "memory-match":"Memory match", "word-match":"Word match", "time-seasons":"Time & seasons", "sentence-builder":"Sentence builder", "fill-blank":"Fill in the blank", "word-scramble":"Word scramble", typing:"Typing", flashcard:"Flashcards", "word-ladder":"Word ladder", crossword:"Crossword", "minimal-pairs":"Minimal pairs", synonyms:"Synonyms", antonym:"Opposites", marketplace:"Survival Mode", "daily-challenge":"Daily challenge", preposition:"Prepositions", "verb-conjugation":"Verb forms", "noun-class":"Noun classes", mention:"Mention", "word-families":"Word families", "compound-word":"Compound words" };

function name(key: string) { return LABELS[key] ?? key.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()); }

export default function EvaluationPage() {
  const [data, setData] = useState<EvalData | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<EvalData>("/api/user/evaluation")
      .then(setData)
      .catch((e) => { if (e instanceof AuthError) setSignedOut(true); else setError("Could not load your evaluation."); });
  }, []);

  const overall = data?.overall;
  const games = data?.games ?? [];
  const modules = data?.modules ?? [];
  const phonetics = data?.phonetics ?? [];
  const weak = data?.weak_games ?? [];

  return (
    <div className="min-h-dvh">
      <SiteNav active="evaluation" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-fg">Performance evaluation</h1>
        <p className="mt-1 text-muted">Your progress across games and modules, where you are strong, and what to practice next.</p>

        {signedOut && <EmptyState className="mt-8" title="Sign in to see your evaluation" body="Your performance data is saved to your account." action={<Link href="/login" className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">Sign in</Link>} />}
        {!signedOut && !data && !error && <div className="flex justify-center py-16"><Loader label="Loading evaluation…" size="lg" inline={false} /></div>}
        {error && <Card className="mt-8 p-6 text-center text-muted">{error}</Card>}

        {overall && (
          <>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Total plays", value: overall.plays },
                { label: "Total score", value: overall.total_score.toLocaleString() },
                { label: "Average accuracy", value: `${overall.avg_accuracy}%` },
                { label: "Games played", value: overall.games_played },
              ].map((item) => (
                <Card key={item.label} className="p-4"><p className="text-xs font-bold uppercase tracking-wide text-subtle">{item.label}</p><p className="mt-2 text-2xl font-bold text-fg">{item.value}</p></Card>
              ))}
            </div>

            <section className="mt-10">
              <h2 className="text-xl font-bold text-fg">Game performance</h2>
              <p className="mt-1 text-sm text-muted">Accuracy, score, and how you compare with other learners.</p>
              <div className="mt-4 overflow-x-auto rounded-3xl border border-line bg-surface">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-elevated/60 text-xs font-bold text-subtle">
                    <tr><th className="px-4 py-3">Game</th><th className="px-4 py-3 text-right">Plays</th><th className="px-4 py-3 text-right">Accuracy</th><th className="px-4 py-3 text-right">Avg score</th><th className="px-4 py-3 text-right">Best</th><th className="px-4 py-3 text-right">Wrong</th><th className="px-4 py-3 text-right">Others avg</th><th className="px-4 py-3 text-right">Level</th></tr>
                  </thead>
                  <tbody>
                    {games.map((g) => (
                      <tr key={g.game_type} className="border-b border-line/70 last:border-0">
                        <td className="px-4 py-3 font-semibold text-fg">{name(g.game_type)}</td>
                        <td className="px-4 py-3 text-right text-muted">{g.plays}</td>
                        <td className={`px-4 py-3 text-right font-semibold ${g.avg_accuracy >= 80 ? "text-green-600" : g.avg_accuracy < 60 ? "text-red-500" : "text-fg"}`}>{g.avg_accuracy}%</td>
                        <td className="px-4 py-3 text-right text-muted">{g.avg_score}</td>
                        <td className="px-4 py-3 text-right text-muted">{g.best_score}</td>
                        <td className="px-4 py-3 text-right text-muted">{g.wrong_answers}/{g.total_questions}</td>
                        <td className="px-4 py-3 text-right text-muted">{g.global_avg_accuracy}%</td>
                        <td className="px-4 py-3 text-right text-muted">{g.level}</td>
                      </tr>
                    ))}
                    {games.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-muted">No game sessions yet. Play a game to build your evaluation.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="text-lg font-bold text-fg">What to improve</h2>
                <p className="mt-1 text-sm text-muted">Games where your accuracy is below 70%.</p>
                <div className="mt-4 space-y-2">
                  {weak.map((g) => (
                    <div key={g.game_type} className="rounded-xl border border-line bg-elevated/40 px-3 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-fg">{name(g.game_type)}</p>
                        <span className="text-sm font-bold text-red-500">{g.avg_accuracy}%</span>
                      </div>
                      <p className="mt-1 text-sm text-muted">Wrong answers: {g.wrong_answers} of {g.total_questions}. Try a slower round and review the study module first.</p>
                    </div>
                  ))}
                  {weak.length === 0 && <p className="text-sm text-muted">No weak areas yet. Keep practicing to build a fuller picture.</p>}
                </div>
              </Card>

              <Card className="p-5">
                <h2 className="text-lg font-bold text-fg">Phonetics and sound practice</h2>
                <p className="mt-1 text-sm text-muted">How you are doing on sound, spelling, and typing modules, with what to do next.</p>
                <div className="mt-4 space-y-2">
                  {phonetics.map((p) => (
                    <div key={p.area} className="rounded-xl border border-line bg-elevated/40 px-3 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-fg">{name(p.area)}</p>
                        <span className="text-sm text-muted">{p.avg_accuracy}% · {p.plays} plays</span>
                      </div>
                      <p className="mt-1 text-sm text-muted">{p.advice}</p>
                    </div>
                  ))}
                  {phonetics.length === 0 && <p className="text-sm text-muted">Play Minimal pairs, Spelling Bee, or Typing to get phonetics feedback here.</p>}
                </div>
              </Card>
            </div>

            <section className="mt-10">
              <h2 className="text-xl font-bold text-fg">Modules you spend time on</h2>
              <p className="mt-1 text-sm text-muted">Based on your recorded activity across the app.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {modules.map((m) => (
                  <Card key={m.module} className="p-4">
                    <p className="font-bold text-fg">{m.module}</p>
                    <p className="mt-1 text-sm text-muted">{m.actions} actions</p>
                    {m.last && <p className="mt-1 text-xs text-subtle">Last: {new Date(m.last).toLocaleString()}</p>}
                  </Card>
                ))}
                {modules.length === 0 && <Card className="p-4 text-sm text-muted">No module activity recorded yet.</Card>}
              </div>
            </section>

            <p className="mt-8 text-sm text-muted">
              <Link href="/app/progress" className="font-semibold text-accent hover:underline">My progress</Link>
              {" · "}
              <Link href="/leaderboard" className="font-semibold text-accent hover:underline">Leaderboard</Link>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
