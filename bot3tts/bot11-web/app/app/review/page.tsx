import SiteNav from "@/components/SiteNav";
import TranslationReview from "@/components/TranslationReview";

export const metadata = { title: "Translation review" };

export default function TranslationReviewPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-4xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
        <h1 className="text-2xl font-extrabold text-fg sm:text-3xl">Translation review</h1>
        <p className="mt-1 mb-6 text-sm text-muted">
          Corrections, alternatives and flags sent by learners. Accepted suggestions show as
          alternatives in the translator. Everything is kept for improving the models.
        </p>
        <TranslationReview />
      </main>
    </div>
  );
}
