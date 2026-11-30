import Link from "next/link";
import { notFound } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import IdeaDetail from "@/components/IdeaDetail";

export const metadata = { title: "Idea" };

export default async function IdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ideaId = Number(id);
  if (!Number.isInteger(ideaId) || ideaId <= 0) notFound();

  return (
    <div className="min-h-dvh">
      <SiteNav active="ideas" />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <Link href="/ideas" className="text-sm font-bold text-accent hover:underline">
          All ideas
        </Link>
        <div className="mt-4">
          <IdeaDetail id={ideaId} />
        </div>
      </main>
    </div>
  );
}
