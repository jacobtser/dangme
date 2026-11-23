import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = {
  title: "Privacy Policy — Dã́ngme Kãnélɔ",
  description:
    "What Dã́ngme Kãnélɔ collects, why it is collected, and the choices you have over your data.",
};

const UPDATED = "29 October 2026";

const SECTIONS = [
  {
    heading: "1. Who we are",
    body: [
      "Dã́ngme Kãnélɔ is a Dangme language-learning platform. This policy explains what happens to your information when you create an account or use the site.",
      "If you have a question or want to exercise a right described below, please use the contact page. We do not publish a separate privacy mailbox that we cannot monitor.",
    ],
  },
  {
    heading: "2. Information we collect",
    body: [
      "Account details: your name, username, email address, and a password stored only as a one-way hash.",
      "Learning activity: translation history, game scores and streaks, study progress, and the language preferences you choose.",
      "Technical data: the IP address and user agent recorded in security and activity logs, plus the session cookie that keeps you signed in.",
      "Email address confirmation and password-reset tokens are stored with an expiry time and are deleted after use.",
    ],
  },
  {
    heading: "3. How we use it",
    body: [
      "To create and secure your account, confirm your email address, and let you reset your password.",
      "To save your progress, show leaderboards, and make the learning games and stories work.",
      "To protect the service from abuse, such as rate-limiting repeated sign-in attempts and investigating suspicious activity.",
      "To improve the Dangme translation, pronunciation and learning content. We use aggregated or de-identified information where possible.",
    ],
  },
  {
    heading: "4. AI and third-party services",
    body: [
      "Chat messages may be sent to an AI provider to generate a reply. Translation requests are normally handled by our own translation pipeline; if a third-party provider is used, only the text needed to answer you is sent.",
      "Some optional features, such as the Puter sign-in and chatbot SDK, are loaded from third-party services. Those providers may receive technical information such as your IP address and may set their own cookies. Using those features is optional.",
      "We do not sell your personal information.",
    ],
  },
  {
    heading: "5. Cookies and local storage",
    body: [
      "We use a strictly necessary session cookie to keep you signed in and to protect forms with a CSRF token. We also store your light/dark theme preference in your browser's local storage.",
      "We do not use advertising cookies or cross-site tracking pixels.",
    ],
  },
  {
    heading: "6. Sharing and retention",
    body: [
      "We share data only with service providers that help us run the platform (for example email delivery and AI or speech providers), or where the law requires it.",
      "Account and learning records are kept while your account is active. Security logs are kept only as long as needed to investigate abuse. You can ask us to delete your account and its data.",
    ],
  },
  {
    heading: "7. Your choices and rights",
    body: [
      "You can review and change your display name and language preferences while signed in, and you can ask us to correct or delete your data.",
      "You can ask for a copy of the personal data we hold about you. We may need to verify your identity before acting on a request.",
      "If you are under 18, please use the platform with the consent of a parent or guardian.",
    ],
  },
  {
    heading: "8. Security",
    body: [
      "Passwords are hashed, email-confirmation and reset links expire, and sessions are invalidated when a password is reset. No online service can promise perfect security, so please use a unique password and keep it private.",
    ],
  },
  {
    heading: "9. Changes to this policy",
    body: [
      "We may update this policy as the platform changes. The updated date at the top of this page will change, and material changes will be highlighted on the site.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Legal
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-fg sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm text-subtle">
            Last updated {UPDATED}. This policy is written in plain English so
            it is easy to understand.
          </p>
        </Reveal>

        <div className="mt-10 space-y-8">
          {SECTIONS.map((section) => (
            <Reveal key={section.heading}>
              <section>
                <h2 className="text-lg font-bold text-fg">{section.heading}</h2>
                <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted">
                  {section.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </section>
            </Reveal>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-3 border-t border-line pt-8">
          <Link
            href="/terms"
            className="inline-flex items-center rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-6 py-3 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-transform hover:-translate-y-0.5"
          >
            Read the Terms
          </Link>
          <Link
            href="/connect"
            className="inline-flex items-center rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
          >
            Contact us
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
          >
            Go home
          </Link>
        </div>
      </main>
    </div>
  );
}
