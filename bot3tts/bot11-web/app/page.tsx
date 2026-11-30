"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import TodayBanner from "@/components/TodayBanner";
import { LinkButton } from "@/components/ui";
import { currentUser } from "@/lib/api";
import { displayName } from "@/lib/user";
import { timeGreeting, type Greeting } from "@/lib/greetings";

const PARTS = [
  { title: "Translate", href: "/translate", body: "English to Dangme and back, typed or spoken." },
  { title: "Study", href: "/app/study", body: "Sounds, numbers, money and a picture library." },
  { title: "Games", href: "/app", body: "Short rounds that build your vocabulary." },
  { title: "Orature", href: "/app/orature", body: "Stories told by Dangme speakers, with lessons." },
];

export default function Home() {
  const [greeting, setGreeting] = useState<Greeting | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    setGreeting(timeGreeting(new Date()));
    currentUser()
      .then((user) => {
        setName(displayName(user));
        setSignedIn(true);
      })
      .catch(() => setSignedIn(false));
  }, []);

  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        <section className="grid gap-8 pb-10 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div>
            <h1 className="text-fg">
              <span className="dialect block text-[clamp(3rem,13vw,6rem)] font-normal leading-[0.95]">
                {greeting?.dangme ?? " "}
              </span>
              <span className="mt-3 block text-xl font-bold text-muted sm:text-2xl">
                {greeting ? greeting.english : " "}
                {name ? `, ${name}` : ""}
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Learn Dangme through translation, stories told by speakers, pictures and games.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              {signedIn ? (
                <LinkButton href="/app" size="lg">
                  Continue learning
                </LinkButton>
              ) : (
                <LinkButton href="/login?register=1" size="lg">
                  Create a free account
                </LinkButton>
              )}
              <LinkButton href="/translate" size="lg" variant="secondary">
                Translate something
              </LinkButton>
            </div>
          </div>

          <TodayBanner />
        </section>

        <section aria-label="What you can do" className="border-t border-line py-8">
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {PARTS.map((part) => (
              <li key={part.href} className="border-b border-line">
                <Link href={part.href} className="group block py-4">
                  <span className="text-lg font-bold text-fg group-hover:text-accent">{part.title}</span>
                  <span className="mt-0.5 block text-muted">{part.body}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-5xl px-4 py-8 text-sm text-subtle sm:px-6">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/tutorial" className="hover:text-accent">How to use the app</Link>
            <Link href="/ideas" className="hover:text-accent">Ideas</Link>
            <Link href="/download" className="hover:text-accent">Download the keyboard</Link>
            <Link href="/about" className="hover:text-accent">About</Link>
            <Link href="/terms" className="hover:text-accent">Terms</Link>
            <Link href="/privacy" className="hover:text-accent">Privacy</Link>
          </nav>
          <p className="mt-6 border-t border-line pt-4">© {new Date().getFullYear()} Nikola</p>
        </div>
      </footer>
    </div>
  );
}
