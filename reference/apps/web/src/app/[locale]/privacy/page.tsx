import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Privacy" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Privacy");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-10">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-zinc-500">{t("lastUpdated")}</p>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">{t("overviewTitle")}</h2>
        <p className="text-zinc-700">{t("overviewBody")}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">{t("collectTitle")}</h2>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>{t("collect1")}</li>
          <li>{t("collect2")}</li>
          <li>{t("collect3")}</li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">{t("useTitle")}</h2>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>{t("use1")}</li>
          <li>{t("use2")}</li>
          <li>{t("use3")}</li>
          <li>{t("use4")}</li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">{t("sharingTitle")}</h2>
        <p className="text-zinc-700">{t("sharingBody")}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">{t("retentionTitle")}</h2>
        <p className="text-zinc-700">{t("retentionBody")}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-medium">{t("contactTitle")}</h2>
        <p className="text-zinc-700">
          {t("contactBody")}{" "}
          <a className="underline" href="https://github.com/jacobtser/dangme">
            {t("contactLinkLabel")}
          </a>.
        </p>
      </section>
    </main>
  );
}
