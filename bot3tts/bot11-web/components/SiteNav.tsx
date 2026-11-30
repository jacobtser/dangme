"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { getJson, signOut } from "@/lib/api";
import { displayName } from "@/lib/user";
import Avatar from "@/components/Avatar";
import ThemeToggle from "@/components/theme";
import NotificationBell from "@/components/NotificationBell";
import { cn } from "@/components/ui";
import { EASE } from "@/components/motion";

type User = { id: number; username: string; full_names?: string[]; is_admin?: boolean; avatar_url?: string | null };

const NAV = [
  { href: "/translate", label: "Translate", key: "translate" },
  { href: "/app/speech", label: "Speech", key: "speech" },
  { href: "/app", label: "Games", key: "games" },
  { href: "/app/study", label: "Study", key: "study" },
  { href: "/app/orature", label: "Orature", key: "orature" },
  { href: "/app/look-tell", label: "Look & Tell", key: "look-tell" },
  { href: "/app/chat", label: "Chat", key: "chat" },
  { href: "/app/messages", label: "Messages", key: "messages" },
];

const MORE = [
  { href: "/tutorial", label: "Tutorial", key: "tutorial" },
  { href: "/app/keyboard", label: "Keyboard", key: "keyboard" },
  { href: "/app/uploads", label: "Uploads", key: "uploads" },
  { href: "/ideas", label: "Ideas", key: "ideas" },
  { href: "/leaderboard", label: "Leaderboard", key: "leaderboard" },
  { href: "/app/profile", label: "Profile", key: "profile" },
];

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

  const activeKey =
    active ??
    (pathname.startsWith("/app/speech")
      ? "speech"
      : pathname.startsWith("/app/study")
        ? "study"
        : pathname.startsWith("/app/orature")
          ? "orature"
          : pathname.startsWith("/app/keyboard")
          ? "keyboard"
          : pathname.startsWith("/app/look-tell")
            ? "look-tell"
            : pathname.startsWith("/app/chat")
            ? "chat"
            : pathname.startsWith("/app/messages")
            ? "messages"
            : pathname.startsWith("/app/uploads")
            ? "uploads"
            : pathname.startsWith("/tutorial")
            ? "tutorial"
            : pathname.startsWith("/ideas")
            ? "ideas"
            : pathname.startsWith("/app")
              ? "games"
              : pathname.startsWith("/leaderboard")
                ? "leaderboard"
                : pathname.startsWith("/translate")
                  ? "translate"
                  : "");

  return (
    <header className="glass sticky top-0 z-50 border-b border-line">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6"
      >
        {/* Brand — the name is Dangme, so it uses the dialect face */}
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-soft)] transition-transform duration-300 group-hover:-rotate-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-256.png" alt="" className="h-full w-full object-contain" />
          </span>
          <span className="dialect whitespace-nowrap text-lg font-semibold text-fg sm:hidden">Dã́ngme</span>
          <span className="dialect hidden whitespace-nowrap text-lg font-semibold text-fg sm:inline">Kwēnɔ̄kĩ́</span>
        </Link>

        {/* Desktop nav — xl keeps 1024px tablets comfortable instead of squeezing
            seven links plus account controls into one row. */}
        <div className="hidden items-center gap-1 xl:flex">
          {NAV.map((item) => {
            const isActive = activeKey === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors duration-300",
                  isActive ? "text-accent" : "text-muted hover:text-fg",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-full bg-accent-soft"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{item.label}</span>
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
                MORE.some((item) => item.key === activeKey)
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
                <div className="absolute right-0 z-50 mt-2 w-52 rounded-2xl border border-line bg-surface p-1.5 shadow-[var(--shadow-soft)]">
                  {MORE.map((item) => (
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
          <Link
            href="/connect"
            aria-label="Phone access"
            title="Open on your phone"
            className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-fg-muted transition-colors duration-300 hover:border-accent hover:text-accent"
          >
            <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="7" y="2" width="10" height="20" rx="2" />
              <path d="M11 18h2" />
            </svg>
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-kente-500" />
          </Link>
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
                className="rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-transform duration-300 hover:-translate-y-0.5"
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
            <div className="max-h-[calc(100dvh-4.5rem)] space-y-1 overflow-y-auto overscroll-contain px-4 py-4">
              {NAV.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={activeKey === item.key ? "page" : undefined}
                  className={cn(
                    "block rounded-2xl px-4 py-3 text-sm font-semibold",
                    activeKey === item.key ? "bg-accent-soft text-accent" : "text-muted hover:bg-elevated",
                  )}
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 space-y-1 border-t border-line pt-2">
                {MORE.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    aria-current={activeKey === item.key ? "page" : undefined}
                    className={cn(
                      "block rounded-2xl px-4 py-2.5 text-sm font-semibold",
                      activeKey === item.key
                        ? "bg-accent-soft text-accent"
                        : "text-muted hover:bg-elevated",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
              <Link
                href="/connect"
                className="mt-1 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-muted hover:bg-elevated"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="7" y="2" width="10" height="20" rx="2" />
                  <path d="M11 18h2" />
                </svg>
                Phone access &amp; QR codes
              </Link>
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
                    <Link href="/login?register=1" className="flex-1 rounded-2xl bg-gradient-to-br from-clay-500 to-clay-700 px-4 py-3 text-center text-sm font-semibold text-white">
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
