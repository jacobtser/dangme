import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import IdeasBoard from "@/components/IdeasBoard";

export const metadata: Metadata = {
  title: "Ideas",
  description: "Suggest and vote on improvements to the app.",
};

export default function IdeasPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav active="ideas" />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-bold text-fg">Ideas for the app</h1>
        <p className="mb-6 mt-1 text-muted">
          Tell the team what to build or fix next, and vote for the ideas you want most.
        </p>
        <IdeasBoard />
      </main>
    </div>
  );
}
