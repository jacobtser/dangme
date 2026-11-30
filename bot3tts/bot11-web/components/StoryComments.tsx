"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Card, Loader } from "@/components/ui";
import {
  AuthError,
  addStoryComment,
  deleteStoryComment,
  errorMessage,
  storyComments,
  type StoryComment,
} from "@/lib/api";

function ago(value?: string | null): string {
  if (!value) return "";
  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return "";
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString();
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

type Phase = "loading" | "ready" | "signedout" | "error";

function CommentBody({
  comment,
  onReply,
  onDelete,
  busy,
}: {
  comment: StoryComment;
  onReply: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-clay-500 to-clay-700 text-xs font-bold text-white">
        {initials(comment.author.name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-sm font-bold text-fg">{comment.author.name}</span>
          <span className="text-[11px] text-subtle">@{comment.author.username}</span>
          <span className="text-[11px] text-subtle">· {ago(comment.created_at)}</span>
          {comment.author.username && (
            <Link
              href={`/app/messages?with=${encodeURIComponent(comment.author.username)}`}
              className="text-[11px] font-semibold text-accent underline decoration-accent/30 underline-offset-4 transition hover:decoration-accent"
            >
              Message
            </Link>
          )}
        </div>
        {comment.deleted ? (
          <p className="mt-1 text-sm italic text-subtle">This comment was deleted.</p>
        ) : (
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-fg">
            {comment.body}
          </p>
        )}
        {!comment.deleted && (
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onReply}
              className="text-[11px] font-semibold text-accent underline decoration-accent/30 underline-offset-4 transition hover:decoration-accent"
            >
              Reply
            </button>
            {comment.can_delete && (
              <button
                type="button"
                onClick={onDelete}
                disabled={busy}
                className="text-[11px] font-semibold text-subtle underline decoration-line underline-offset-4 transition hover:text-danger-500"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Story discussion: comments, one level of replies, and a direct link to
 * private messages.
 *
 * The block is part of the page flow rather than a floating panel, so it never
 * covers the story the learner is reading.
 */
export default function StoryComments({ storyId }: { storyId: string }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [comments, setComments] = useState<StoryComment[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await storyComments(storyId);
      setComments(response.comments ?? []);
      setPhase("ready");
    } catch (err) {
      if (err instanceof AuthError) {
        setPhase("signedout");
      } else {
        setError(errorMessage(err, "Could not load the discussion right now."));
        setPhase("error");
      }
    }
  }, [storyId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(body: string, parentId: number | null) {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const response = await addStoryComment(storyId, text, parentId);
      if (!response.success) throw new Error(response.error || "Could not save that comment.");
      if (parentId === null) setDraft("");
      else {
        setReplyDraft("");
        setReplyTo(null);
      }
      await load();
    } catch (err) {
      setError(errorMessage(err, "Could not save that comment."));
    } finally {
      setSending(false);
    }
  }

  async function remove(comment: StoryComment) {
    if (!window.confirm("Delete this comment? Replies stay, but the text is removed.")) return;
    setBusyId(comment.id);
    setError(null);
    try {
      const response = await deleteStoryComment(comment.id);
      if (!response.success) throw new Error(response.error || "Could not delete that comment.");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Could not delete that comment."));
    } finally {
      setBusyId(null);
    }
  }

  function onPost(event: FormEvent) {
    event.preventDefault();
    void submit(draft, null);
  }

  function onReply(event: FormEvent, parentId: number) {
    event.preventDefault();
    void submit(replyDraft, parentId);
  }

  const total = comments.reduce((count, comment) => count + 1 + (comment.replies?.length ?? 0), 0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {total === 0
            ? "No comments yet. Start the discussion below."
            : `${total} comment${total === 1 ? "" : "s"} on this story.`}
        </p>
        <Link
          href="/app/messages"
          className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
        >
          Open Messages
        </Link>
      </div>

      {phase === "loading" && (
        <div className="flex justify-center py-10">
          <Loader label="Loading the discussion…" />
        </div>
      )}

      {phase === "signedout" && (
        <Card className="mt-4 p-5 text-center">
          <p className="font-bold text-fg">Sign in to join the discussion</p>
          <p className="mt-1 text-sm text-muted">
            Comments and replies are tied to your account so people can answer you.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Sign in
          </Link>
        </Card>
      )}

      {phase === "error" && (
        <Card className="mt-4 p-5 text-center">
          <p className="font-bold text-fg">The discussion could not load</p>
          <p className="mt-1 text-sm text-muted">
            Check your connection. Your comment has not been lost.
          </p>
          <Button className="mt-4" variant="secondary" size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </Card>
      )}

      {phase === "ready" && (
        <>
          <form onSubmit={onPost} className="mt-4">
            <label htmlFor="story-comment" className="sr-only">
              Write a comment
            </label>
            <textarea
              id="story-comment"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Share a thought, a question, or how you say something in your dialect…"
              className="w-full resize-y rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg outline-none transition focus:border-accent"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-subtle">
                Be kind. Replies appear in the notification bell.
              </p>
              <Button type="submit" size="sm" disabled={sending || !draft.trim()}>
                {sending ? "Posting…" : "Post comment"}
              </Button>
            </div>
          </form>

          {error && (
            <p className="mt-3 rounded-xl border border-danger-500/30 bg-danger-500/10 px-3 py-2 text-xs font-semibold text-danger-500">
              {error}
            </p>
          )}

          <div className="mt-6 space-y-4">
            {comments.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                Nothing here yet. Your comment can be the first.
              </p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="rounded-2xl border border-line bg-surface p-4">
                  <CommentBody
                    comment={comment}
                    busy={busyId === comment.id}
                    onReply={() => {
                      setReplyTo((current) => (current === comment.id ? null : comment.id));
                      setReplyDraft("");
                    }}
                    onDelete={() => void remove(comment)}
                  />

                  {(comment.replies?.length ?? 0) > 0 && (
                    <div className="mt-3 space-y-3 border-l-2 border-line pl-4">
                      {comment.replies?.map((reply) => (
                        <div key={reply.id}>
                          <CommentBody
                            comment={reply}
                            busy={busyId === reply.id}
                            onReply={() => {
                              setReplyTo(comment.id);
                              setReplyDraft(`@${reply.author.username} `);
                            }}
                            onDelete={() => void remove(reply)}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {replyTo === comment.id && (
                    <form onSubmit={(event) => onReply(event, comment.id)} className="mt-3">
                      <label htmlFor={`reply-${comment.id}`} className="sr-only">
                        Reply to {comment.author.name}
                      </label>
                      <textarea
                        id={`reply-${comment.id}`}
                        value={replyDraft}
                        onChange={(event) => setReplyDraft(event.target.value)}
                        rows={2}
                        maxLength={2000}
                        autoFocus
                        placeholder={`Reply to ${comment.author.name}…`}
                        className="w-full resize-y rounded-xl border border-line bg-elevated/60 px-3 py-2 text-sm text-fg outline-none transition focus:border-accent"
                      />
                      <div className="mt-2 flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setReplyTo(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={sending || !replyDraft.trim()}
                        >
                          {sending ? "Posting…" : "Post reply"}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}

      <p className="mt-4 text-[11px] leading-relaxed text-subtle">
        Comments are public to signed-in learners. For a private conversation, use{" "}
        <Link href="/app/messages" className="font-semibold text-accent hover:underline">
          Messages
        </Link>
        .
      </p>
    </div>
  );
}
