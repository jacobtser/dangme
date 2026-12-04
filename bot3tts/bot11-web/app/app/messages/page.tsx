"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Badge, Button, Card, EmptyState, Loader, cn } from "@/components/ui";
import {
  AuthError,
  communityPeople,
  conversation,
  currentUser,
  errorMessage,
  sendDirectMessage,
  translate,
  type CommunityPerson,
  type DirectMessage,
} from "@/lib/api";

type ViewLang = "original" | "english" | "dangme";
type DraftLang = "english" | "dangme";

type Phase = "loading" | "ready" | "signedout" | "restricted" | "error";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function shortTime(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function MessagesPage() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [people, setPeople] = useState<CommunityPerson[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewLang, setViewLang] = useState<ViewLang>("original");
  const [draftLang, setDraftLang] = useState<DraftLang>("english");
  const [translated, setTranslated] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<number | null>(null);
  const [translatingDraft, setTranslatingDraft] = useState(false);
  const lastIdRef = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadPeople = useCallback(async () => {
    try {
      const response = await communityPeople();
      setPeople(response.people ?? []);
      setPhase("ready");
    } catch (err) {
      if (err instanceof AuthError) setPhase("signedout");
      else setPhase((current) => (current === "ready" ? current : "error"));
    }
  }, []);

  // Bumped by "Try again" so a failed start re-runs the whole guarded set-up
  // (student check, first load and the single refresh interval).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;
    currentUser()
      .then((user) => {
        if (cancelled) return;
        if ((user.user_type ?? "general") !== "student") {
          setPhase("restricted");
          return;
        }
        void loadPeople();
        timer = window.setInterval(() => void loadPeople(), 20000);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) setPhase("signedout");
        else setPhase("error");
      });
    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
    };
  }, [loadPeople, attempt]);

  useEffect(() => {
    const withParam = new URLSearchParams(window.location.search).get("with");
    if (withParam) setActive(withParam);
  }, []);

  const loadThread = useCallback(async (username: string, incremental: boolean) => {
    try {
      const response = await conversation(username, incremental ? lastIdRef.current : 0);
      if (!response.success) return;
      const rows = response.messages ?? [];
      if (incremental) {
        setMessages((current) => {
          const known = new Set(current.map((message) => message.id));
          return [...current, ...rows.filter((message) => !known.has(message.id))];
        });
      } else {
        setMessages(rows);
      }
      for (const row of rows) lastIdRef.current = Math.max(lastIdRef.current, row.id);
      setError(null);
    } catch (err) {
      if (err instanceof AuthError) setPhase("signedout");
      else setError(errorMessage(err, "Could not load this conversation."));
    } finally {
      if (!incremental) setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    // phase is "ready" only after the student check passed, so a ?with= link
    // never makes a non-student account poll conversations.
    if (!active || phase !== "ready") return;
    lastIdRef.current = 0;
    setMessages([]);
    setLoadingThread(true);
    void loadThread(active, false);
    const timer = window.setInterval(() => void loadThread(active, true), 5000);
    return () => window.clearInterval(timer);
  }, [active, loadThread, phase]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return people;
    return people.filter(
      (person) =>
        person.name.toLowerCase().includes(needle) ||
        person.username.toLowerCase().includes(needle),
    );
  }, [people, query]);

  const activePerson = people.find((person) => person.username === active) ?? null;

  async function translateMessage(message: DirectMessage, to: "english" | "dangme") {
    const key = `${message.id}:${to}`;
    if (translated[key] || translatingId === message.id) return;
    setTranslatingId(message.id);
    setError(null);
    try {
      const from = to === "dangme" ? "English" : "Dangme";
      const target = to === "dangme" ? "Dangme" : "English";
      const result = await translate(message.body, from, target);
      const text = result.translated_text || message.body;
      setTranslated((current) => ({ ...current, [key]: text }));
    } catch (err) {
      setError(errorMessage(err, "Could not translate this message."));
    } finally {
      setTranslatingId(null);
    }
  }

  async function translateDraft() {
    const body = draft.trim();
    if (!body || translatingDraft) return;
    setTranslatingDraft(true);
    setError(null);
    try {
      const toDangme = draftLang === "english"; // translate draft into the other language
      const from = toDangme ? "English" : "Dangme";
      const target = toDangme ? "Dangme" : "English";
      const result = await translate(body, from, target);
      if (result.translated_text) {
        setDraft(result.translated_text);
        setDraftLang(toDangme ? "dangme" : "english");
      }
    } catch (err) {
      setError(errorMessage(err, "Could not translate your message."));
    } finally {
      setTranslatingDraft(false);
    }
  }

  async function send() {
    const body = draft.trim();
    if (!body || !active || sending) return;
    setSending(true);
    setError(null);
    try {
      const response = await sendDirectMessage(active, body);
      if (!response.success) throw new Error(response.error || "Could not send that message.");
      setDraft("");
      if (response.message) {
        setMessages((current) => [...current, response.message as DirectMessage]);
        lastIdRef.current = Math.max(lastIdRef.current, response.message.id);
      }
      void loadPeople();
    } catch (err) {
      setError(errorMessage(err, "Could not send that message."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-dvh">
      <SiteNav active="messages" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-fg">Messages</h1>
        <p className="mt-1 text-muted">
          Private conversations with other learners and the team. New messages also appear under the bell.
        </p>

        {phase === "loading" && (
          <div className="flex justify-center py-20">
            <Loader label="Loading people…" size="lg" inline={false} />
          </div>
        )}

        {phase === "signedout" && (
          <EmptyState
            className="mt-8"
            icon="🔒"
            title="Sign in to send messages"
            body="Messages are private to signed-in learners. Sign in to see the people you can talk to."
            action={
              <Link
                href="/login"
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
              >
                Sign in
              </Link>
            }
          />
        )}

        {phase === "restricted" && (
          <EmptyState
            className="mt-8"
            icon="🎓"
            title="Messages are for student accounts"
            body="The student community — people and private messages — is part of the Student learning path. Switch to a Student account in Settings if that is you, or use Study, the research library and the public community spaces."
            action={
              <Link
                href="/app/settings"
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
              >
                Open settings
              </Link>
            }
          />
        )}

        {phase === "error" && (
          <Card className="mt-8 p-6 text-center">
            <p className="font-bold text-fg">Messages are unavailable right now</p>
            <p className="mt-1 text-sm text-muted">
              Check your connection and try again. Nothing you wrote was lost.
            </p>
            <Button
              className="mt-4"
              variant="secondary"
              onClick={() => {
                setPhase("loading");
                setAttempt((value) => value + 1);
              }}
            >
              Try again
            </Button>
          </Card>
        )}

        {phase === "ready" && (
          <div className="mt-6 grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <Card className={cn("overflow-hidden", active && "hidden lg:block")}>
              <div className="border-b border-line p-3">
                <label htmlFor="people-search" className="sr-only">
                  Find a learner
                </label>
                <input
                  id="people-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Find a learner…"
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition focus:border-accent"
                />
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {filtered.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted">
                    {people.length === 0
                      ? "No other learners have joined yet."
                      : "No learner matches that name."}
                  </p>
                ) : (
                  filtered.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => setActive(person.username)}
                      className={cn(
                        "flex w-full items-center gap-3 border-b border-line/60 px-3 py-3 text-left transition hover:bg-elevated",
                        active === person.username && "bg-accent-soft/60",
                      )}
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-on-accent">
                        {initials(person.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-fg">{person.name}</span>
                          {person.is_admin ? <Badge tone="gold">Team</Badge> : null}
                          <span className="ml-auto shrink-0 text-[10px] font-semibold text-subtle">
                            {shortTime(person.last_at)}
                          </span>
                        </span>
                        <span className="mt-0.5 flex items-center gap-2">
                          <span className="truncate text-xs text-muted">
                            {person.last_message
                              ? `${person.last_mine ? "You: " : ""}${person.last_message}`
                              : `@${person.username}`}
                          </span>
                          {person.unread > 0 ? (
                            <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-kente-500 px-1 text-[10px] font-bold text-white">
                              {person.unread > 9 ? "9+" : person.unread}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </Card>

            <Card className={cn("min-h-[60vh] flex-col overflow-hidden", active ? "flex" : "hidden lg:flex")}>
              {!active ? (
                <div className="flex flex-1 items-center justify-center p-8">
                  <p className="text-muted">Choose someone on the left to start or continue a conversation.</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setActive(null)}
                      className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted lg:hidden"
                      aria-label="Back to people"
                    >
                      ←
                    </button>
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-xs font-bold text-on-accent">
                      {initials(activePerson?.name ?? active)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-fg">
                        {activePerson?.name ?? active}
                      </p>
                      <p className="truncate text-[11px] text-subtle">@{active}</p>
                    </div>
                    <label className="ml-auto flex items-center gap-2 text-[11px] font-semibold text-muted">
                      <span className="hidden sm:inline">View in</span>
                      <select
                        value={viewLang}
                        onChange={(e) => setViewLang(e.target.value as ViewLang)}
                        className="rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-fg"
                        aria-label="View messages in"
                      >
                        <option value="original">Original</option>
                        <option value="english">English</option>
                        <option value="dangme">Dangme</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto p-4">
                    {loadingThread ? (
                      <div className="flex justify-center py-10">
                        <Loader label="Opening the conversation…" />
                      </div>
                    ) : messages.length === 0 ? (
                      <p className="py-10 text-center text-sm text-muted">
                        This is the beginning of your conversation with {activePerson?.name ?? active}.
                      </p>
                    ) : (
                      messages.map((message) => {
                        const showLang = viewLang === "original" ? null : viewLang;
                        const key = showLang ? `${message.id}:${showLang}` : "";
                        const shownBody = showLang ? (translated[key] ?? message.body) : message.body;
                        return (
                        <div
                          key={message.id}
                          className={cn("flex", message.mine ? "justify-end" : "justify-start")}
                        >
                          <div
                            className={cn(
                              "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-6",
                              message.mine
                                ? "bg-accent text-on-accent"
                                : "border border-line bg-elevated text-fg",
                            )}
                          >
                            <p className="whitespace-pre-wrap break-words">{shownBody}</p>
                            {showLang && !translated[key] ? (
                              <button
                                type="button"
                                onClick={() => void translateMessage(message, showLang)}
                                disabled={translatingId === message.id}
                                className={cn(
                                  "mt-1 text-[10px] font-bold underline underline-offset-2",
                                  message.mine ? "text-white/80" : "text-accent",
                                )}
                              >
                                {translatingId === message.id ? "Translating..." : `Show in ${showLang === "dangme" ? "Dangme" : "English"}`}
                              </button>
                            ) : null}
                            {showLang && translated[key] ? (
                              <p className={cn("mt-1 text-[10px] font-semibold", message.mine ? "text-white/70" : "text-subtle")}>
                                Showing {showLang === "dangme" ? "Dangme" : "English"} translation
                              </p>
                            ) : null}
                            <p
                              className={cn(
                                "mt-1 text-[10px] font-semibold",
                                message.mine ? "text-white/70" : "text-subtle",
                              )}
                            >
                              {shortTime(message.created_at)}
                            </p>
                          </div>
                        </div>
                        );
                      })
                    )}
                    <div ref={endRef} />
                  </div>

                  {error ? (
                    <p className="border-t border-line px-4 py-2 text-xs font-semibold text-danger-500">
                      {error}
                    </p>
                  ) : null}

                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void send();
                    }}
                    className="border-t border-line p-3"
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                      <span className="font-semibold">Write in</span>
                      <select
                        value={draftLang}
                        onChange={(e) => setDraftLang(e.target.value as DraftLang)}
                        className="rounded-lg border border-line bg-surface px-2 py-1 text-xs text-fg"
                        aria-label="Write message in"
                      >
                        <option value="english">English</option>
                        <option value="dangme">Dangme</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void translateDraft()}
                        disabled={translatingDraft || !draft.trim()}
                        className="rounded-lg border border-line px-2 py-1 font-semibold text-accent disabled:opacity-50"
                      >
                        {translatingDraft ? "Translating..." : `Translate to ${draftLang === "english" ? "Dangme" : "English"}`}
                      </button>
                      <span className="text-subtle">Uses the translation system.</span>
                    </div>
                    <div className="flex items-end gap-2">
                      <label htmlFor="message-draft" className="sr-only">
                        Message
                      </label>
                      <textarea
                        id="message-draft"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !event.shiftKey) {
                            event.preventDefault();
                            void send();
                          }
                        }}
                        rows={2}
                        maxLength={2000}
                        placeholder={draftLang === "dangme" ? "Write a message in Dangme" : "Write a message in English"}
                        className="max-h-40 min-h-[3rem] flex-1 resize-y rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-fg outline-none transition focus:border-accent"
                      />
                      <Button type="submit" disabled={sending || !draft.trim()}>
                        {sending ? "Sending…" : "Send"}
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
