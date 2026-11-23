"use client";

import { useState } from "react";
import {
  DANGME_TERMS,
  DANGME_TERMS_CLOSING,
  DANGME_TERMS_INTRO,
  DANGME_TERMS_UPDATED,
  type TermsSection,
} from "@/lib/terms";
import { cn } from "@/components/ui";

type Language = "english" | "dangme";

function SectionList({ sections }: { sections: TermsSection[] }) {
  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.heading}>
          <h2 className="text-lg font-bold text-fg">{section.heading}</h2>
          <div className="mt-2 space-y-2">
            {section.body.map((paragraph) => (
              <p key={paragraph} className="text-sm leading-relaxed text-muted">
                {paragraph}
              </p>
            ))}
            {section.items && section.items.length > 0 && (
              <ul className="mt-1 space-y-1.5 pl-1">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2 text-sm leading-relaxed text-muted">
                    <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function TermsContent({
  english,
  updated,
}: {
  english: TermsSection[];
  updated: string;
}) {
  const [language, setLanguage] = useState<Language>("english");

  return (
    <div>
      <div
        role="tablist"
        aria-label="Terms language"
        className="mt-8 inline-flex rounded-full border border-line bg-elevated p-1"
      >
        {(
          [
            ["english", "English"],
            ["dangme", "Dã́ngme"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={language === key}
            onClick={() => setLanguage(key)}
            className={cn(
              "rounded-full px-5 py-2 text-sm font-semibold transition-colors",
              language === key
                ? "bg-surface text-accent shadow-[var(--shadow-soft)]"
                : "text-muted hover:text-fg",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {language === "english" ? (
        <div className="mt-5">
          <p className="text-sm text-subtle">
            Please read these terms before you create your account. Last updated {updated}.
          </p>
          <p className="mt-5 rounded-2xl border border-gold-400/40 bg-gold-100/60 px-4 py-3 text-sm text-fg dark:bg-gold-500/10">
            In short: be respectful, keep your account secure, use the tools for learning,
            and remember the AI can make mistakes. The full terms are below.
          </p>
          <div className="mt-10">
            <SectionList sections={english} />
          </div>
        </div>
      ) : (
        <div className="mt-5" lang="ada">
          <p className="text-sm text-subtle">
            <span className="dialect font-semibold text-fg">Nyãgbe dlamĩ:</span>{" "}
            {DANGME_TERMS_UPDATED} · Dangme version from the original platform
          </p>
          <p className="mt-4 rounded-2xl border border-line bg-elevated/70 px-4 py-3 text-xs leading-relaxed text-muted">
            This is the Dangme text carried over from the original software. Its section
            numbering is preserved. The English version above is the current version and
            controls if the two differ.
          </p>
          <p className="mt-5 rounded-2xl border border-gold-400/40 bg-gold-100/60 px-4 py-3 text-sm font-semibold text-fg dark:bg-gold-500/10">
            {DANGME_TERMS_INTRO.alert}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted">{DANGME_TERMS_INTRO.body}</p>
          <div className="mt-8">
            <SectionList sections={DANGME_TERMS} />
          </div>
          <p className="mt-8 rounded-2xl border border-kente-500/30 bg-kente-500/10 px-4 py-3 text-sm font-semibold text-fg">
            {DANGME_TERMS_CLOSING}
          </p>
        </div>
      )}
    </div>
  );
}
