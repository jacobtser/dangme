"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getCsrf, postJsonRaw } from "@/lib/api";
import ThemeToggle from "@/components/theme";
import { Reveal } from "@/components/motion";
import { IconTile, Loader } from "@/components/ui";

type ResetResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  code?: string;
};

export default function ResetPasswordPage() {
  const params = useParams<{ token?: string | string[] }>();
  const token = Array.isArray(params?.token) ? params.token[0] : params?.token || "";

  const [csrf, setCsrf] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    getCsrf()
      .then(setCsrf)
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") || "");
    const confirmPassword = String(form.get("confirm_password") || "");

    try {
      const res = await postJsonRaw<ResetResult>("/bot11/api/reset-password", {
        token,
        password,
        confirm_password: confirmPassword,
      });
      if (res.ok) {
        setDone(true);
        return;
      }
      setError(
        res.error ||
          "Could not reset your password. The link may have expired — request a new one.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reset your password. Please try again.",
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
            <IconTile className="mx-auto">{done ? "✅" : "🛡️"}</IconTile>
            <div className="space-y-1">
              <h1 className="text-2xl font-black tracking-tight text-fg sm:text-3xl">
                {done ? "Password updated" : "Choose a new password"}
              </h1>
              <p className="text-sm leading-relaxed text-muted">
                {done
                  ? "Your password has been changed. You can now sign in with it."
                  : "Enter a new password for your account. It must be at least 8 characters."}
              </p>
            </div>
          </div>

          {!done && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input type="hidden" name="csrf_token" value={csrf} />
              {(!token || error) && (
                <div
                  role="alert"
                  className="rounded-2xl border border-danger-500/30 bg-danger-500/10 px-4 py-3 text-sm font-medium text-danger-500"
                >
                  {error ||
                    "This reset link is missing its token. Please request a new one."}
                </div>
              )}
              <div className="space-y-2">
                <label
                  htmlFor="new-password"
                  className="text-xs font-semibold uppercase tracking-wide text-muted"
                >
                  New password
                </label>
                <input
                  id="new-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  placeholder="••••••••"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="confirm-new-password"
                  className="text-xs font-semibold uppercase tracking-wide text-muted"
                >
                  Confirm new password
                </label>
                <input
                  id="confirm-new-password"
                  name="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-fg shadow-sm transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !token}
                className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-clay-500 to-clay-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-clay-600/20 transition hover:from-clay-600 hover:to-clay-700 focus:outline-none focus:ring-2 focus:ring-clay-500/30 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <span className="relative z-10">
                  {busy ? (
                    <Loader
                      size="sm"
                      label="Updating password…"
                      className="!border-white/35 !border-t-white"
                    />
                  ) : (
                    "Update password"
                  )}
                </span>
                <span className="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-500 group-hover:translate-x-0" />
              </button>
            </form>
          )}

          {done ? (
            <Link
              href="/login?reset=1"
              className="inline-flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-kente-500 to-kente-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-kente-600/20 transition hover:from-kente-600 hover:to-kente-700"
            >
              Sign in
            </Link>
          ) : (
            <p className="text-center text-xs text-muted">
              The link expired?{" "}
              <Link
                href="/forgot-password"
                className="font-semibold text-accent transition hover:text-accent/80"
              >
                Request a new one
              </Link>
            </p>
          )}
        </div>
      </Reveal>
    </div>
  );
}
