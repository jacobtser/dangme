"use client";

/**
 * Role chooser shown after sign-in when an account has not chosen yet, and
 * available again from Settings. The choice controls which modules appear.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthError, chooseRole, currentUser, errorMessage } from "@/lib/api";
import { ROLES, type UserRole } from "@/lib/roles";
import { SYSTEM_NAME } from "@/lib/brand";
import { Loader, cn } from "@/components/ui";
import { Reveal } from "@/components/motion";
import ThemeToggle from "@/components/theme";

export default function ChooseRolePage() {
  const router = useRouter();
  const [selected, setSelected] = useState<UserRole | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    currentUser()
      .then((user) => {
        if (user.user_type) setSelected(user.user_type);
      })
      .catch((err) => {
        if (err instanceof AuthError) router.replace("/login");
        else setError(errorMessage(err));
      })
      .finally(() => setChecking(false));
  }, [router]);

  async function submit() {
    if (!selected) {
      setError("Choose Student, General or Professional to continue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await chooseRole(selected);
      router.push(selected === "professional" ? "/app/study" : "/app");
    } catch (err) {
      if (err instanceof AuthError) router.replace("/login");
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <Reveal>
          <Link href="/" className="dialect text-xl font-semibold text-fg">
            {SYSTEM_NAME}
          </Link>
          <p className="mt-8 text-xs font-bold text-accent">Your learning path</p>
          <h1 className="mt-2 text-3xl font-extrabold text-fg sm:text-4xl">
            How will you use the platform?
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            This sets the modules you see first. You can change it later in
            Settings. Student accounts include the student community; General and
            Professional accounts do not.
          </p>
        </Reveal>

        {checking ? (
          <div className="mt-10 flex justify-center">
            <Loader label="Loading your account…" />
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {ROLES.map((role) => {
                const active = selected === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelected(role.id)}
                    className={cn(
                      "rounded-3xl border bg-surface p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]",
                      active ? "border-accent ring-2 ring-accent/20" : "border-line",
                    )}
                  >
                    <p className="text-lg font-bold text-fg">{role.label}</p>
                    <p className="mt-1 text-xs font-semibold text-accent">{role.short}</p>
                    <p className="mt-3 text-sm leading-relaxed text-muted">{role.description}</p>
                    <ul className="mt-4 space-y-1.5">
                      {role.highlights.map((item) => (
                        <li key={item} className="flex gap-2 text-xs text-fg">
                          <span aria-hidden className="text-kente-600">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                    <span
                      className={cn(
                        "mt-5 inline-flex rounded-full border px-3 py-1 text-xs font-bold",
                        active
                          ? "border-accent bg-accent text-on-accent"
                          : "border-line bg-elevated text-muted",
                      )}
                    >
                      {active ? "Selected" : "Choose"}
                    </span>
                  </button>
                );
              })}
            </div>

            {error ? (
              <p role="alert" className="mt-5 rounded-2xl border border-danger-500/30 bg-danger-500/10 p-3 text-sm font-semibold text-danger-500">
                {error}
              </p>
            ) : null}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void submit()}
                disabled={busy || !selected}
                className="inline-flex items-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Saving…" : "Continue"}
              </button>
              <Link href="/app" className="text-sm font-semibold text-muted hover:text-fg">
                Decide later
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
