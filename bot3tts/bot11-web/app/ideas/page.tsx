"use client";

import { useEffect, useMemo, useState } from "react";
import SiteNav from "@/components/SiteNav";
import { Card, Button, Badge, cn } from "@/components/ui";
import { Reveal } from "@/components/motion";
import { notify } from "@/lib/feedback";

export type Idea = {
  id: string;
  title: string;
  body: string;
  category: string;
  status: "pending" | "approved" | "rejected";
  votes: number;
  createdAt: string;
  author: string;
};

const CATEGORIES = [
  "Translation",
  "Games & learning",
  "Study & content",
  "Community",
  "Offline & access",
  "Platform",
];

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [pending, setPending] = useState<Idea[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [adminMode, setAdminMode] = useState(false);
  const [showForm, setShowForm] = useState(false);

  async function load(publicOnly = !adminMode) {
    try {
      setLoading(true);
      const res = await fetch(`/api/ideas?admin=${adminMode ? "1" : "0"}`);
      const data = (await res.json()) as { ideas: Idea[] };
      const all = data.ideas || [];
      setIdeas(all.filter((i) => i.status === "approved"));
      if (!publicOnly) setPending(all.filter((i) => i.status === "pending"));
      else setPending([]);
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Could not load ideas" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [adminMode]);

  async function submit() {
    if (!title.trim() || !body.trim()) {
      notify({ tone: "error", icon: "⚠️", title: "Title and details required" });
      return;
    }
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", title, body, category, author: "Anonymous" }),
      });
      if (!res.ok) throw new Error("Submit failed");
      setTitle("");
      setBody("");
      setCategory(CATEGORIES[0]);
      setShowForm(false);
      notify({ tone: "success", icon: "💡", title: "Idea submitted for review" });
      void load();
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Could not submit idea" });
    }
  }

  async function vote(id: string) {
    try {
      await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "vote", id }),
      });
      void load();
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Vote failed" });
    }
  }

  async function approve(id: string) {
    try {
      await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", id }),
      });
      notify({ tone: "success", icon: "✅", title: "Approved" });
      void load();
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Could not approve" });
    }
  }

  async function reject(id: string) {
    try {
      await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", id }),
      });
      notify({ tone: "success", icon: "✅", title: "Rejected" });
      void load();
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Could not reject" });
    }
  }

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const idea of ideas) map.set(idea.category, (map.get(idea.category) ?? 0) + 1);
    return map;
  }, [ideas]);

  const visible = useMemo(
    () => (filter === "all" ? ideas : ideas.filter((idea) => idea.category === filter)),
    [ideas, filter],
  );

  return (
    <div className="min-h-dvh">
      <SiteNav active="ideas" />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">Ideas</h1>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setShowForm((s) => !s)} variant={showForm ? "secondary" : "primary"}>
                {showForm ? "Close" : "Suggest"}
              </Button>
              <Button size="sm" onClick={() => setAdminMode((v) => !v)} variant={adminMode ? "gold" : "secondary"}>
                {adminMode ? "Exit admin" : "Admin"}
              </Button>
            </div>
          </div>
        </Reveal>

        {showForm && (
          <Reveal delay={0.04} className="mt-5">
            <Card className="p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
                <div>
                  <label htmlFor="idea-title" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                    Title
                  </label>
                  <input
                    id="idea-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="What should improve?"
                    className="w-full rounded-xl border border-line bg-elevated px-4 py-3 text-sm text-fg outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label htmlFor="idea-category" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                    Area
                  </label>
                  <select
                    id="idea-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-line bg-elevated px-4 py-3 text-sm text-fg outline-none focus:border-accent"
                  >
                    {CATEGORIES.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-3">
                <label htmlFor="idea-body" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                  Details
                </label>
                <textarea
                  id="idea-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={4}
                  placeholder="What should change, and why?"
                  className="w-full rounded-xl border border-line bg-elevated px-4 py-3 text-sm leading-relaxed text-fg outline-none focus:border-accent"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <Button onClick={submit} disabled={!title.trim() || !body.trim()} size="sm">
                  Submit
                </Button>
              </div>
            </Card>
          </Reveal>
        )}

        {adminMode && pending.length > 0 && (
          <Reveal delay={0.06} className="mt-6">
            <Card className="border-gold-400/40 bg-gold-100/40 p-4 dark:bg-gold-500/10 sm:p-5">
              <p className="text-sm font-bold text-fg">Pending review</p>
              <div className="mt-3 space-y-3">
                {pending.map((idea) => (
                  <div key={idea.id} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-fg">{idea.title}</h3>
                        <div className="mt-1"><Badge tone="neutral">{idea.category}</Badge></div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="primary" onClick={() => approve(idea.id)}>Approve</Button>
                        <Button size="sm" variant="secondary" onClick={() => reject(idea.id)}>Reject</Button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{idea.body}</p>
                  </div>
                ))}
              </div>
            </Card>
          </Reveal>
        )}

        <Reveal delay={0.08} className="mt-8">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                filter === "all" ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-accent hover:text-accent",
              )}
            >
              All
            </button>
            {CATEGORIES.filter((option) => counts.has(option)).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  filter === option ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-accent hover:text-accent",
                )}
              >
                {option} <span className="opacity-60">{counts.get(option)}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {loading ? (
              <Card className="p-5 text-sm text-muted">Loading…</Card>
            ) : visible.length === 0 ? (
              <Card className="p-5 text-sm text-muted">No ideas yet.</Card>
            ) : (
              visible.map((idea) => <IdeaCard key={idea.id} idea={idea} onVote={() => vote(idea.id)} />)
            )}
          </div>
        </Reveal>
      </main>
    </div>
  );
}

function IdeaCard({ idea, onVote }: { idea: Idea; onVote: () => void }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-fg">{idea.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{idea.category}</Badge>
            <span className="text-[11px] text-subtle">{new Date(idea.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onVote}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-elevated px-3 py-1.5 text-xs font-bold text-fg transition hover:border-accent hover:text-accent"
          aria-label={`Vote for ${idea.title}`}
        >
          ▲ {idea.votes}
        </button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{idea.body}</p>
    </Card>
  );
}
