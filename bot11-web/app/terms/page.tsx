import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import TermsContent from "@/components/TermsContent";
import { Reveal } from "@/components/motion";
import type { TermsSection } from "@/lib/terms";

export const metadata: Metadata = {
  title: "Terms & Conditions — Dã́ngme Kãnélɔ",
  description: "The terms you agree to when you create an account and use the platform.",
};

const UPDATED = "19 October 2026";

const SECTIONS: TermsSection[] = [
  {
    heading: "1. Accepting these terms",
    body: [
      "By creating an account, signing in, or using Dã́ngme Kãnélɔ (the “Service”) you agree to these Terms & Conditions. If you do not agree, please do not create an account or use the Service.",
      "We may update these terms from time to time. Material changes will be shown on this page with a new “last updated” date, and continued use of the Service means you accept the updated terms.",
    ],
  },
  {
    heading: "2. Who may use the Service",
    body: [
      "The Service is intended for learners, teachers and anyone interested in the Dangme language. If you are under 18, you may only use the Service with the consent of a parent or guardian.",
      "You are responsible for making sure that your use of the Service complies with the laws that apply to you.",
    ],
  },
  {
    heading: "3. Your account",
    body: [
      "You agree to provide accurate information when you register, to keep your password private, and to tell us promptly if you believe your account has been used without your permission.",
      "You are responsible for everything done through your account. One person per account, please — do not share your login details.",
    ],
  },
  {
    heading: "4. Acceptable use",
    body: [
      "Please be respectful. You agree not to misuse the Service, including by attempting to break, overload or gain unauthorised access to it, by scraping it at scale, by uploading harmful code, or by posting content that is unlawful, hateful, harassing or misleading.",
      "Learning tools, games, translations and the AI chatbot are provided for personal study and classroom use. You may not resell them or present them as your own product.",
    ],
  },
  {
    heading: "5. Language content and intellectual property",
    body: [
      "The Dangme language belongs to its speakers. Our dictionaries, translations, pronunciation, games, Orature recordings and transcripts, and the software behind them are protected by the rights of their authors and contributors.",
      "You may quote short passages for teaching, study or research with credit to Dã́ngme Kãnélɔ. Any other reuse requires our written permission. Orature stories are shared with the kind permission of the storytellers and their families — please treat them with respect.",
    ],
  },
  {
    heading: "6. AI chatbot and third-party services",
    body: [
      "The AI chatbot is a study aid. It can make mistakes, and its answers are not a substitute for a teacher, a professional translation or official advice. Do not rely on it for anything important.",
      "Some features are powered by third-party services (for example Puter, a translation or speech provider). Your use of those features may also be subject to those providers’ own terms. Signing in to a third-party service is optional and is done at your discretion.",
    ],
  },
  {
    heading: "7. Privacy and your data",
    body: [
      "We collect the minimum we need to run the Service: your name, username, email address, password (stored in hashed form), and your learning activity such as scores and streaks.",
      "We use your data to sign you in, to save your progress and to improve the Service. We do not sell your personal data. We only share it with service providers who help us run the platform, or where the law requires it.",
      "You can ask us to correct or delete your account and its data at any time by contacting us.",
    ],
  },
  {
    heading: "8. Availability and changes",
    body: [
      "We work to keep the Service available, but it is provided “as is” and may be unavailable, change or be discontinued at any time — especially while the project is actively being developed.",
      "We are not liable for any loss caused by downtime, lost data, or changes to the Service.",
    ],
  },
  {
    heading: "9. Ending your use",
    body: [
      "You may stop using the Service and ask for your account to be deleted at any time. We may suspend or close an account that breaks these terms or that puts the Service or other learners at risk.",
    ],
  },
  {
    heading: "10. Disclaimer and limitation of liability",
    body: [
      "The Service is provided “as is” and “as available”, without warranties of any kind, whether express or implied, including fitness for a particular purpose.",
      "To the fullest extent permitted by law, Dã́ngme Kãnélɔ and its contributors are not liable for any indirect, incidental or consequential loss arising from your use of the Service.",
    ],
  },
  {
    heading: "11. Governing law",
    body: [
      "These terms are governed by the laws of the Republic of Ghana, and any dispute will be handled by the courts of Ghana.",
    ],
  },
  {
    heading: "12. Contact us",
    body: [
      "Questions about these terms or your data? Reach us through the contact details published on the platform, and we will be glad to help.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Legal
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-fg sm:text-4xl">
            Terms &amp; Conditions
          </h1>
          <p className="mt-3 text-sm text-subtle">
            Read the current English terms or switch to the Dangme version.
          </p>
        </Reveal>

        <TermsContent english={SECTIONS} updated={UPDATED} />

        <div className="mt-12 flex flex-wrap gap-3 border-t border-line pt-8">
          <Link
            href="/login?register=1"
            className="inline-flex items-center rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-6 py-3 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-transform hover:-translate-y-0.5"
          >
            Back to sign up
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
          >
            Go home
          </Link>
          <Link
            href="/privacy"
            className="inline-flex items-center rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
          >
            Privacy Policy
          </Link>
        </div>
      </main>
    </div>
  );
}
