"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Badge, Button, Card, EmptyState, Loader, cn } from "@/components/ui";
import {
  AuthError,
  deleteStudyMaterial,
  errorMessage,
  reviewStudyMaterial,
  studyMaterials,
  uploadStudyMaterial,
  type StudyMaterial,
} from "@/lib/api";

type Tab = "library" | "mine" | "review";
type Phase = "loading" | "ready" | "signedout" | "error";

const STATUS_TONE: Record<StudyMaterial["status"], "gold" | "success" | "danger"> = {
  pending: "gold",
  approved: "success",
  rejected: "danger",
};

const KIND_ICON: Record<string, string> = {
  document: "📄",
  picture: "🖼️",
  audio: "🔊",
  other: "📎",
};

function sizeLabel(material: StudyMaterial): string {
  return material.mime_type || material.original_name || material.kind;
}

export default function UploadsPage() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [tab, setTab] = useState<Tab>("library");
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "developers">("public");
  const [kind, setKind] = useState("document");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(
    async (which: Tab) => {
      setLoading(true);
      setError(null);
      try {
        const scope = which === "library" ? "public" : which;
        const response = await studyMaterials(scope, "pending");
        setMaterials(response.materials ?? []);
        setIsAdmin(Boolean(response.is_admin));
        setPhase("ready");
      } catch (err) {
        if (err instanceof AuthError) setPhase("signedout");
        else {
          setError(errorMessage(err, "Could not load the material library."));
          setPhase("error");
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void load(tab);
  }, [tab, load]);

  const reviewCount = useMemo(
    () => materials.filter((material) => material.status === "pending").length,
    [materials],
  );

  async function submitUpload(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Choose a file to upload.");
      return;
    }
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const form = new FormData();
      form.append("title", title.trim());
      form.append("description", description.trim());
      form.append("visibility", visibility);
      form.append("kind", kind);
      form.append("file", file);
      const response = await uploadStudyMaterial(form);
      if (!response.success) throw new Error(response.error || "Could not upload that file.");
      setTitle("");
      setDescription("");
      setKind("document");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setNotice(
        visibility === "public"
          ? "Upload received. A reviewer will check it before it appears in the public library."
          : "Upload received. It is visible only to the developer team.",
      );
      setTab("mine");
      void load("mine");
    } catch (err) {
      setError(errorMessage(err, "Could not upload that file."));
    } finally {
      setUploading(false);
    }
  }

  async function review(material: StudyMaterial, status: "approved" | "rejected") {
    try {
      const response = await reviewStudyMaterial(material.id, status, "");
      if (!response.success) throw new Error(response.error || "Could not save the review.");
      setMaterials((rows) =>
        rows.map((row) =>
          row.id === material.id ? { ...row, status, review_note: null } : row,
        ),
      );
    } catch (err) {
      setError(errorMessage(err, "Could not save the review."));
    }
  }

  async function remove(material: StudyMaterial) {
    if (!window.confirm(`Remove “${material.title}”? This cannot be undone.`)) return;
    try {
      await deleteStudyMaterial(material.id);
      setMaterials((rows) => rows.filter((row) => row.id !== material.id));
    } catch (err) {
      setError(errorMessage(err, "Could not remove that upload."));
    }
  }

  return (
    <div className="min-h-dvh">
      <SiteNav active="uploads" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Library</p>
            <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">
              Dangme learning materials
            </h1>
            <p className="mt-2 max-w-2xl text-muted">
              Share worksheets, pictures, documents and audio for learning Dã́ngme. Public
              uploads are reviewed before they appear here; developer-only uploads stay
              private to the team.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant={tab === "library" ? "primary" : "secondary"} size="sm" onClick={() => setTab("library")}>
              Library
            </Button>
            <Button variant={tab === "mine" ? "primary" : "secondary"} size="sm" onClick={() => setTab("mine")}>
              My uploads
            </Button>
            {isAdmin ? (
              <Button
                variant={tab === "review" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setTab("review")}
              >
                Review{reviewCount ? ` (${reviewCount})` : ""}
              </Button>
            ) : null}
          </div>
        </div>

        {phase === "signedout" && (
          <EmptyState
            className="mt-8"
            icon="🔒"
            title="Sign in to upload or open materials"
            body="The library is part of the learning platform. Sign in to browse approved materials and share your own."
            action={
              <Link
                href="/login"
                className="rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Sign in
              </Link>
            }
          />
        )}

        {phase !== "signedout" && (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="order-2 space-y-4 lg:order-1">
              {loading ? (
                <div className="flex justify-center py-16">
                  <Loader label="Loading materials…" inline={false} />
                </div>
              ) : materials.length === 0 ? (
                <EmptyState
                  icon={tab === "library" ? "📚" : tab === "mine" ? "📤" : "✅"}
                  title={
                    tab === "library"
                      ? "No approved materials yet"
                      : tab === "mine"
                        ? "You have not uploaded anything yet"
                        : "Nothing is waiting for review"
                  }
                  body={
                    tab === "library"
                      ? "Approved public uploads will appear here. You can add the first one."
                      : tab === "mine"
                        ? "Use the form to share a worksheet, picture or recording."
                        : "New uploads will appear here as learners share them."
                  }
                />
              ) : (
                materials.map((material) => (
                  <Card key={material.id} className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-elevated text-xl">
                          {KIND_ICON[material.kind] || "📎"}
                        </span>
                        <div className="min-w-0">
                          <p className="break-words text-base font-bold text-fg">{material.title}</p>
                          <p className="mt-0.5 text-xs text-subtle">
                            {material.uploader.name} · {sizeLabel(material)}
                            {material.visibility === "developers" ? " · developer-only" : ""}
                          </p>
                          {material.description ? (
                            <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
                              {material.description}
                            </p>
                          ) : null}
                          {material.review_note ? (
                            <p className="mt-2 rounded-xl border border-line bg-elevated/60 px-3 py-2 text-xs text-muted">
                              Reviewer note: {material.review_note}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Badge tone={STATUS_TONE[material.status]}>{material.status}</Badge>
                        {material.file_url ? (
                          <a
                            href={material.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
                          >
                            Open
                          </a>
                        ) : null}
                      </div>
                    </div>

                    {(tab === "review" || tab === "mine") && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                        {tab === "review" && material.status !== "approved" ? (
                          <Button size="sm" onClick={() => void review(material, "approved")}>
                            Approve
                          </Button>
                        ) : null}
                        {tab === "review" && material.status !== "rejected" ? (
                          <Button size="sm" variant="secondary" onClick={() => void review(material, "rejected")}>
                            Reject
                          </Button>
                        ) : null}
                        <Button size="sm" variant="ghost" onClick={() => void remove(material)}>
                          Remove
                        </Button>
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>

            <Card className="order-1 h-fit p-5 lg:order-2">
              <p className="text-sm font-bold text-fg">Share a material</p>
              <p className="mt-1 text-xs text-muted">
                PDF, Word, PowerPoint, text, picture or audio · up to 12 MB.
              </p>
              <form onSubmit={submitUpload} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="material-title" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                    Title
                  </label>
                  <input
                    id="material-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    maxLength={160}
                    placeholder="For example: Colours worksheet"
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition focus:border-accent"
                  />
                </div>
                <div>
                  <label htmlFor="material-description" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                    Description (optional)
                  </label>
                  <textarea
                    id="material-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder="What is inside, and who is it for?"
                    className="w-full resize-y rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition focus:border-accent"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="material-kind" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                      Type
                    </label>
                    <select
                      id="material-kind"
                      value={kind}
                      onChange={(event) => setKind(event.target.value)}
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition focus:border-accent"
                    >
                      <option value="document">Document</option>
                      <option value="picture">Picture</option>
                      <option value="audio">Audio</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="material-visibility" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                      Who can see it
                    </label>
                    <select
                      id="material-visibility"
                      value={visibility}
                      onChange={(event) => setVisibility(event.target.value as "public" | "developers")}
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg outline-none transition focus:border-accent"
                    >
                      <option value="public">Everyone (after review)</option>
                      <option value="developers">Developer team only</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="material-file" className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-subtle">
                    File
                  </label>
                  <input
                    id="material-file"
                    ref={fileRef}
                    type="file"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.rtf,.odt,.jpg,.jpeg,.png,.webp,.gif,.mp3,.wav,.m4a,.ogg,.opus"
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-accent"
                  />
                </div>
                {notice ? (
                  <p className="rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-2 text-xs font-semibold text-accent">
                    {notice}
                  </p>
                ) : null}
                {error ? (
                  <p className="rounded-xl border border-danger-500/30 bg-danger-500/10 px-3 py-2 text-xs font-semibold text-danger-500">
                    {error}
                  </p>
                ) : null}
                <Button type="submit" className="w-full" disabled={uploading || !title.trim() || !file}>
                  {uploading ? "Uploading…" : "Upload for review"}
                </Button>
              </form>
              <p className="mt-3 text-[11px] leading-relaxed text-subtle">
                Files stay inside the site. There is no download button; open a material
                to read or listen to it in your browser.
              </p>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
