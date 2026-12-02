"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { forgetPersonalWork, getCsrf, postJsonRaw } from "@/lib/api";
import ThemeToggle from "@/components/theme";
import { Reveal } from "@/components/motion";
import { Loader, cn } from "@/components/ui";
import { SYSTEM_NAME } from "@/lib/brand";
import { ROLES, type UserRole } from "@/lib/roles";

const CHIPS = ["Learning and games", "Research library", "Community"];

type AuthResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  redirect?: string;
  code?: string;
  can_resend?: boolean;
  requires_confirmation?: boolean;
  email_sent?: boolean;
  email?: string;
  username?: string;
};

type PendingConfirmation = {
  username: string;
  email: string;
  emailSent: boolean;
};

export default function LoginPage() {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [csrf, setCsrf] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loginUsername, setLoginUsername] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  const [role, setRole] = useState<UserRole>("student");

  useEffect(() => {
    // A new sign-in starts clean: no translations left by someone else.
    forgetPersonalWork();
  }, []);

  useEffect(() => {
    getCsrf()
      .then(setCsrf)
      .catch(() => {});
    const params = new URLSearchParams(window.location.search);
    if (params.get("register")) setTab("register");

    const confirmed = params.get("confirmed");
    const username = params.get("username") || "";
    if (username) setLoginUsername(username);

    if (confirmed === "1") {
      setTab("login");
      setNotice("Your email is confirmed. Sign in to continue.");
    } else if (confirmed === "0") {
      setError(
        "That confirmation link is invalid or has expired. Sign in to request a new one, or create a new account.",
      );
    }

    if (params.get("reset") === "1") {
      setTab("login");
      setNotice("Your password was updated. Sign in with your new password.");
    }
  }, []);

  function readable(res: AuthResult, fallback: string): string {
    if (res.error === "backend_offline")
      return res.message || "The server is offline. Please start it and try again.";
    return res.error || res.message || fallback;
  }

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const username = String(form.get("username") || "");
    const password = String(form.get("password") || "");

    try {
      const res = await postJsonRaw<AuthResult>("/bot11/api/login", {
        username,
        password,
      });
      if (res.ok && res.redirect) {
        window.location.href = res.redirect;
        return;
      }
      if (res.code === "email_unconfirmed") {
        setPending({
          username,
          email: res.email || "",
          emailSent: true,
        });
        return;
      }
      setError(readable(res, "Could not sign you in. Please try again."));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not sign you in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!agreed) {
      setError("Please read and accept the Terms & Conditions before creating your account.");
      return;
    }
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const names = String(form.get("names") || "");
    const username = String(form.get("username") || "");
    const email = String(form.get("email") || "");
    const password = String(form.get("password") || "");
    const confirmPassword = String(form.get("confirm_password") || "");

    try {
      const res = await postJsonRaw<AuthResult>("/bot11/api/register", {
        names,
        username,
        email,
        password,
        confirm_password: confirmPassword,
        accepted_terms: true,
        user_type: role,
      });
      if (res.ok) {
        setTab("login");
        setLoginUsername(username);
        setResendNotice("");
        setPending({
          username: res.username || username,
          email: res.email || email,
          emailSent: res.email_sent !== false,
        });
        setNotice(
          res.message ||
            "Account created. Check your inbox for the confirmation link, then sign in.",
        );
        return;
      }
      setError(readable(res, "Could not create your account. Please try again."));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create your account. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    // The displayed email address is masked on purpose. Prefer the username
    // (always present, never masked) so the lookup can actually match; fall
    // back to the typed username or email only if neither is available.
    const identifier = pending?.username || loginUsername || pending?.email || "";
    if (!identifier) {
      setError("Enter your username or email first, then request a new link.");
      return;
    }
    setResendBusy(true);
    setResendNotice("");
    setError("");
    try {
      const res = await postJsonRaw<AuthResult>("/bot11/api/resend-confirmation", {
        identifier,
      });
      if (res.ok) {
        setResendNotice(
          res.message ||
            "If that account is waiting for confirmation, a new link is on its way.",
        );
        setPending((current) =>
          current ? { ...current, emailSent: true } : current,
        );
        return;
      }
      setError(readable(res, "Could not send the confirmation email. Please try again."));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send the confirmation email. Please try again.",
      );
    } finally {
      setResendBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-dvh md:grid-cols-2">
      {/* theme toggle, floating */}
      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      {/* On phones the brand panel is hidden, so keep a way home visible. */}
      <Link
        href="/"
        className="absolute left-4 top-4 z-10 inline-flex items-center gap-2 rounded-full border border-line bg-surface/85 px-3 py-1.5 text-sm font-semibold text-fg backdrop-blur md:hidden"
      >
        <span className="dialect text-base text-accent">D</span>
        
      </Link>

      {/* brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-clay-700 p-6 text-white sm:p-10 md:flex">
        <div className="relative flex flex-col gap-8">
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-2.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-sm transition hover:bg-white/15"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-kente-400" />
            <span className="dialect text-sm">{SYSTEM_NAME}</span>
          </Link>
          <div className="space-y-4">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
              Dangme language and culture,{" "}
              <span className="text-kente-300">in one platform</span>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
              Preservation, learning, research, consultancy and community —
              translation, speech, stories, structured study and games.
            </p>
          </div>
        </div>
        <div className="relative flex flex-wrap gap-2">
          {CHIPS.map((chip) => (
            <span
              key={chip}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-sm sm:text-sm"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-kente-400" />
              {chip}
            </span>
          ))}
        </div>
        <div className="pointer-events-none absolute -right-40 -top-40 h-80 w-80 rounded-full bg-kente-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-clay-400/20 blur-3xl" />
      </aside>

      {/* form panel */}
      <main className="relative flex items-center justify-center px-5 py-14 sm:px-6">
        <Reveal className="w-full max-w-sm space-y-6">
          <div className="space-y-2 text-center">
            <h2 className="text-2xl font-black tracking-tight text-fg sm:text-3xl">
              {tab === "login" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              {tab === "login"
                ? "Sign in to continue learning Dangme."
                : "Create an account to start learning Dangme."}
            </p>
          </div>

          {pending && (
            <div className="rounded-3xl border border-kente-500/30 bg-kente-500/10 p-4 text-left">
              <div className="flex gap-3">
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-surface text-xl"
                  aria-hidden
                >
                  ✉️
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-fg">Check your inbox</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {pending.email ? (
                      <>
                        We sent a confirmation link to{" "}
                        <span className="font-semibold text-fg">{pending.email}</span>.
                      </>
                    ) : (
                      "We sent a confirmation link to your email address."
                    )}{" "}
                    Open it to activate your account, then sign in here. If you
                    don&apos;t see it, check your spam folder.
                  </p>
                  {!pending.emailSent && (
                    <p className="mt-2 text-xs font-semibold text-danger-500">
                      The email could not be sent. Try resending it below.
                    </p>
                  )}
                  {resendNotice && (
                    <p role="status" className="mt-2 text-xs font-semibold text-kente-600 dark:text-kente-400">
                      {resendNotice}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleResend()}
                      disabled={resendBusy}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-fg transition hover:border-accent hover:text-accent disabled:opacity-60"
                    >
                      {resendBusy ? (
                        <Loader size="xs" label="Sending…" />
                      ) : (
                        "Resend confirmation email"
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPending(null);
                        setNotice("");
                        setError("");
                      }}
                      className="rounded-full px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:text-fg"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface/80 p-1 shadow-sm backdrop-blur-sm">
            {(["login", "register"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setError("");
                  setNotice("");
                  setPending(null);
                  setResendNotice("");
                }}
                className={cn(
                  "rounded-xl px-3 py-2 text-sm font-semibold transition-all",
                  tab === t
                    ? "bg-elevated text-fg shadow-sm ring-1 ring-line/60"
                    : "text-muted hover:text-fg",
                )}
              >
                {t === "login" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          {/* login form */}
          {tab === "login" && (
            <form
              onSubmit={handleLogin}
              action="/auth/login"
              method="post"
              className="space-y-4"
            >
              <input type="hidden" name="csrf_token" value={csrf} />
              {error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-danger-500/30 bg-danger-500/10 px-4 py-3 text-sm font-medium text-danger-500"
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  role="status"
                  className="rounded-2xl border border-kente-500/30 bg-kente-500/10 px-4 py-3 text-sm font-medium text-kente-500"
                >
                  {notice}
                </div>
              )}
              <div className="space-y-2">
                <label
                  htmlFor="login-username"
                  className="text-xs font-semibold text-muted"
                >
                  Username
                </label>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  placeholder="yourusername"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="login-password"
                  className="flex items-center justify-between text-xs font-semibold text-muted"
                >
                  <span>Password</span>
                  <Link
                    href="/forgot-password"
                    className="text-[10px] font-semibold text-accent transition hover:text-accent/80 sm:text-xs"
                  >
                    Forgot password?
                  </Link>
                </label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-on-accent transition hover:from-clay-600 hover:to-clay-700 focus:outline-none focus:ring-2 focus:ring-clay-500/30 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <span className="relative z-10">
                  {busy ? (
                    <Loader
                      size="sm"
                      label="Signing in…"
                      className="!border-white/35 !border-t-white"
                    />
                  ) : (
                    "Sign in"
                  )}
                </span>
                <span className="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-500 group-hover:translate-x-0" />
              </button>
              <p className="text-center text-xs text-muted">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError("");
                    setNotice("");
                  }}
                  className="font-semibold text-accent transition hover:text-accent/80"
                >
                  Sign up
                </button>
              </p>
            </form>
          )}

          {/* register form */}
          {tab === "register" && (
            <form
              onSubmit={handleRegister}
              action="/auth/register"
              method="post"
              className="space-y-4"
            >
              <input type="hidden" name="csrf_token" value={csrf} />
              {error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-danger-500/30 bg-danger-500/10 px-4 py-3 text-sm font-medium text-danger-500"
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  role="status"
                  className="rounded-2xl border border-kente-500/30 bg-kente-500/10 px-4 py-3 text-sm font-medium text-kente-500"
                >
                  {notice}
                </div>
              )}
              <div className="space-y-2">
                <label
                  htmlFor="reg-names"
                  className="text-xs font-semibold text-muted"
                >
                  Full name
                </label>
                <input
                  id="reg-names"
                  name="names"
                  type="text"
                  autoComplete="name"
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  placeholder="e.g. Kofi Mensah"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="reg-username"
                  className="text-xs font-semibold text-muted"
                >
                  Username
                </label>
                <input
                  id="reg-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  placeholder="yourusername"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="reg-email"
                  className="text-xs font-semibold text-muted"
                >
                  Email
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  placeholder="you@example.com"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="reg-password"
                    className="text-xs font-semibold text-muted"
                  >
                    Password
                  </label>
                  <input
                    id="reg-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    placeholder="••••••••"
                    minLength={8}
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="reg-confirm"
                    className="text-xs font-semibold text-muted"
                  >
                    Confirm
                  </label>
                  <input
                    id="reg-confirm"
                    name="confirm_password"
                    type="password"
                    autoComplete="new-password"
                    required
                    className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    placeholder="••••••••"
                    minLength={8}
                  />
                </div>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-muted">
                  How will you use the platform?
                </legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {ROLES.map((entry) => {
                    const active = role === entry.id;
                    return (
                      <label
                        key={entry.id}
                        className={cn(
                          "cursor-pointer rounded-2xl border px-3 py-2.5 text-left transition-colors",
                          active
                            ? "border-accent bg-accent/10"
                            : "border-line bg-surface hover:border-line-strong",
                        )}
                      >
                        <input
                          type="radio"
                          name="user_type"
                          value={entry.id}
                          checked={active}
                          onChange={() => setRole(entry.id)}
                          className="sr-only"
                        />
                        <span className="block text-sm font-bold text-fg">{entry.label}</span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                          {entry.short}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-[11px] leading-relaxed text-subtle">
                  Student includes the student community. Professional includes
                  the research library and turns games off. You can change this later.
                </p>
              </fieldset>
              <label className="flex items-start gap-3 rounded-2xl border border-line bg-elevated/50 p-3.5 text-left">
                <input
                  type="checkbox"
                  name="terms"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-clay-600"
                  required
                />
                <span className="text-xs leading-relaxed text-muted">
                  I have read and agree to the{" "}
                  <Link
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-accent hover:underline"
                  >
                    Terms &amp; Conditions
                  </Link>{" "}
                  and the{" "}
                  <Link
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-accent hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  , including how my data is handled.
                </span>
              </label>
              <button
                type="submit"
                disabled={busy || !agreed}
                className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-kente-500 px-4 py-3 text-sm font-semibold text-white transition hover:from-kente-600 hover:to-kente-700 focus:outline-none focus:ring-2 focus:ring-kente-500/30 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <span className="relative z-10">
                  {busy ? (
                    <Loader
                      size="sm"
                      label="Creating account…"
                      className="!border-white/35 !border-t-white"
                    />
                  ) : (
                    "Create account"
                  )}
                </span>
                <span className="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-500 group-hover:translate-x-0" />
              </button>
              <p className="text-center text-xs text-muted">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setError("");
                    setNotice("");
                  }}
                  className="font-semibold text-accent transition hover:text-accent/80"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          <p className="text-center text-[10px] leading-relaxed text-muted/80 sm:text-xs">
            By continuing, you agree to our{" "}
            <Link href="/terms" className="font-semibold text-accent hover:underline">
              Terms &amp; Conditions
            </Link>{" "}
            and privacy policy. Built for learning Dangme, English and more.
          </p>
        </Reveal>
      </main>
    </div>
  );
}
