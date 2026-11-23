import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Card, IconTile, LinkButton, Loader } from "@/components/ui";

export default function GameShell({
  title,
  subtitle,
  emoji,
  children,
}: {
  title: string;
  subtitle?: string;
  emoji?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-6 flex items-start gap-4">
          {emoji && <IconTile size="lg">{emoji}</IconTile>}
          <div className="min-w-0">
            <Link
              href="/app"
              className="inline-flex items-center gap-1 text-sm font-semibold text-muted transition-colors hover:text-accent"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m0 0 6-6m-6 6 6 6" /></svg>
              All activities
            </Link>
            <h1 className="mt-1 text-3xl font-extrabold text-fg">{title}</h1>
            {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

export function SignInPrompt({ message = "Sign in to play." }: { message?: string }) {
  return (
    <Card className="p-10 text-center">
      <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-elevated text-2xl">
        🔒
      </span>
      <p className="text-muted">{message}</p>
      <div className="mt-5 flex justify-center">
        <LinkButton href="/login">Sign in</LinkButton>
      </div>
    </Card>
  );
}

export function ScoreBar({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-line bg-surface px-5 py-3 text-sm shadow-[var(--shadow-soft)]">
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
