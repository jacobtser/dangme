"use client";

/**
 * Client-side route guard for the game area.
 *
 * Professional accounts have games turned off in the navigation. A hidden link
 * is not enough: this guard also catches a direct visit to a game URL, shows a
 * clear explanation, and points to the learning modules that stay available.
 * Guests and Student/General accounts pass through unchanged.
 */

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthError, getJson } from "@/lib/api";
import { canAccess } from "@/lib/roles";

// "/app" (the games hub) matches exactly; every other entry also covers its
// sub-pages. "/app" must never be a prefix: that would also block Study,
// Settings, Research, Speech and Orature.
const GAME_HUB = "/app";

const GAME_ROUTES = [
  "/app/boggle",
  "/app/crossword",
  "/app/currency",
  "/app/hangman",
  "/app/math",
  "/app/memory",
  "/app/mention",
  "/app/numbers",
  "/app/picture",
  "/app/quiz",
  "/app/sentence-builder",
  "/app/spelling",
  "/app/typing",
  "/app/vocab",
  "/app/word-ladder",
  "/app/word-match",
  "/app/subjects",
];

function isGameRoute(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === GAME_HUB) return true;
  return GAME_ROUTES.some((route) => path === route || path.startsWith(`${route}/`));
}

function BlockShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/app/study" className="text-sm font-extrabold text-accent">
            Kwēnɔ̄kĩ́
          </Link>
          <Link href="/app/settings" className="text-sm font-semibold text-muted hover:text-fg">
            Settings
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">{children}</main>
    </div>
  );
}

export default function RoleRouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const gameRoute = isGameRoute(pathname);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    if (!gameRoute) return;
    let alive = true;
    // Forget the previous answer: the role may have changed (e.g. on
    // /choose-role), so show the placeholder until this lookup resolves.
    setRole(null);
    getJson<{ user_type?: string }>("/api/user")
      .then((user) => {
        if (alive) setRole(user.user_type ?? "general");
      })
      .catch((err) => {
        // Signed out: let the page show its own sign-in prompt. Any other
        // failure means the role is unknown, which never grants games.
        if (alive) setRole(err instanceof AuthError ? "signedout" : "unknown");
      });
    return () => {
      alive = false;
    };
  }, [gameRoute, pathname]);

  if (!gameRoute) return <>{children}</>;

  if (role === null) {
    return (
      <BlockShell>
        <div className="h-24 animate-pulse rounded-3xl border border-line bg-surface" aria-hidden />
      </BlockShell>
    );
  }

  if (role === "signedout") return <>{children}</>;

  if (role === "unknown") {
    return (
      <BlockShell>
        <div className="rounded-3xl border border-line bg-surface p-8 text-center">
          <h1 className="text-2xl font-extrabold text-fg">We could not check your account</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Your connection may have dropped. Reload the page to try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
          >
            Try again
          </button>
        </div>
      </BlockShell>
    );
  }

  if (!canAccess(role, "games")) {
    return (
      <BlockShell>
        <div className="rounded-3xl border border-line bg-surface p-8 text-center">
          <p className="text-3xl" aria-hidden>
            📚
          </p>
          <h1 className="mt-3 text-2xl font-extrabold text-fg">
            Games are turned off for Professional accounts
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The Professional path is built for teaching, research and
            consultancy: Study, the research library, speech, orature and
            translation. If you also want the games, switch to a Student or
            General account in Settings.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/app/study"
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent"
            >
              Go to Study
            </Link>
            <Link
              href="/app/research"
              className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-fg"
            >
              Research library
            </Link>
            <Link
              href="/app/settings"
              className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-fg"
            >
              Settings
            </Link>
          </div>
        </div>
      </BlockShell>
    );
  }

  return <>{children}</>;
}
