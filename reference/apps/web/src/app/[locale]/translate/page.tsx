import { Show, SignInButton } from "@clerk/nextjs";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { TranslateForm } from "@/components/translate-form";

const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export default async function TranslatePage({ params }: PageProps<"/[locale]/translate">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Translate");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-10">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-slate-600">{t("subtitle")}</p>
      {clerkEnabled ? (
        <>
          <Show when="signed-in">
            <TranslateForm />
          </Show>
          <Show when="signed-out">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <p className="mb-3">{t("signInRequired")}</p>
              <SignInButton />
            </div>
          </Show>
        </>
      ) : (
        <TranslateForm />
      )}
    </main>
  );
}
