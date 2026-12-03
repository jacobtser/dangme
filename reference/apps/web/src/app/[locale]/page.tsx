import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { SystemLinks } from "@/components/system-links";
import { WorkerCheck } from "@/components/worker-check";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api";

const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

async function apiHealth() {
  try {
    const { data } = await api.GET("/health", { cache: "no-store" });
    return data ?? null;
  } catch {
    return null;
  }
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");
  const health = await apiHealth();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <div>
          {clerkEnabled ? (
            <>
              <Show when="signed-out">
                <SignInButton>{t("signIn")}</SignInButton>
              </Show>
              <Show when="signed-in">
                <UserButton />
              </Show>
            </>
          ) : null}
        </div>
      </div>
      <p className="text-zinc-600">{t("subtitle")}</p>
      <p>
        <strong>{t("apiStatus")}:</strong>{" "}
        <span data-testid="api-status">
          {health ? t("apiUp", { environment: health.environment, version: health.version }) : t("apiDown")}
        </span>
      </p>
      <WorkerCheck />
      <section className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-5">
        <h2 className="text-xl font-semibold">Translate</h2>
        <p className="text-zinc-600">English to Dangme translation in the new stack.</p>
        <Link href="/translate" className="font-medium text-emerald-800 underline">Open translate</Link>
      </section>
      <SystemLinks />
    </main>
  );
}
