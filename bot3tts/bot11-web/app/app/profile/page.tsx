"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Button, Card, Loader, cn } from "@/components/ui";
import { AuthError, currentUser, errorMessage, getCsrf } from "@/lib/api";

type Profile = {
  id: number;
  username: string;
  full_names?: string[];
  is_admin?: boolean;
  avatar_url?: string | null;
};

const MAX_BYTES = 5 * 1024 * 1024;
const FALLBACK_AVATAR = "/static/game-icons/bot-avatar.svg";

export default function ProfilePage() {
  const [user, setUser] = useState<Profile | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    currentUser()
      .then((u) => setUser(u))
      .catch((e) => {
        setStatus({ tone: "error", text: errorMessage(e) });
      })
      .finally(() => setLoading(false));
  }, []);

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
      const form = new FormData();
      form.append("image", file, file.name || "avatar.jpg");
      const csrf = await getCsrf();
      const res = await fetch("/api/user/avatar", {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRFToken": csrf },
        body: form,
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

  const avatar = preview || user?.avatar_url || FALLBACK_AVATAR;

  return (
    <div className="min-h-dvh">
      <SiteNav active="profile" />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Link href="/app" className="text-sm font-semibold text-muted hover:text-accent">
          ← All activities
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Your profile</h1>
        <p className="dialect mt-2 text-sm text-muted">
          O mã nyɛ̃́ ngɔ̃ o fonĩ́ kɛ fɔ̃ híɔ̄.
        </p>

        <Card className="mt-7 overflow-hidden">
          <div className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-start sm:p-8">
            <div className="relative">
              <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-surface bg-elevated shadow-lg ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatar} alt="Profile picture" className="h-full w-full object-cover" />
              </div>
              {preview && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-900">
                  Preview
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              {loading ? (
                <Loader label="Loading…" />
              ) : (
                <>
                  <p className="text-xl font-extrabold text-fg">{user?.username || "User"}</p>
                  <p className="mt-1 text-sm text-muted">
                    {user?.full_names?.filter(Boolean).join(", ") || "No display name set"}
                  </p>
                  {user?.is_admin && (
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <p className="text-xs font-bold uppercase tracking-widest text-gold-600">Administrator</p>
                      <Link href="/app/review" className="text-xs font-semibold text-accent hover:underline">
                        Review translation suggestions
                      </Link>
                    </div>
                  )}
                </>
              )}

              <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
                <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
                  Choose picture
                </Button>
                <Button variant="primary" size="sm" onClick={upload} disabled={!file || busy}>
                  {busy ? "Saving…" : preview ? "Use this picture" : "Save"}
                </Button>
                {(user?.avatar_url || preview) && (
                  <Button variant="ghost" size="sm" onClick={preview ? () => { setPreview(null); setFile(null); if (inputRef.current) inputRef.current.value = ""; } : remove} disabled={busy}>
                    {preview ? "Cancel" : "Remove"}
                  </Button>
                )}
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

          {status && (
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
          )}
        </Card>
      </main>
    </div>
  );
}
