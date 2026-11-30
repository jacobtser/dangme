import Link from "next/link";
import type { ReactNode } from "react";
import { errorMessage, isOffline } from "@/lib/api";
import WaitingWords from "@/components/WaitingWords";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ---------------------------------------------------------------- Button --- */

type Variant = "primary" | "secondary" | "ghost" | "gold";
type Size = "sm" | "md" | "lg";

const BASE =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-bold transition-colors duration-150 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-on-accent hover:bg-accent-strong",
  secondary:
    "border border-line bg-surface text-fg hover:border-line-strong hover:bg-elevated",
  ghost: "text-fg-muted hover:bg-elevated hover:text-fg",
  gold: "bg-gold-400 text-ink-900 hover:bg-gold-300",
};

const SIZES: Record<Size, string> = {
  sm: "h-10 px-4 text-sm sm:h-9",
  md: "h-11 px-6 text-sm",
  lg: "h-12 px-7 text-[15px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
}) {
  return (
    <button className={cn(BASE, VARIANTS[variant], SIZES[size], className)} {...props}>
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn(BASE, VARIANTS[variant], SIZES[size], className)}>
      {children}
    </Link>
  );
}

/* ---------------------------------------------------------------- Loader --- */

/**
 * The one loader used everywhere the app is actually waiting on the network
 * (AI replies, translations, audio, auth, game questions). The brand crest is
 * the loader mark: it pulses gently so waiting still feels alive without a
 * generic spinner.
 */
export function Loader({
  label,
  size = "md",
  inline = true,
  className,
}: {
  label?: string;
  size?: "xs" | "sm" | "md" | "lg";
  inline?: boolean;
  className?: string;
}) {
  // Page-sized waits get something to read instead of a spinner.
  if (!inline && size === "lg") return <WaitingWords label={label} />;
  const dimensions = {
    xs: "h-4 w-4",
    sm: "h-5 w-5",
    md: "h-7 w-7",
    lg: "h-12 w-12",
  };
  const mark = (
    <span
      role="status"
      aria-label={label || "Working"}
      className={cn("relative inline-grid shrink-0 place-items-center", dimensions[size], className)}
    >
      <span className="absolute inset-0 animate-ping rounded-full bg-accent/20" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-96.png"
        alt=""
        className="relative h-full w-full rounded-full object-contain drop-shadow-sm"
      />
    </span>
  );
  if (!label) return mark;
  return (
    <span
      className={cn(
        inline ? "inline-flex items-center gap-2" : "flex flex-col items-center gap-3",
        inline ? "text-current" : "text-muted",
      )}
    >
      {mark}
      <span className={inline ? "text-current" : "text-sm"}>{label}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ Card --- */

export function Card({
  className,
  children,
  hover = false,
  as: As = "div",
}: {
  className?: string;
  children: ReactNode;
  hover?: boolean;
  as?: "div" | "section" | "article";
}) {
  return (
    <As
      className={cn(
        "rounded-2xl border border-line bg-surface",
        hover && "transition-colors duration-150 hover:border-line-strong",
        className,
      )}
    >
      {children}
    </As>
  );
}

/* ----------------------------------------------------------------- Badge --- */

type Tone = "neutral" | "accent" | "success" | "gold" | "danger";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const tones: Record<Tone, string> = {
    neutral: "border-line bg-elevated text-muted",
    accent: "border-clay-300 bg-clay-100 text-clay-700 dark:border-clay-700 dark:bg-clay-900/50 dark:text-clay-200",
    success:
      "border-kente-500/30 bg-kente-500/10 text-kente-600 dark:text-kente-400",
    gold: "border-gold-400/40 bg-gold-100 text-gold-600 dark:bg-gold-500/15 dark:text-gold-300",
    danger: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-bold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------- IconTile --- */

export function IconTile({
  children,
  className,
  size = "md",
}: {
  children: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "h-9 w-9 rounded-xl text-lg",
    md: "h-12 w-12 rounded-2xl text-2xl",
    lg: "h-14 w-14 rounded-2xl text-3xl",
  };
  return (
    <span
      className={cn(
        "grid place-items-center rounded-xl bg-accent-soft text-accent",
        sizes[size],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------------------------------------------------- SectionTitle --- */

/** `eyebrow` is accepted for old callers but not shown: the heading says it. */
export function SectionTitle({
  title,
  body,
  align = "center",
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div
      className={cn(
        align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl",
        className,
      )}
    >
      <h2 className="text-2xl font-bold text-fg md:text-3xl">{title}</h2>
      {body && <p className="mt-3 text-muted">{body}</p>}
    </div>
  );
}

/* ------------------------------------------------------------ EmptyState --- */

/** `icon` is accepted for old callers but not shown: the title carries the message. */
export function EmptyState({
  title,
  body,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <h3 className="text-lg font-bold text-fg">{title}</h3>
      {body && <p className="mt-2 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* ----------------------------------------------------------- ErrorCard --- */

/**
 * Failure state shared by the games and the leaderboard. It shows the real
 * reason a load failed — e.g. "the app server isn't running" — instead of a
 * bare "Try again" button that just loops when the backend is down.
 */
export function ErrorCard({
  error,
  onRetry,
  title = "Could not load a question",
}: {
  error?: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const offline = isOffline(error);
  return (
    <div className="flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-10 text-center">
      <h3 className="text-lg font-bold text-fg">
        {offline ? "The app could not reach its server" : title}
      </h3>
      <p className="mt-2 max-w-sm text-sm text-muted">
        {errorMessage(error, "Something went wrong. Please try again in a moment.")}
      </p>
      {onRetry && (
        <div className="mt-6">
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
