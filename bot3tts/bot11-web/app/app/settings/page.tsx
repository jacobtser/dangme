"use client";

/**
 * Settings: dialect, sound, offline data, downloads and account.
 *
 * Everything a learner needs to tune the platform lives on one page, grouped
 * by what it changes. The dialect choice is saved on the profile and locally;
 * the equaliser stays on the device because it describes the headphones or
 * speaker being used, not the person.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import Equalizer from "@/components/Equalizer";
import OfflineStudyCard from "@/components/OfflineStudyCard";
import { Badge, Card, Loader, cn } from "@/components/ui";
import { AuthError, currentUser, errorMessage, getProfile, saveProfile } from "@/lib/api";
import { DIALECTS, dialectLabel } from "@/lib/dialects";
import { readPreferences, updatePreferences } from "@/lib/preferences";
import { roleInfo } from "@/lib/roles";
import type { CurrentUser } from "@/lib/api";

const input =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg outline-none transition focus:border-accent";

const DOWNLOADS = [
  {
    title: "Dangme keyboard for Android",
    body: "Install the Dangme keyboard so ɛ, ɔ and tone marks are always available.",
    href: "/download",
    action: "Keyboard downloads",
  },
  {
    title: "How to install",
    body: "Step-by-step Android and iPhone/iPad instructions, including the unsigned iOS build.",
    href: "/tutorial#keyboard",
    action: "Open the tutorial",
  },
  {
    title: "Study offline",
    body: "Keep the Study lists, pronunciations and picture library inside the app.",
    href: "#offline",
    action: "Set up offline data",
  },
];

export default function SettingsPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialect, setDialect] = useState("");
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [savingDialect, setSavingDialect] = useState(false);
  const [hasDangmeKb, setHasDangmeKb] = useState(false);

  useEffect(() => {
    const local = readPreferences();
    setDialect(local.dialect);
    try { setHasDangmeKb(localStorage.getItem("kwenoki_has_dangme_keyboard") === "1"); } catch {}
    Promise.all([currentUser(), getProfile().catch(() => null)])
      .then(([me, profile]) => {
        setUser(me);
        // The account is the source of truth once it loads, including an
        // explicitly cleared dialect; the device value is only a fallback.
        const fromServer = profile?.profile ? profile.profile.dialect ?? "" : me.dialect;
        if (typeof fromServer === "string") {
          setDialect(fromServer);
          if (fromServer !== local.dialect) updatePreferences({ dialect: fromServer });
        }
      })
      .catch((err) => {
        setStatus({ tone: "error", text: errorMessage(err) });
      })
      .finally(() => setLoading(false));
  }, []);

  async function changeDialect(next: string) {
    setDialect(next);
    updatePreferences({ dialect: next });
    setSavingDialect(true);
    setStatus(null);
    try {
      const saved = await saveProfile({ dialect: next });
      setUser(saved.profile);
      setStatus({ tone: "ok", text: "Preferred dialect saved." });
    } catch (err) {
      if (err instanceof AuthError) {
        setStatus({ tone: "error", text: "Your session expired — please sign in again." });
      } else {
        setStatus({ tone: "error", text: errorMessage(err, "The dialect is saved on this device, but the profile could not be updated.") });
      }
    } finally {
      setSavingDialect(false);
    }
  }

  const role = roleInfo(user?.user_type);
  const chosen = DIALECTS.find((entry) => entry.id === dialect) ?? null;

  return (
    <div className="min-h-dvh">
      <SiteNav active="settings" />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-extrabold text-fg sm:text-4xl">Settings</h1>
        <p className="mt-2 text-muted">
          Tune the platform to your dialect, your ears and your connection.
        </p>

        {loading ? (
          <div className="mt-10 flex justify-center">
            <Loader label="Loading settings…" />
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {/* Dialect -------------------------------------------------- */}
            <Card className="p-5 sm:p-6" >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-fg">Your Dangme dialect</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Choose the variety you speak most comfortably. Translations
                    keep the model&apos;s best-scored answer, and you can mark the
                    wording that sounds like home in the alternatives.
                  </p>
                </div>
                {chosen ? <Badge tone="accent">{chosen.label}</Badge> : <Badge>Not set</Badge>}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1.2fr]">
                <label className="block">
                  <span className="text-xs font-bold text-muted">Dialect</span>
                  <select
                    value={dialect}
                    onChange={(event) => void changeDialect(event.target.value)}
                    className={`${input} mt-1`}
                    disabled={savingDialect}
                  >
                    <option value="">Choose your dialect…</option>
                    {DIALECTS.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs text-subtle">
                    {savingDialect ? "Saving…" : "Seven Dangme-speaking areas."}
                  </span>
                </label>
                <div className="rounded-2xl border border-line bg-elevated/60 p-4">
                  <p className="text-sm font-semibold text-fg">
                    {chosen ? chosen.area : "Not chosen yet"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {chosen
                      ? chosen.note
                      : "Pick a dialect to tag the translation alternatives that match the way you speak."}
                  </p>
                  <Link
                    href="/translate"
                    className="mt-3 inline-flex text-xs font-bold text-accent hover:underline"
                  >
                    Open the translator →
                  </Link>
                </div>
              </div>
            </Card>

            {/* Audio ---------------------------------------------------- */}
            <Card className="p-5 sm:p-6" >
              <div id="audio" className="scroll-mt-24">
                <h2 className="text-lg font-bold text-fg">Audio and headset</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Speech, orature and games share one equaliser. Use a headset
                  where you can: Dangme tone and vowel length are easier to hear.
                </p>
                <div className="mt-4">
                  <Equalizer />
                </div>
              </div>
            </Card>

            {/* Offline -------------------------------------------------- */}
            <Card className="p-5 sm:p-6">
              <div id="offline" className="scroll-mt-24">
                <h2 className="text-lg font-bold text-fg">Offline data</h2>
                <p className="mb-4 mt-1 text-sm leading-relaxed text-muted">
                  Save the Study library to this device before travelling or
                  when your connection is unreliable.
                </p>
                <OfflineStudyCard />
              </div>
            </Card>

            {/* Downloads ------------------------------------------------ */}
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-bold text-fg">Downloads and keyboard</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                The Dangme keyboard and the offline Study copy are separate: the
                keyboard helps you type, the offline copy helps you study.
              </p>
              <div className="mt-4 space-y-3">
                {DOWNLOADS.map((item) => (
                  <div
                    key={item.title}
                    className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-fg">{item.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
                    </div>
                    <Link
                      href={item.href}
                      className="inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-elevated px-4 py-2 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
                    >
                      {item.action}
                    </Link>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-fg">Special vowels in Text-to-Speech</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {hasDangmeKb
                        ? "Hidden because you said you have a Dangme keyboard. Turn this on to show the special vowels again."
                        : "Show the special vowels and Dangme characters in the Text-to-Speech box. Turn it off if you already have a Dangme keyboard."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !hasDangmeKb;
                      setHasDangmeKb(next);
                      try {
                        localStorage.setItem("kwenoki_has_dangme_keyboard", next ? "1" : "0");
                        localStorage.setItem("kwenoki_show_dangme_chars", next ? "0" : "1");
                      } catch {}
                    }}
                    className={cn(
                      "inline-flex shrink-0 items-center justify-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                      hasDangmeKb ? "border-accent bg-accent-soft text-accent" : "border-line bg-elevated text-fg hover:border-line-strong",
                    )}
                  >
                    {hasDangmeKb ? "Show special vowels" : "I have a Dangme keyboard"}
                  </button>
                </div>
              </div>
            </Card>

            {/* Account -------------------------------------------------- */}
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-bold text-fg">Account</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-elevated/50 p-4">
                  <p className="text-xs font-bold text-muted">Signed in as</p>
                  <p className="mt-1 font-semibold text-fg">{user?.username || "—"}</p>
                  <p className="mt-1 text-xs text-subtle">
                    {role.label} · {role.short}
                  </p>
                  <Link
                    href="/app/profile"
                    className="mt-3 inline-flex text-xs font-bold text-accent hover:underline"
                  >
                    Edit profile →
                  </Link>
                </div>
                <div className="rounded-2xl border border-line bg-elevated/50 p-4">
                  <p className="text-xs font-bold text-muted">Your role</p>
                  <p className="mt-1 font-semibold text-fg">{role.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-subtle">
                    Change the modules you see. Student includes the community;
                    Professional turns games off.
                  </p>
                  <Link
                    href="/choose-role"
                    className="mt-3 inline-flex text-xs font-bold text-accent hover:underline"
                  >
                    Change role →
                  </Link>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <Link href="/terms" className="font-semibold text-muted hover:text-fg">
                  Terms &amp; Conditions
                </Link>
                <Link href="/privacy" className="font-semibold text-muted hover:text-fg">
                  Privacy Policy
                </Link>
                <Link href="/citations" className="font-semibold text-muted hover:text-fg">
                  Citations &amp; references
                </Link>
                <Link href="/about" className="font-semibold text-muted hover:text-fg">
                  About the platform
                </Link>
              </div>
            </Card>

            {status ? (
              <p
                role="status"
                className={cn(
                  "rounded-2xl border p-3 text-sm font-semibold",
                  status.tone === "ok"
                    ? "border-kente-500/30 bg-kente-500/10 text-kente-600"
                    : "border-danger-500/30 bg-danger-500/10 text-danger-500",
                )}
              >
                {status.text}
              </p>
            ) : null}

            <p className="text-xs leading-relaxed text-subtle">
              Preferred dialect: {dialectLabel(dialect) || "not set"}. Sound
              settings are stored on this device and never leave it.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
