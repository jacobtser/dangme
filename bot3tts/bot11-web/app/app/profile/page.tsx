"use client";

/**
 * The learner's profile and statistics.
 *
 * The form carries the details that make translation, classroom use and
 * research reporting useful: gender, age band, education, school/program,
 * Dangme area of origin, dialect and a short bio. Every field is optional and
 * can be cleared. Statistics come from the game leaderboard, so a professional
 * account with games turned off simply sees zeros there.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Badge, Button, Card, Loader, cn } from "@/components/ui";
import {
  AuthError,
  currentUser,
  errorMessage,
  getCsrf,
  getProfile,
  myStats,
  saveProfile,
  type CurrentUser,
  type ProfileInput,
  type UserStats,
} from "@/lib/api";
import { DANGME_AREAS, DIALECTS, dialectLabel } from "@/lib/dialects";
import { ALL_UNIVERSITIES, PROGRAMMES } from "@/lib/schools";
import { updatePreferences } from "@/lib/preferences";
import { roleInfo } from "@/lib/roles";

const MAX_BYTES = 5 * 1024 * 1024;
const FALLBACK_AVATAR = "/static/game-icons/bot-avatar.svg";

const GENDERS = [
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
  { id: "non-binary", label: "Non-binary" },
  { id: "prefer-not-to-say", label: "Prefer not to say" },
];

const AGES = ["under-13", "13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+", "prefer-not-to-say"];

const EDUCATION = [
  { id: "primary", label: "Primary school" },
  { id: "jhs", label: "Junior high school" },
  { id: "shs", label: "Senior high school" },
  { id: "diploma", label: "Diploma / certificate" },
  { id: "bachelor", label: "Bachelor's degree" },
  { id: "master", label: "Master's degree" },
  { id: "phd", label: "PhD / doctorate" },
  { id: "other", label: "Other" },
];

const input =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg outline-none transition focus:border-accent";

type Status = { tone: "ok" | "error"; text: string } | null;

export default function ProfilePage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [form, setForm] = useState<ProfileInput>({});
  const [stats, setStats] = useState<UserStats | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    Promise.all([currentUser(), getProfile().catch(() => null), myStats().catch(() => null)])
      .then(([me, profile, gameStats]) => {
        const person = profile?.profile ?? me;
        setUser(person);
        setForm({
          gender: person.gender || "",
          age_range: person.age_range || "",
          education_level: person.education_level || "",
          school: person.school || "",
          program: person.program || "",
          dangme_area: person.dangme_area || "",
          dialect: person.dialect || "",
          bio: person.bio || "",
        });
        setStats(gameStats);
      })
      .catch((e) => {
        if (e instanceof AuthError) {
          setStatus({ tone: "error", text: "Your session expired — please sign in again." });
        } else {
          setStatus({ tone: "error", text: errorMessage(e) });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function field(key: keyof ProfileInput, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function pickFile(next: File | null) {
    setStatus(null);
    if (!next) return;
    if (!next.type.startsWith("image/")) {
      setStatus({ tone: "error", text: "Please choose an image file." });
      return;
    }
    if (next.size > MAX_BYTES) {
      setStatus({ tone: "error", text: "That image is over 5 MB. Please choose a smaller one." });
      return;
    }
    setFile(next);
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(next);
  }

  async function upload() {
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const payload = new FormData();
      payload.append("image", file, file.name || "avatar.jpg");
      const csrf = await getCsrf();
      const res = await fetch("/api/user/avatar", {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRFToken": csrf },
        body: payload,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Upload failed (HTTP ${res.status}).`);
      }
      setUser((prev) => (prev ? { ...prev, avatar_url: data.avatar_url } : prev));
      setPreview(null);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setStatus({ tone: "ok", text: "Profile picture updated." });
    } catch (e) {
      if (e instanceof AuthError) {
        setStatus({ tone: "error", text: "Your session expired — please sign in again." });
      } else {
        setStatus({ tone: "error", text: errorMessage(e) });
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setStatus(null);
    try {
      const csrf = await getCsrf();
      const res = await fetch("/api/user/avatar", {
        method: "DELETE",
        credentials: "include",
        headers: { "X-CSRFToken": csrf },
      });
      if (!res.ok) throw new Error(`Remove failed (HTTP ${res.status}).`);
      setUser((prev) => (prev ? { ...prev, avatar_url: null } : prev));
      setPreview(null);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setStatus({ tone: "ok", text: "Profile picture removed." });
    } catch (e) {
      setStatus({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const saved = await saveProfile(form);
      // Keep the current avatar: an avatar upload or removal can finish before
      // this save responds, and the save never changes the avatar.
      setUser((prev) => (prev ? { ...saved.profile, avatar_url: prev.avatar_url } : saved.profile));
      // Keep this device in step so the translator tags the saved dialect
      // (server value, so legacy ids are already normalised).
      updatePreferences({ dialect: saved.profile?.dialect ?? "" });
      setStatus({ tone: "ok", text: "Profile saved." });
    } catch (err) {
      if (err instanceof AuthError) {
        setStatus({ tone: "error", text: "Your session expired — please sign in again." });
      } else {
        setStatus({ tone: "error", text: errorMessage(err, "Could not save your profile.") });
      }
    } finally {
      setSaving(false);
    }
  }

  const avatar = preview || user?.avatar_url || FALLBACK_AVATAR;
  const role = roleInfo(user?.user_type);
  const filled = [
    form.gender,
    form.age_range,
    form.education_level,
    form.school,
    form.program,
    form.dangme_area,
    form.dialect,
    form.bio,
  ].filter((value) => String(value || "").trim()).length;
  const completion = Math.round((filled / 8) * 100);

  return (
    <div className="min-h-dvh">
      <SiteNav active="profile" />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-extrabold text-fg sm:text-4xl">Your profile</h1>
        <p className="mt-2 text-muted">
          Keep your learning record, dialect and statistics in one place.
        </p>

        {loading ? (
          <div className="mt-10 flex justify-center">
            <Loader label="Loading your profile…" />
          </div>
        ) : (
          <div className="mt-7 space-y-6">
            <Card className="overflow-hidden">
              <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-start sm:p-8">
                <div className="relative">
                  <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-surface bg-elevated shadow-lg ring-1 ring-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatar} alt="Profile picture" className="h-full w-full object-cover" />
                  </div>
                  {preview ? (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-kente-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      Preview
                    </span>
                  ) : null}
                </div>

                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <p className="text-xl font-extrabold text-fg">{user?.username || "User"}</p>
                    <Badge tone="accent">{role.label}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {user?.full_names?.filter(Boolean).join(" ") || "No display name set"}
                  </p>
                  {user?.is_admin ? (
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                      <p className="text-xs font-bold text-gold-600">Administrator</p>
                      <Link href="/app/review" className="text-xs font-semibold text-accent hover:underline">
                        Review translation suggestions
                      </Link>
                    </div>
                  ) : null}

                  <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
                    <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
                      Choose picture
                    </Button>
                    <Button variant="primary" size="sm" onClick={upload} disabled={!file || busy}>
                      {busy ? "Saving…" : preview ? "Use this picture" : "Save"}
                    </Button>
                    {user?.avatar_url || preview ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={
                          preview
                            ? () => {
                                setPreview(null);
                                setFile(null);
                                if (inputRef.current) inputRef.current.value = "";
                              }
                            : remove
                        }
                        disabled={busy}
                      >
                        {preview ? "Cancel" : "Remove"}
                      </Button>
                    ) : null}
                  </div>

                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp,image/*"
                    className="hidden"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  />
                  <p className="mt-4 text-xs leading-relaxed text-muted">
                    PNG, JPG, GIF or WEBP · up to 5 MB · square pictures look best.
                  </p>
                </div>
              </div>

              {status ? (
                <p
                  className={cn(
                    "border-t px-6 py-3 text-sm font-semibold sm:px-8",
                    status.tone === "ok"
                      ? "border-kente-500/30 bg-kente-500/10 text-kente-600"
                      : "border-danger-500/30 bg-danger-500/10 text-danger-600",
                  )}
                  role="status"
                >
                  {status.text}
                </p>
              ) : null}
            </Card>

            {/* Statistics ------------------------------------------------ */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-fg">Your statistics</h2>
                  <p className="mt-1 text-sm text-muted">
                    Game activity and profile completeness.
                  </p>
                </div>
                <Link
                  href="/leaderboard"
                  className="text-sm font-semibold text-accent hover:underline"
                >
                  Open the leaderboard →
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Games played", value: stats?.overall.total_plays ?? 0 },
                  { label: "Total score", value: stats?.overall.total_score ?? 0 },
                  {
                    label: "Accuracy",
                    value: `${Math.round(stats?.overall.avg_accuracy ?? 0)}%`,
                  },
                  { label: "Profile", value: `${completion}%` },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-line bg-elevated/50 p-3">
                    <p className="text-xl font-extrabold tabular-nums text-fg">{item.value}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-muted">{item.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-elevated" role="presentation">
                <div
                  className="h-full rounded-full bg-accent transition-[width]"
                  style={{ width: `${completion}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-subtle">
                Preferred dialect: {dialectLabel(form.dialect) || "not set"}. Stats are shared with the
                leaderboard under your username.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <Link href="/app/progress" className="rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent">
                  <p className="font-bold text-fg">My progress</p>
                  <p className="mt-1 text-sm text-muted">See your levels, scores, and what to practice next.</p>
                </Link>
                <Link href="/app/evaluation" className="rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent">
                  <p className="font-bold text-fg">Evaluation</p>
                  <p className="mt-1 text-sm text-muted">See strengths, weak areas, phonetics focus, and module activity.</p>
                </Link>
              </div>
            </Card>

            {/* Profile form ---------------------------------------------- */}
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-bold text-fg">About you</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Everything here is optional. It helps us report accurately on who
                the platform serves and which Dangme varieties learners speak.
              </p>

              <form onSubmit={save} className="mt-5 space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-bold text-muted">Gender</span>
                    <select
                      value={form.gender || ""}
                      onChange={(e) => field("gender", e.target.value)}
                      className={`${input} mt-1`}
                    >
                      <option value="">Prefer not to say</option>
                      {GENDERS.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-muted">Age range</span>
                    <select
                      value={form.age_range || ""}
                      onChange={(e) => field("age_range", e.target.value)}
                      className={`${input} mt-1`}
                    >
                      <option value="">Not set</option>
                      {AGES.map((entry) => (
                        <option key={entry} value={entry}>
                          {entry === "prefer-not-to-say" ? "Prefer not to say" : entry === "under-13" ? "Under 13" : entry}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-muted">Highest education</span>
                    <select
                      value={form.education_level || ""}
                      onChange={(e) => field("education_level", e.target.value)}
                      className={`${input} mt-1`}
                    >
                      <option value="">Not set</option>
                      {EDUCATION.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-muted">Dangme dialect</span>
                    <select
                      value={form.dialect || ""}
                      onChange={(e) => field("dialect", e.target.value)}
                      className={`${input} mt-1`}
                    >
                      <option value="">Not set</option>
                      {DIALECTS.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-muted">School or institution</span>
                    <input
                      list="school-options"
                      value={form.school || ""}
                      onChange={(e) => field("school", e.target.value)}
                      className={`${input} mt-1`}
                      placeholder="Type to search (Ghana and world universities)"
                      maxLength={160}
                    />
                    <datalist id="school-options">
                      {ALL_UNIVERSITIES.map((name) => <option key={name} value={name} />)}
                    </datalist>
                    <p className="mt-1 text-[11px] text-subtle">Type to search. If your school is not listed, type its full name.</p>
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-muted">Programme or course</span>
                    <input
                      list="programme-options"
                      value={form.program || ""}
                      onChange={(e) => field("program", e.target.value)}
                      className={`${input} mt-1`}
                      placeholder="Type to search programmes/courses"
                      maxLength={160}
                    />
                    <datalist id="programme-options">
                      {PROGRAMMES.map((name) => <option key={name} value={name} />)}
                    </datalist>
                    <p className="mt-1 text-[11px] text-subtle">Type to search. If your programme is not listed, type it.</p>
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-bold text-muted">Where you come from</span>
                  <select
                    value={form.dangme_area || ""}
                    onChange={(e) => field("dangme_area", e.target.value)}
                    className={`${input} mt-1`}
                  >
                    <option value="">Choose…</option>
                    {DANGME_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                    {form.dangme_area && !DANGME_AREAS.includes(form.dangme_area) ? (
                      <option value={form.dangme_area}>{form.dangme_area}</option>
                    ) : null}
                  </select>
                  <span className="mt-1 block text-[11px] text-subtle">
                    The Dangme traditional area your family comes from.
                  </span>
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-muted">About you</span>
                  <textarea
                    value={form.bio || ""}
                    onChange={(e) => field("bio", e.target.value)}
                    className={`${input} mt-1 min-h-24 resize-y`}
                    placeholder="Interests, learning goals, research area — anything you want on your profile."
                    maxLength={400}
                  />
                  <span className="mt-1 block text-[11px] text-subtle">
                    {(form.bio || "").length}/400 characters.
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Save profile"}
                  </Button>
                  <Link
                    href="/app/settings"
                    className="text-sm font-semibold text-muted hover:text-fg"
                  >
                    Sound and dialect settings
                  </Link>
                </div>
              </form>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
