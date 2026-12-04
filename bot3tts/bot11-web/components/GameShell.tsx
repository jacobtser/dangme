"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import { Card, LinkButton, Loader } from "@/components/ui";
import { subjectOfHref } from "@/lib/games";
import { tutorialForPath } from "@/lib/gameTutorials";

/** `emoji` is accepted for old callers but no longer drawn. */
export default function GameShell({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: string;
  emoji?: string;
  back?: { href: string; label: string } | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [showHelp, setShowHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const subject = subjectOfHref(pathname || "");
  const tutorial = tutorialForPath(pathname || "");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }
  const resolvedBack =
    back !== undefined
      ? back
      : subject
        ? { href: `/app/subjects/${subject.key}`, label: subject.title }
        : { href: "/app", label: "Games" };

  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-6">
          {resolvedBack ? (
            <Link
              href={resolvedBack.href}
              className="inline-flex items-center gap-1 text-sm font-bold text-accent hover:underline"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg>
              {resolvedBack.label}
            </Link>
          ) : null}
          <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold text-fg">{title}</h1>
              {subtitle && <p className="mt-1 max-w-2xl text-muted">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void copyLink()}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold text-fg hover:border-accent hover:text-accent"
                aria-label="Copy practice link"
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold text-fg hover:border-accent hover:text-accent"
                aria-expanded={showHelp}
              >
                <span aria-hidden>?</span> How to play
              </button>
            </div>
          </div>
          {showHelp && (
            <div className="mt-4 rounded-2xl border border-line bg-elevated/60 p-4 text-sm">
              <p className="font-semibold text-fg">Quick guide</p>
              <p className="mt-1 leading-relaxed text-muted">{tutorial.how}</p>
              <div className="mt-3">
                <p className="text-xs font-bold uppercase tracking-wide text-subtle">Study first</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {tutorial.study.map((s) => (
                    <Link key={s.href} href={s.href} className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-accent hover:border-accent">
                      {s.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        {children}
      </main>
    </div>
  );
}

export function SignInPrompt({ message = "Sign in to play." }: { message?: string }) {
  return (
    <Card className="p-8 text-center">
      <p className="text-fg">{message}</p>
      <div className="mt-5 flex justify-center">
        <LinkButton href="/login">Sign in</LinkButton>
      </div>
    </Card>
  );
}

export function ScoreBar({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-line bg-surface px-5 py-3 text-sm">
      {items.map((it, i) => (
        <span key={i} className="text-muted">
          {it.label} <span className="ml-1 font-bold text-fg">{it.value}</span>
        </span>
      ))}
    </div>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-muted">
      <Loader label={label} size="lg" inline={false} />
    </div>
  );
}
