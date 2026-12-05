"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { getJson, signOut } from "@/lib/api";
import { displayName } from "@/lib/user";
import { canAccess, type Capability } from "@/lib/roles";
import Avatar from "@/components/Avatar";
import ThemeToggle from "@/components/theme";
import NotificationBell from "@/components/NotificationBell";
import { cn } from "@/components/ui";
import { EASE } from "@/components/motion";

type User = {
  id: number;
  username: string;
  full_names?: string[];
  is_admin?: boolean;
  avatar_url?: string | null;
  user_type?: "student" | "general" | "professional";
};

type NavItem = { href: string; label: string; key: string; cap?: Capability };

/** Shown in the top bar on wide screens. */
const NAV: NavItem[] = [
  { href: "/translate", label: "Translate", key: "translate", cap: "translate" },
  { href: "/app/study", label: "Study", key: "study", cap: "study" },
  { href: "/app", label: "Games", key: "games", cap: "games" },
  { href: "/app/orature", label: "Orature", key: "orature", cap: "orature" },
  { href: "/app/messages", label: "Messages", key: "messages", cap: "messages" },
];

/** Everything, grouped, for the phone menu and the desktop "More" list. */
const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Learn",
    items: [
      { href: "/translate", label: "Translate", key: "translate", cap: "translate" },
      { href: "/app/study", label: "Study", key: "study", cap: "study" },
      { href: "/app", label: "Games", key: "games", cap: "games" },
      { href: "/app/orature", label: "Orature", key: "orature", cap: "orature" },
      { href: "/culture", label: "Culture & festivals", key: "culture" },
      { href: "/app/speech", label: "Speech", key: "speech", cap: "speech" },
      { href: "/app/challenges", label: "Challenges", key: "challenges", cap: "messages" },
      { href: "/app/research", label: "Research library", key: "research", cap: "research" },
      { href: "/app/look-tell", label: "Look & Tell", key: "look-tell" },
      { href: "/app/chat", label: "Dangme Buddy", key: "chat", cap: "translate" },
    ],
  },
  {
    title: "Community",
    items: [
      { href: "/app/messages", label: "Messages", key: "messages", cap: "messages" },
      { href: "/app/uploads", label: "Shared materials", key: "uploads", cap: "uploads" },
      { href: "/ideas", label: "Ideas", key: "ideas", cap: "ideas" },
      { href: "/leaderboard", label: "Leaderboard", key: "leaderboard", cap: "leaderboard" },
    ],
  },
  {
    title: "You",
    items: [
      { href: "/app/profile", label: "Profile", key: "profile", cap: "profile" },
      { href: "/app/progress", label: "My progress", key: "progress" },
      { href: "/app/evaluation", label: "Evaluation", key: "evaluation" },
      { href: "/app/settings", label: "Settings", key: "settings", cap: "settings" },
      { href: "/citations", label: "Citations & references", key: "citations" },
      { href: "/calendar", label: "Calendar", key: "calendar" },
      { href: "/tutorial", label: "How to use the app", key: "tutorial" },
      { href: "/download", label: "Download the keyboard", key: "download" },
      // Phone testing over Wi-Fi only makes sense on the laptop copy.
      ...(process.env.NODE_ENV !== "production"
        ? [{ href: "/connect", label: "Open on a phone (local)", key: "connect" }]
        : []),
    ],
  },
];

function visible(items: NavItem[], role: string): NavItem[] {
  return items.filter((item) => !item.cap || canAccess(role, item.cap));
}

export default function SiteNav({ active }: { active?: string }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    getJson<User>("/api/user")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecked(true));
  }, []);

  useEffect(() => {
    setOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  const userName = user ? displayName(user) : "";
  const role = user?.user_type ?? "general";
  const nav = visible(NAV, role);
  const groups = GROUPS.map((group) => ({ ...group, items: visible(group.items, role) })).filter(
    (group) => group.items.length > 0,
  );
  const more = groups
    .flatMap((group) => group.items)
    .filter((item) => !nav.some((main) => main.key === item.key));

  const activeKey =
    active ??
    (pathname.startsWith("/app/speech")
      ? "speech"
      : pathname.startsWith("/app/study")
        ? "study"
        : pathname.startsWith("/app/orature")
          ? "orature"
          : pathname.startsWith("/download")
          ? "download"
          : pathname.startsWith("/app/look-tell")
            ? "look-tell"
            : pathname.startsWith("/app/chat")
            ? "chat"
            : pathname.startsWith("/app/messages")
            ? "messages"
            : pathname.startsWith("/app/uploads")
            ? "uploads"
            : pathname.startsWith("/app/settings")
            ? "settings"
            : pathname.startsWith("/app/research")
            ? "research"
            : pathname.startsWith("/citations")
            ? "citations"
            : pathname.startsWith("/tutorial")
            ? "tutorial"
            : pathname.startsWith("/ideas")
            ? "ideas"
            : pathname.startsWith("/app/profile")
            ? "profile"
            : pathname.startsWith("/calendar")
            ? "calendar"
            : pathname.startsWith("/app")
              ? "games"
              : pathname.startsWith("/leaderboard")
                ? "leaderboard"
                : pathname.startsWith("/translate")
                  ? "translate"
                  : "");

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-canvas">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6"
      >
        {/* Brand — the name is Dangme, so it uses the dialect face */}
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl border border-line bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-96.png" alt="" className="h-full w-full object-contain" />
          </span>
          <span className="dialect whitespace-nowrap text-xl font-semibold text-fg">Kwēnɔ̄kĩ́</span>
        </Link>

        {/* Desktop nav — xl keeps 1024px tablets comfortable instead of squeezing
            seven links plus account controls into one row. */}
        <div className="hidden items-center gap-1 xl:flex">
          {nav.map((item) => {
            const isActive = activeKey === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-2 text-[15px] font-bold transition-colors",
                  isActive ? "bg-accent-soft text-accent" : "text-muted hover:text-fg",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((value) => !value)}
              aria-expanded={moreOpen}
              className={cn(
                "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors duration-300",
                more.some((item) => item.key === activeKey)
                  ? "text-accent"
                  : "text-muted hover:text-fg",
              )}
            >
              More
              <svg
                className={cn("h-3.5 w-3.5 transition-transform", moreOpen && "rotate-180")}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {moreOpen ? (
              <>
                <button
                  type="button"
                  aria-hidden
                  tabIndex={-1}
                  onClick={() => setMoreOpen(false)}
                  className="fixed inset-0 z-40 cursor-default bg-transparent"
                />
                <div className="absolute right-0 z-50 mt-2 w-52 rounded-2xl border border-line bg-surface p-1.5">
                  {more.map((item) => (
                    <Link
                      key={item.key}
                      href={item.href}
                      aria-current={activeKey === item.key ? "page" : undefined}
                      className={cn(
                        "block rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                        activeKey === item.key
                          ? "bg-accent-soft text-accent"
                          : "text-muted hover:bg-elevated hover:text-fg",
                      )}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Right cluster */}
        <div className="flex items-center gap-2">
          <NotificationBell />
          <ThemeToggle />

          {!checked ? (
            <span className="hidden h-10 w-24 animate-pulse rounded-full bg-elevated sm:block" aria-hidden />
          ) : user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/leaderboard"
                className="flex items-center gap-2 rounded-full border border-line bg-surface px-2 py-1.5 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
              >
                <Avatar src={user.avatar_url} name={userName} size="xs" alt={userName} />
                <span className="max-w-32 truncate" title={userName}>{userName}</span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold text-muted transition-colors hover:bg-elevated hover:text-fg"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-sm font-semibold text-fg-muted transition-colors hover:text-fg"
              >
                Sign in
              </Link>
              <Link
                href="/login?register=1"
                className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-on-accent transition-colors hover:bg-accent-strong"
              >
                Get started
              </Link>
            </div>
          )}

          {/* Mobile trigger */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-fg xl:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden border-t border-line xl:hidden"
          >
            <div className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain px-4 py-3">
              {groups.map((group) => (
                <div key={group.title} className="border-b border-line py-2 last:border-b-0">
                  <p className="px-3 pb-1 pt-1 text-sm text-subtle">{group.title}</p>
                  <div className="grid grid-cols-2 gap-x-2">
                    {group.items.map((item) => (
                      <Link
                        key={item.key}
                        href={item.href}
                        aria-current={activeKey === item.key ? "page" : undefined}
                        className={cn(
                          "block rounded-lg px-3 py-2.5 text-[15px] font-bold",
                          activeKey === item.key ? "bg-accent-soft text-accent" : "text-fg hover:bg-elevated",
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="mt-2 flex gap-2 border-t border-line pt-3">
                {user ? (
                  <button
                    type="button"
                    onClick={signOut}
                    className="w-full rounded-2xl border border-line px-4 py-3 text-sm font-semibold text-fg"
                  >
                    Sign out ({userName})
                  </button>
                ) : (
                  <>
                    <Link href="/login" className="flex-1 rounded-2xl border border-line px-4 py-3 text-center text-sm font-semibold text-fg">
                      Sign in
                    </Link>
                    <Link href="/login?register=1" className="flex-1 rounded-xl bg-accent px-4 py-3 text-center text-sm font-bold text-on-accent">
                      Get started
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}


