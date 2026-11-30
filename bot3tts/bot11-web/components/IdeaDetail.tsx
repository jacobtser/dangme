"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { STATUS_LABEL, STATUS_STYLE, VoteButton } from "@/components/IdeasBoard";
import { Button, EmptyState, LinkButton, Loader, cn } from "@/components/ui";
import {
  AuthError,
  commentOnIdea,
  deleteIdea,
  errorMessage,
  ideaDetail,
  setIdeaStatus,
  type IdeaComment,
  type IdeaRow,
  type IdeaStatus,
} from "@/lib/api";

const STATUSES: IdeaStatus[] = ["open", "planned", "building", "done", "declined"];

function shortDate(value?: string | null): string {
  return value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
}

export default function IdeaDetail({ id }: { id: number }) {
  const router = useRouter();
  const [phase, setPhase] = useState<"loading" | "ready" | "signedout" | "missing" | "error">("loading");
  const [idea, setIdea] = useState<IdeaRow | null>(null);
  const [comments, setComments] = useState<IdeaComment[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<IdeaStatus>("open");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);

  /** `resetForm` is false when only the comments changed, so unsaved team
   * status edits are kept. */
  const load = useCallback(async (resetForm = true) => {
    try {
      const response = await ideaDetail(id);
      setIdea(response.idea);
      setComments(response.comments);
      setIsAdmin(response.is_admin);
      if (resetForm) {
        setStatus(response.idea.status);
        setNote(response.idea.team_note ?? "");
      }
      setPhase("ready");
    } catch (err) {
      if (err instanceof AuthError) setPhase("signedout");
      else if (/no longer exists|404/i.test(errorMessage(err, ""))) setPhase("missing");
      else setPhase("error");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const addComment = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await commentOnIdea(id, body);
      setBody("");
      await load(false);
    } catch (err) {
      setError(errorMessage(err, "Your comment was not posted. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const saveStatus = async () => {
    setBusy(true);
    setSaved(false);
    try {
      setIdea((await setIdeaStatus(id, status, note)).idea);
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err, "The status was not saved."));
    } finally {
      setBusy(false);
    }
  };

  if (phase === "loading") {
    return (
      <div className="flex justify-center py-16">
        <Loader label="Loading the idea…" inline={false} />
      </div>
    );
  }
  if (phase === "signedout") {
    return <EmptyState title="Sign in to read this idea" action={<LinkButton href="/login">Sign in</LinkButton>} />;
  }
  if (phase === "error") {
    return (
      <EmptyState
        title="This idea could not be loaded"
        body="Check your connection and try again."
        action={<Button onClick={() => { setPhase("loading"); void load(idea === null); }}>Try again</Button>}
      />
    );
  }
  if (phase === "missing" || !idea) {
    return (
      <EmptyState
        title="This idea no longer exists"
        body="It may have been removed by its author or the team."
        action={<LinkButton href="/ideas">See all ideas</LinkButton>}
      />
    );
  }

  return (
    <article>
      <div className="flex gap-3">
        <VoteButton
          idea={idea}
          onChange={(voted) =>
            setIdea((current) => (current ? { ...current, votes: voted.votes, voted: voted.voted } : voted))
          }
        />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-fg sm:text-3xl">{idea.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {idea.area_label}, {idea.kind_label.toLowerCase()}. Suggested by {idea.author?.name ?? "a learner"} on{" "}
            {shortDate(idea.created_at)}.
          </p>
          <span className={cn("mt-2 inline-block rounded-md border px-2 py-0.5 text-xs font-bold", STATUS_STYLE[idea.status])}>
            {STATUS_LABEL[idea.status]}
          </span>
        </div>
      </div>

      {idea.team_note ? (
        <div className="mt-6 rounded-xl border-l-4 border-accent bg-accent-soft px-4 py-3">
          <p className="font-bold text-fg">From the team</p>
          <p className="mt-1 whitespace-pre-line text-fg">{idea.team_note}</p>
        </div>
      ) : null}

      <h2 className="mt-8 font-bold text-fg">What happens now</h2>
      <p className="mt-1 whitespace-pre-line text-fg">{idea.problem}</p>
      <h2 className="mt-5 font-bold text-fg">What should happen instead</h2>
      <p className="mt-1 whitespace-pre-line text-fg">{idea.proposal}</p>

      {isAdmin ? (
        <section className="mt-8 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold text-fg">Team status</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {STATUSES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatus(value)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm font-bold",
                  status === value ? "border-accent bg-accent-soft text-accent" : "border-line text-muted",
                )}
              >
                {STATUS_LABEL[value]}
              </button>
            ))}
          </div>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-bold text-fg">Note to the author (shown on the idea)</span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-fg outline-none focus:border-accent"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={busy} onClick={() => void saveStatus()}>
              Save status
            </Button>
            {saved ? <span role="status" className="text-sm font-semibold text-kente-600">Saved.</span> : null}
          </div>
        </section>
      ) : null}

      <section className="mt-10" aria-labelledby="idea-comments">
        <h2 id="idea-comments" className="text-xl font-bold text-fg">
          Comments
        </h2>
        {comments.length === 0 ? (
          <p className="mt-2 text-muted">No comments yet.</p>
        ) : (
          <ul className="mt-2">
            {comments.map((comment) => (
              <li key={comment.id} className="border-b border-line py-3">
                <p className="text-sm text-muted">
                  <span className="font-bold text-fg">{comment.author?.name ?? "Learner"}</span>
                  {comment.author?.is_admin ? <span className="ml-1 text-accent">(team)</span> : null}, {shortDate(comment.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-line text-fg">{comment.body}</p>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addComment} className="mt-4">
          <label htmlFor="idea-comment" className="sr-only">
            Add a comment
          </label>
          <textarea
            id="idea-comment"
            required
            rows={3}
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add details, an example, or say why this matters to you"
            className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-fg outline-none focus:border-accent"
          />
          {error ? <p className="mt-2 font-semibold text-danger-500">{error}</p> : null}
          <Button type="submit" className="mt-2" disabled={busy || !body.trim()}>
            Post comment
          </Button>
        </form>
      </section>

      {(idea.mine && idea.status === "open") || isAdmin ? (
        <button
          type="button"
          onClick={async () => {
            if (!window.confirm("Remove this idea and its comments?")) return;
            try {
              await deleteIdea(id);
              router.push("/ideas");
            } catch (err) {
              setError(errorMessage(err, "The idea was not removed. Try again."));
            }
          }}
          className="mt-10 text-sm font-semibold text-danger-500 hover:underline"
        >
          Remove this idea
        </button>
      ) : null}
    </article>
  );
}
