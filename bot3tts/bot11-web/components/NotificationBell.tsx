"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  markNotificationsRead,
  notifications,
  type AppNotification,
} from "@/lib/api";
import { cn } from "@/components/ui";

function ago(value?: string | null): string {
  if (!value) return "";
  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return "";
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return "now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(value).toLocaleDateString();
}

const KIND_ICON: Record<string, string> = {
  message: "💬",
  comment_reply: "↩️",
  material_review: "📄",
  system: "🔔",
};

/**
 * In-system notification bell.
 *
 * Polls a small endpoint rather than holding a socket open, which keeps the
 * free Render plan comfortable. Unread counts cover new private messages,
 * replies to orature comments, and upload review decisions.
 */
export default function NotificationBell() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await notifications();
      if (!response.success) return;
      setItems(response.notifications ?? []);
      setUnread(response.unread ?? 0);
      setSignedOut(false);
    } catch {
      setSignedOut(true);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (signedOut) return null;

  async function markAll() {
    try {
      await markNotificationsRead({ all: true });
      setUnread(0);
      setItems((rows) =>
        rows.map((row) => ({ ...row, read_at: row.read_at ?? new Date().toISOString() })),
      );
    } catch {
      // Keep the list as it is; the next poll will retry.
    }
  }

  async function markOne(item: AppNotification) {
    if (item.read_at) return;
    try {
      await markNotificationsRead({ id: item.id });
      setUnread((count) => Math.max(0, count - 1));
      setItems((rows) =>
        rows.map((row) =>
          row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row,
        ),
      );
    } catch {
      // The click still navigates; the next poll retries the read flag.
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-fg-muted transition-colors duration-300 hover:border-accent hover:text-accent"
      >
        <svg
          className="h-[18px] w-[18px]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-surface bg-kente-500 px-1 text-[10px] font-bold leading-none text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-transparent"
          />
          <div className="fixed inset-x-3 top-16 z-50 flex max-h-[calc(100dvh-5rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-float)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[22rem]">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <p className="text-sm font-bold text-fg">Notifications</p>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAll()}
                  className="text-xs font-semibold text-accent underline decoration-accent/40 underline-offset-4"
                >
                  Mark all read
                </button>
              ) : null}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto sm:max-h-[22rem]">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted">
                  Nothing yet. Messages, replies and upload reviews appear here.
                </p>
              ) : (
                items.map((item) => {
                  const body = (
                    <>
                      <span className="mt-0.5 text-base leading-none" aria-hidden>
                        {KIND_ICON[item.kind] || "🔔"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={cn(
                              "text-sm leading-snug",
                              item.read_at ? "font-medium text-muted" : "font-bold text-fg",
                            )}
                          >
                            {item.title}
                          </span>
                          <span className="shrink-0 text-[10px] font-semibold text-subtle">
                            {ago(item.created_at)}
                          </span>
                        </span>
                        {item.body ? (
                          <span className="mt-0.5 block truncate text-xs text-muted">
                            {item.body}
                          </span>
                        ) : null}
                      </span>
                      {!item.read_at ? (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-kente-500" aria-hidden />
                      ) : null}
                    </>
                  );

                  return item.href ? (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => {
                        setOpen(false);
                        void markOne(item);
                      }}
                      className="flex items-start gap-3 border-b border-line/60 px-4 py-3 transition hover:bg-elevated"
                    >
                      {body}
                    </Link>
                  ) : (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void markOne(item)}
                      className="flex w-full items-start gap-3 border-b border-line/60 px-4 py-3 text-left transition hover:bg-elevated"
                    >
                      {body}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
