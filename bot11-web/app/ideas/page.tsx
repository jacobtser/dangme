"use client";

import { useEffect, useState } from "react";
import SiteNav from "@/components/SiteNav";
import { Card, Button, Badge, IconTile } from "@/components/ui";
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

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [pending, setPending] = useState<Idea[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("General");
  const [loading, setLoading] = useState(true);
  const [adminMode, setAdminMode] = useState(false);
  const [showForm, setShowForm] = useState(true);

  async function load(publicOnly = !adminMode) {
    try {
      setLoading(true);
      const res = await fetch(`/api/ideas?admin=${adminMode ? "1" : "0"}`);
      const data = (await res.json()) as { ideas: Idea[] };
      const all = data.ideas || [];
      if (publicOnly) {
        setIdeas(all.filter((i) => i.status === "approved"));
      } else {
        setIdeas(all.filter((i) => i.status === "approved"));
        setPending(all.filter((i) => i.status === "pending"));
      }
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Failed to load ideas", body: "Try refreshing the page." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [adminMode]);

  async function submit() {
    if (!title.trim() || !body.trim()) {
      notify({ tone: "error", icon: "⚠️", title: "Missing fields", body: "Please enter a heading and body." });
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
      setCategory("General");
      notify({ tone: "success", icon: "💡", title: "Idea submitted", body: "An admin will review it." });
      void load();
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Submit failed", body: "Try again in a moment." });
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
      notify({ tone: "error", icon: "⚠️", title: "Vote failed", body: "Try again." });
    }
  }

  async function approve(id: string) {
    try {
      await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", id }),
      });
      notify({ tone: "success", icon: "✅", title: "Approved", body: "Idea is now public." });
      void load();
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Failed", body: "Could not approve." });
    }
  }

  async function reject(id: string) {
    try {
      await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", id }),
      });
      notify({ tone: "success", icon: "❌", title: "Rejected", body: "Idea will not appear publicly." });
      void load();
    } catch {
      notify({ tone: "error", icon: "⚠️", title: "Failed", body: "Could not reject." });
    }
  }

  const shoppingIdeas = ideas.filter((i) => i.category === "Shopping");
  const generalIdeas = ideas.filter((i) => i.category !== "Shopping");

  return (
    <div className="min-h-dvh">
      <SiteNav active="ideas" />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <Reveal>
          <div className="flex items-center gap-3">
            <IconTile size="lg">💡</IconTile>
            <div>
              <h1 className="text-3xl font-extrabold text-fg sm:text-4xl">Ideas</h1>
              <p className="mt-1 text-muted">Share what should be added. Vote on approved ideas.</p>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.06} className="mt-6">
          <div className="flex flex-wrap gap-3">
            <Button size="sm" onClick={() => setShowForm((s) => !s)} variant={showForm ? "secondary" : "primary"}>
              {showForm ? "Hide form" : "Suggest an idea"}
            </Button>
            <Button size="sm" onClick={() => { setAdminMode((v) => !v); }} variant={adminMode ? "gold" : "secondary"}>
              {adminMode ? "Exit admin" : "Admin review"}
            </Button>
          </div>
        </Reveal>

        {showForm && (
          <Reveal delay={0.1} className="mt-6">
            <Card className="p-5 sm:p-6">
              <h2 className="text-xl font-extrabold text-fg">Suggest something new</h2>
              <div className="mt-4">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Heading / title"
                  className="w-full rounded-xl border border-line bg-elevated px-4 py-3 text-sm text-fg outline-none focus:border-accent"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-3 w-full rounded-xl border border-line bg-elevated px-4 py-3 text-sm text-fg outline-none focus:border-accent"
              >
                <option value="General">General</option>
                <option value="Shopping">Shopping</option>
                <option value="Features">Features</option>
              </select>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={3}
                placeholder="Write the details — what should be added and why..."
                className="mt-3 w-full rounded-xl border border-line bg-elevated px-4 py-3 text-sm leading-relaxed text-fg outline-none focus:border-accent"
              />
              <div className="mt-4 flex justify-end">
                <Button onClick={submit} disabled={!title.trim() || !body.trim()} size="md">Submit</Button>
              </div>
            </Card>
          </Reveal>
        )}

        {/* Admin pending section */}
        {adminMode && pending.length > 0 && (
          <Reveal delay={0.12} className="mt-8">
            <Card className="p-5 sm:p-6 border-gold-400/40 bg-gold-100/40 dark:bg-gold-500/10">
              <h2 className="text-lg font-extrabold text-fg">Pending — admin review</h2>
              <p className="text-xs text-muted">Approve or reject before they go public.</p>
              <div className="mt-4 space-y-3">
                {pending.map((idea) => (
                  <div key={idea.id} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-fg">{idea.title}</h3>
                        <Badge tone="neutral">{idea.category}</Badge>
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

        {/* Shopping section */}
        <Reveal delay={0.14} className="mt-10">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-extrabold text-fg">Shopping ideas</h2>
            <Badge tone="gold">Separate section</Badge>
          </div>
          <p className="text-sm text-muted">Ideas specifically for the Shopping area of the system.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {shoppingIdeas.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted">No approved Shopping ideas yet.</Card>
            ) : (
              shoppingIdeas.map((idea) => (
                <IdeaCard key={idea.id} idea={idea} onVote={() => vote(idea.id)} />
              ))
            )}
          </div>
        </Reveal>

        {/* General ideas */}
        <Reveal delay={0.16} className="mt-10">
          <h2 className="text-2xl font-extrabold text-fg">All approved ideas</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {generalIdeas.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted">No approved ideas yet. Be the first!</Card>
            ) : (
              generalIdeas.map((idea) => (
                <IdeaCard key={idea.id} idea={idea} onVote={() => vote(idea.id)} />
              ))
            )}
          </div>
        </Reveal>
      </main>
    </div>
  );
}

function IdeaCard({ idea, onVote }: { idea: Idea; onVote: () => void }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-fg">{idea.title}</h3>
          <div className="mt-1 flex items-center gap-2">
            <Badge tone="neutral">{idea.category}</Badge>
            <span className="text-[11px] text-subtle">{new Date(idea.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
        <button
          onClick={onVote}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elevated px-3 py-1.5 text-xs font-bold text-fg transition hover:border-accent hover:text-accent"
          aria-label={`Vote for ${idea.title}`}
        >
          ▲ {idea.votes}
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted">{idea.body}</p>
    </Card>
  );
}
