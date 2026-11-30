"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, EmptyState, LinkButton, Loader, cn } from "@/components/ui";
import {
  AuthError,
  createIdea,
  errorMessage,
  listIdeas,
  voteIdea,
  type IdeaRow,
  type IdeaStatus,
} from "@/lib/api";

export const STATUS_LABEL: Record<IdeaStatus, string> = {
  open: "Open",
  planned: "Planned",
  building: "Being built",
  done: "Done",
  declined: "Declined",
};

export const STATUS_STYLE: Record<IdeaStatus, string> = {
  open: "border-line text-muted",
  planned: "border-gold-400 text-gold-600 dark:text-gold-300",
  building: "border-accent text-accent",
  done: "border-kente-500 bg-kente-500 text-white",
  declined: "border-line text-subtle line-through",
};

const FILTERS: { key: string; label: string }[] = [
  { key: "active", label: "Open and planned" },
  { key: "done", label: "Done" },
  { key: "declined", label: "Declined" },
  { key: "", label: "All" },
];

const field =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-fg outline-none transition-colors focus:border-accent";

export function VoteButton({ idea, onChange }: { idea: IdeaRow; onChange: (idea: IdeaRow) => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <span className="flex shrink-0 flex-col items-center gap-1">
    <button
      type="button"
      disabled={busy}
      aria-pressed={idea.voted}
      aria-label={idea.voted ? `Remove your vote (${idea.votes})` : `Vote for this idea (${idea.votes})`}
      onClick={async () => {
        setBusy(true);
        setFailed(false);
        try {
          onChange((await voteIdea(idea.id)).idea);
        } catch {
          setFailed(true);
        } finally {
          setBusy(false);
        }
      }}
      className={cn(
        "flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-xl border text-sm font-bold transition-colors",
        idea.voted
          ? "border-accent bg-accent text-on-accent"
          : "border-line bg-surface text-fg hover:border-accent",
      )}
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m6 15 6-6 6 6" />
      </svg>
      {idea.votes}
    </button>
    {failed ? <span role="alert" className="text-xs font-bold text-danger-500">Not saved</span> : null}
    </span>
  );
}

export default function IdeasBoard() {
  const [phase, setPhase] = useState<"loading" | "ready" | "signedout" | "error">("loading");
  const [ideas, setIdeas] = useState<IdeaRow[]>([]);
  const [areas, setAreas] = useState<Record<string, string>>({});
  const [kinds, setKinds] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("active");
  const [area, setArea] = useState("");
  const [sort, setSort] = useState<"top" | "new">("top");
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [proposal, setProposal] = useState("");
  const [formArea, setFormArea] = useState("");
  const [kind, setKind] = useState("improve");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const request = useRef(0);

  const load = useCallback(async () => {
    const ticket = ++request.current;
    try {
      const response = await listIdeas(status, area, sort);
      // A newer filter choice may have been made while this one loaded.
      if (ticket !== request.current) return;
      setIdeas(response.ideas);
      setAreas(response.areas);
      setKinds(response.kinds);
      setPhase("ready");
    } catch (err) {
      if (ticket !== request.current) return;
      if (err instanceof AuthError) setPhase("signedout");
      else {
        setError(errorMessage(err, "Ideas could not be loaded. Check your connection and try again."));
        setPhase("error");
      }
    }
  }, [status, area, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const response = await createIdea({ title, problem, proposal, area: formArea, kind });
      const fits =
        (status === "" || status === "active" || status === response.idea.status) &&
        (area === "" || area === response.idea.area);
      if (fits) setIdeas((current) => [response.idea, ...current]);
      setTitle("");
      setProblem("");
      setProposal("");
      setFormOpen(false);
      setSent(response.idea.title);
    } catch (err) {
      setFormError(errorMessage(err, "Your idea was not sent. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const replace = (updated: IdeaRow) => {
    // A list request started before this vote would bring back the old count.
    request.current += 1;
    setIdeas((current) => {
      const next = current.map((item) => (item.id === updated.id ? updated : item));
      return sort === "top" ? [...next].sort((a, b) => b.votes - a.votes) : next;
    });
  };

  if (phase === "loading") {
    return (
      <div className="flex justify-center py-16">
        <Loader label="Loading ideas…" inline={false} />
      </div>
    );
  }
  if (phase === "signedout") {
    return (
      <EmptyState
        title="Sign in to see and suggest ideas"
        body="Ideas come from people who use the app. Sign in to vote and add your own."
        action={<LinkButton href="/login">Sign in</LinkButton>}
      />
    );
  }

  return (
    <div>
      {sent ? (
        <p role="status" className="mb-4 rounded-xl bg-kente-500/10 px-4 py-3 font-semibold text-kente-600 dark:text-kente-400">
          Idea sent: {sent}. The team reads every idea and will set its status.
        </p>
      ) : null}

      {formOpen ? (
        <form onSubmit={submit} className="mb-8 rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-xl font-bold text-fg">Suggest an idea</h2>
          <p className="mt-1 text-sm text-muted">
            Ideas are for building the app: new parts, improvements, things that are broken, or
            Dangme content we should add.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-bold text-fg">Part of the app</span>
              <select required value={formArea} onChange={(e) => setFormArea(e.target.value)} className={field}>
                <option value="" disabled>
                  Choose one
                </option>
                {Object.entries(areas).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend className="mb-1 font-bold text-fg">Kind of idea</legend>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(kinds).map(([key, label]) => (
                  <label
                    key={key}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold",
                      kind === key ? "border-accent bg-accent-soft text-accent" : "border-line text-fg",
                    )}
                  >
                    <input type="radio" name="kind" value={key} checked={kind === key} onChange={() => setKind(key)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <label className="mt-4 block">
            <span className="mb-1 block font-bold text-fg">Title</span>
            <input
              required
              minLength={6}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Example: Let me slow down story audio"
              className={field}
            />
          </label>
          <label className="mt-4 block">
            <span className="mb-1 block font-bold text-fg">What happens now?</span>
            <textarea required minLength={10} maxLength={3000} rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} className={field} />
          </label>
          <label className="mt-4 block">
            <span className="mb-1 block font-bold text-fg">What should happen instead?</span>
            <textarea required minLength={10} maxLength={3000} rows={3} value={proposal} onChange={(e) => setProposal(e.target.value)} className={field} />
          </label>

          {formError ? <p className="mt-3 font-semibold text-danger-500">{formError}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Sending…" : "Send idea"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button className="mb-6" onClick={() => { setFormOpen(true); setSent(null); }}>
          Suggest an idea
        </Button>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setStatus(item.key)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-bold",
              status === item.key ? "bg-accent-soft text-accent" : "text-muted hover:text-fg",
            )}
          >
            {item.label}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <select aria-label="Part of the app" value={area} onChange={(e) => setArea(e.target.value)} className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-fg">
            <option value="">Every part</option>
            {Object.entries(areas).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as "top" | "new")} className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-fg">
            <option value="top">Most votes</option>
            <option value="new">Newest</option>
          </select>
        </div>
      </div>

      {phase === "error" ? <p className="mt-4 font-semibold text-danger-500">{error}</p> : null}

      {ideas.length === 0 ? (
        <p className="py-10 text-center text-muted">No ideas here yet. Be the first to suggest one.</p>
      ) : (
        <ul>
          {ideas.map((idea) => (
            <li key={idea.id} className="flex gap-3 border-b border-line py-4">
              <VoteButton idea={idea} onChange={replace} />
              <Link href={`/ideas/${idea.id}`} className="group min-w-0 flex-1">
                <span className="block font-bold text-fg group-hover:text-accent">{idea.title}</span>
                <span className="mt-0.5 block text-sm text-muted">
                  {idea.area_label}, {idea.kind_label.toLowerCase()}
                  {idea.comments ? `, ${idea.comments} ${idea.comments === 1 ? "comment" : "comments"}` : ""}
                </span>
                <span className={cn("mt-2 inline-block rounded-md border px-2 py-0.5 text-xs font-bold", STATUS_STYLE[idea.status])}>
                  {STATUS_LABEL[idea.status]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
