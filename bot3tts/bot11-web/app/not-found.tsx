import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-accent text-2xl font-bold text-on-accent">
        <span className="dialect">D</span>
      </span>
      <h1 className="mt-6 text-6xl font-extrabold text-fg">404</h1>
      <p className="mt-2 max-w-sm text-muted">
        We couldn&rsquo;t find that page. It may have moved, or the link was mistyped.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-xl bg-accent px-6 py-3 font-semibold text-on-accent transition-all duration-300"
        >
          Back home
        </Link>
        <Link
          href="/app"
          className="rounded-full border border-line bg-surface px-6 py-3 font-semibold text-fg transition-all duration-300 hover:border-line-strong"
        >
          Go to games
        </Link>
      </div>
    </div>
  );
}
