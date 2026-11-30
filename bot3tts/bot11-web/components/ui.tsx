import Link from "next/link";
import type { ReactNode } from "react";
import { errorMessage, isOffline } from "@/lib/api";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ---------------------------------------------------------------- Button --- */

type Variant = "primary" | "secondary" | "ghost" | "gold";
type Size = "sm" | "md" | "lg";

const BASE =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-all duration-300 ease-[var(--ease-premium)] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-gradient-to-br from-clay-500 to-clay-700 text-white shadow-[var(--shadow-glow)] hover:-translate-y-0.5",
  secondary:
    "border border-line bg-surface text-fg hover:border-line-strong hover:bg-elevated",
  ghost: "text-fg-muted hover:bg-elevated hover:text-fg",
  gold: "bg-gradient-to-br from-gold-400 to-gold-600 text-ink-900 shadow-[var(--shadow-glow-gold)] hover:-translate-y-0.5",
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
  const dimensions = {
    xs: "h-4 w-4",
    sm: "h-5 w-5",
    md: "h-7 w-7",
    lg: "h-24 w-24",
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
        src="/logo-256.png"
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
        "rounded-3xl border border-line bg-surface shadow-[var(--shadow-soft)]",
        hover &&
          "transition-all duration-300 ease-[var(--ease-premium)] hover:-translate-y-1 hover:border-line-strong hover:shadow-[var(--shadow-card)]",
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
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider",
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
        "grid place-items-center border border-line bg-elevated",
        sizes[size],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------------------------------------------------- SectionTitle --- */

export function SectionTitle({
  eyebrow,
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
      {eyebrow && (
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-accent">
          {eyebrow}
        </p>
      )}
      <h2 className="text-3xl font-bold text-fg md:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-muted">{body}</p>}
    </div>
  );
}

/* ------------------------------------------------------------ EmptyState --- */

export function EmptyState({
  icon,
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
        "flex flex-col items-center rounded-3xl border border-dashed border-line-strong bg-elevated/60 px-8 py-14 text-center",
        className,
      )}
    >
      {icon && (
        <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-surface text-3xl text-accent shadow-[var(--shadow-soft)]">
          {icon}
        </span>
      )}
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
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-line-strong bg-elevated/60 px-8 py-14 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-surface text-3xl shadow-[var(--shadow-soft)]">
        {offline ? "🔌" : "⚠️"}
      </span>
      <h3 className="text-lg font-bold text-fg">
        {offline ? "The app server isn't running" : title}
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
