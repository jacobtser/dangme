"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, LinkButton, Loader, cn } from "@/components/ui";
import {
  AuthError,
  errorMessage,
  reviewTranslationFeedback,
  translationFeedbackList,
  type TranslationFeedbackRow,
} from "@/lib/api";

type Filter = "pending" | "approved" | "rejected" | "all";
type Phase = "loading" | "ready" | "signedout" | "forbidden" | "error";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "pending", label: "Waiting" },
  { key: "approved", label: "Accepted" },
  { key: "rejected", label: "Declined" },
  { key: "all", label: "All" },
];

const REASONS: Record<string, string> = {
  wrong: "Wrong meaning",
  unnatural: "Sounds unnatural",
  spelling: "Spelling or tone marks",
  dialect: "Different dialect",
  other: "Other",
};

/**
 * Team view of every translation correction, alternative and flag learners
 * have sent. Accepting one makes it appear under "Other ways to say it" for
 * everyone; every row, whatever its status, stays in the export for training.
 */
export default function TranslationReview() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [rows, setRows] = useState<TranslationFeedbackRow[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await translationFeedbackList();
      setRows(response.feedback ?? []);
      setPhase("ready");
    } catch (err) {
      if (err instanceof AuthError) setPhase("signedout");
      else if (errorMessage(err, "").toLowerCase().includes("admin")) setPhase("forbidden");
      else {
        setError(errorMessage(err, "Could not load the suggestions."));
        setPhase("error");
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () => (filter === "all" ? rows : rows.filter((row) => row.status === filter)),
    [rows, filter],
  );

  const decide = async (row: TranslationFeedbackRow, status: TranslationFeedbackRow["status"]) => {
    setBusy(row.id);
    setError(null);
    try {
      const response = await reviewTranslationFeedback(row.id, status);
      setRows((current) => current.map((item) => (item.id === row.id ? response.feedback : item)));
    } catch (err) {
      setError(errorMessage(err, "That change was not saved."));
    } finally {
      setBusy(null);
    }
  };

  if (phase === "loading") {
    return (
      <div className="flex justify-center py-20">
        <Loader label="Loading suggestions…" size="lg" inline={false} />
      </div>
    );
  }
  if (phase === "signedout") {
    return (
      <EmptyState
        icon="🔒"
        title="Sign in first"
        body="Translation review is for the team."
        action={<LinkButton href="/login" variant="primary">Sign in</LinkButton>}
      />
    );
  }
  if (phase === "forbidden") {
    return (
      <EmptyState
        icon="🛠️"
        title="Team members only"
        body="To suggest a better translation, use “Suggest a better translation” under any result in the translator."
        action={<LinkButton href="/translate" variant="primary">Open the translator</LinkButton>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => {
          const count = item.key === "all" ? rows.length : rows.filter((r) => r.status === item.key).length;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
                filter === item.key
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
              )}
            >
              {item.label} <span className="opacity-70">({count})</span>
            </button>
          );
        })}
        <a
          href="/api/translate/feedback?format=csv"
          className="ml-auto text-sm font-semibold text-accent hover:underline"
        >
          Export all (CSV)
        </a>
      </div>

      {error ? <p className="text-sm font-semibold text-danger-500">{error}</p> : null}

      {visible.length === 0 ? (
        <EmptyState icon="✅" title="Nothing here" body="New suggestions will appear in Waiting." />
      ) : (
        visible.map((row) => (
          <Card key={row.id} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">
              <span className="font-semibold text-muted">@{row.username}</span>
              <span>
                {row.source_language} → {row.target_language}
              </span>
              {row.model ? <span>· {row.model}</span> : null}
              {row.dialect ? <Badge tone="neutral">{row.dialect}</Badge> : null}
              {row.reason ? <Badge tone="gold">{REASONS[row.reason] ?? row.reason}</Badge> : null}
              <span className="ml-auto">
                {row.created_at ? new Date(row.created_at).toLocaleDateString() : ""}
              </span>
            </div>

            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
              <dt className="text-muted">Original</dt>
              <dd className={cn("text-fg", row.source_language === "dangme" && "dialect")}>{row.source_text}</dd>
              {row.machine_translation ? (
                <>
                  <dt className="text-muted">App gave</dt>
                  <dd className={cn("text-muted", row.target_language === "dangme" && "dialect")}>
                    {row.machine_translation}
                  </dd>
                </>
              ) : null}
              {row.suggested_translation ? (
                <>
                  <dt className="text-muted">Suggested</dt>
                  <dd className={cn("font-semibold text-fg", row.target_language === "dangme" && "dialect")}>
                    {row.suggested_translation}
                  </dd>
                </>
              ) : null}
              {row.note ? (
                <>
                  <dt className="text-muted">Note</dt>
                  <dd className="text-muted">{row.note}</dd>
                </>
              ) : null}
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              {row.status !== "approved" && row.suggested_translation ? (
                <Button size="sm" disabled={busy === row.id} onClick={() => void decide(row, "approved")}>
                  Accept
                </Button>
              ) : null}
              {row.status !== "rejected" ? (
                <Button size="sm" variant="secondary" disabled={busy === row.id} onClick={() => void decide(row, "rejected")}>
                  Decline
                </Button>
              ) : null}
              {row.status !== "pending" ? (
                <Button size="sm" variant="ghost" disabled={busy === row.id} onClick={() => void decide(row, "pending")}>
                  Move back to waiting
                </Button>
              ) : null}
            </div>
          </Card>
        ))
      )}
    </div>
  );
}
