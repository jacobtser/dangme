import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Card, LinkButton, Loader } from "@/components/ui";

/** `emoji` is accepted for old callers but no longer drawn. */
export default function GameShell({
  title,
  subtitle,
  back = { href: "/app", label: "Games" },
  children,
}: {
  title: string;
  subtitle?: string;
  emoji?: string;
  back?: { href: string; label: string } | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-6">
          {back ? (
            <Link
              href={back.href}
              className="inline-flex items-center gap-1 text-sm font-bold text-accent hover:underline"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg>
              {back.label}
            </Link>
          ) : null}
          <h1 className="mt-1 text-3xl font-bold text-fg">{title}</h1>
          {subtitle && <p className="mt-1 max-w-2xl text-muted">{subtitle}</p>}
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
