import { getTranslations } from "next-intl/server";

/**
 * Local developer hub: links to every running part of the system.
 * Legacy entries go away as features are ported from bot3tts into the new stack.
 */
const LINKS = [
  { key: "legacyApp", href: process.env.LEGACY_APP_URL ?? "http://localhost:3100" },
  { key: "legacyFlask", href: process.env.LEGACY_FLASK_URL ?? "http://localhost:10000" },
  { key: "apiDocs", href: `${process.env.API_URL ?? "http://localhost:8000"}/docs` },
] as const;

export async function SystemLinks() {
  const t = await getTranslations("System");
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-5">
      <h2 className="text-xl font-semibold">{t("title")}</h2>
      <ul className="flex flex-col gap-3">
        {LINKS.map(({ key, href }) => (
          <li key={key}>
            <a href={href} target="_blank" rel="noreferrer" className="font-medium text-emerald-800 underline">
              {t(`${key}.label`)}
            </a>{" "}
            <span className="text-zinc-500">— {t(`${key}.description`)}</span>
            <div className="text-xs text-zinc-400">{href}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
