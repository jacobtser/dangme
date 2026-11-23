"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCsrf, postJsonRaw } from "@/lib/api";
import ThemeToggle from "@/components/theme";
import { Reveal } from "@/components/motion";
import { IconTile, Loader } from "@/components/ui";

type AuthResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  redirect?: string;
};

export default function ForgotPasswordPage() {
  const [csrf, setCsrf] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    getCsrf()
      .then(setCsrf)
      .catch(() => {});
  }, []);

  function readable(res: AuthResult, fallback: string): string {
    if (res.error === "backend_offline")
      return res.message || "The server is offline. Please start it and try again.";
    return res.error || res.message || fallback;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "");

    try {
      const res = await postJsonRaw<AuthResult>("/bot11/api/forgot-password", {
        email,
      });
      if (res.ok) {
        setNotice(
          res.message ||
            "If that email is registered, a reset link is on its way.",
        );
        return;
      }
      setError(readable(res, "Could not send the reset email. Please try again."));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send the reset email. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center px-5 py-14 sm:px-6">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <Reveal className="w-full max-w-sm">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-accent"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5m0 0 6-6m-6 6 6 6" />
          </svg>
          Back to sign in
        </Link>

        <div className="mt-8 space-y-6">
          <div className="space-y-3 text-center">
            <IconTile className="mx-auto">🛡️</IconTile>
            <div className="space-y-1">
              <h1 className="text-2xl font-black tracking-tight text-fg sm:text-3xl">
                Reset your password
              </h1>
              <p className="text-sm leading-relaxed text-muted">
                Enter your email and we&apos;ll send you a link to reset your
                password.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            action="/auth/forgot-password"
            method="post"
            className="mt-6 space-y-4"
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
                htmlFor="email"
                className="text-xs font-semibold uppercase tracking-wide text-muted"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                placeholder="you@example.com"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-clay-500 to-clay-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-clay-600/20 transition hover:from-clay-600 hover:to-clay-700 focus:outline-none focus:ring-2 focus:ring-clay-500/30 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <span className="relative z-10">
                {busy ? (
                  <Loader
                    size="sm"
                    label="Sending reset link…"
                    className="!border-white/35 !border-t-white"
                  />
                ) : (
                  "Send reset link"
                )}
              </span>
              <span className="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-500 group-hover:translate-x-0" />
            </button>
          </form>

          <p className="text-center text-xs text-muted">
            Remembered your password?{" "}
            <Link
              href="/login"
              className="font-semibold text-accent transition hover:text-accent/80"
            >
              Sign in
            </Link>
          </p>
        </div>
      </Reveal>
    </div>
  );
}
