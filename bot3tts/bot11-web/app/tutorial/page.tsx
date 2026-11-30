"use client";

import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Badge, Card } from "@/components/ui";
import { SUBJECTS, GAME_COUNT } from "@/lib/games";

type Module = {
  id: string;
  emoji: string;
  title: string;
  href: string;
  summary: string;
  steps: string[];
  tip?: string;
};

const MODULES: Module[] = [
  {
    id: "translate",
    emoji: "🔁",
    title: "Translate",
    href: "/translate",
    summary:
      "Translate between English and Dã́ngme, hear the result, and send a correction when a word looks wrong.",
    steps: [
      "Choose the two languages. Use the swap button to reverse the direction.",
      "Type, paste, or tap Speak English and talk. Long text is split automatically.",
      "Press Translate. Version 2 · Neural is the default; Version 1 · Classic is still available in the version picker.",
      "Tap Listen to hear the result, or Copy to use it elsewhere.",
      "If the result is wrong or sounds unnatural, tap Suggest a better translation. Add the dialect and a short note so reviewers can improve the model.",
    ],
    tip: "Other ways to say it shows dictionary forms and approved community alternatives, including dialect labels.",
  },
  {
    id: "speech",
    emoji: "🔊",
    title: "Text to Speech",
    href: "/app/speech",
    summary: "Give any Dã́ngme text a voice, then replay it or use it in class.",
    steps: [
      "Type or paste Dã́ngme text.",
      "Choose a voice and speed.",
      "Generate the audio, then play it from the page.",
      "Use the mini player at the bottom to keep listening while you move around the app.",
    ],
  },
  {
    id: "games",
    emoji: "🎮",
    title: "Games",
    href: "/app",
    summary:
      "Practise words, numbers, sentences, listening and spelling across five levels per game.",
    steps: [
      "Open Games and pick a subject: Speak & Listen, Read & Write, Numbers & Money, or Words & Grammar.",
      "Choose a game. Each game has five levels that follow your progress.",
      "Read the short instruction above the board, then play. Wrong answers show the correct form so you learn from them.",
      "Finish a round to save your score and see it on the leaderboard.",
    ],
    tip: "The games catalogue below lists every activity in the app.",
  },
  {
    id: "study",
    emoji: "📚",
    title: "Study",
    href: "/app/study",
    summary:
      "Reference material: phonetics, numbers, everyday words, pictures, currency and grammar examples.",
    steps: [
      "Use the section tabs to move between phonetics, numbering, examples, currency and pictures.",
      "In Pictures, filter by category, then tap any picture to open a large phone-friendly view with the English and Dã́ngme names.",
      "Tap the speaker beside a word to hear it.",
      "Use the search box to find a word quickly; it ignores tone marks.",
    ],
  },
  {
    id: "orature",
    emoji: "📖",
    title: "Orature",
    href: "/app/orature",
    summary:
      "Read Dangme folk stories with English beneath, listen to the recording, and discuss the story with other learners.",
    steps: [
      "Open Orature and choose a story.",
      "Press Listen in the player. The audio keeps playing while you move to another module, and with the screen off on supported phones.",
      "Read the Dã́ngme and English side by side. Use the table of contents to jump to language notes, moral lessons and practice.",
      "Scroll to the discussion area to leave a comment or reply. Replies appear in the notification bell.",
    ],
    tip: "Comments are linked to the story and to your messages, so a reply reaches the person without covering the story text.",
  },
  {
    id: "look-tell",
    emoji: "📸",
    title: "Look & Tell",
    href: "/app/look-tell",
    summary:
      "Point the camera at an object to learn its Dã́ngme name, or capture a page and read its text.",
    steps: [
      "Choose Object or Text at the top of the camera card.",
      "Pick the back camera for objects or the front camera for selfies. If the camera is blocked, upload a photo or use the device camera button.",
      "For Text mode, fill the frame with the page and tap Read text. Tick Also translate to Dangme if you want a translation.",
      "Tap Hear it to listen to the word or the captured text.",
    ],
    tip: "Good light and one clear subject give the best result.",
  },
  {
    id: "keyboard",
    emoji: "⌨️",
    title: "Dangme Keyboard",
    href: "/app/keyboard",
    summary:
      "Type the special Dã́ngme characters (ɛ, ɔ, and tone marks) without installing anything.",
    steps: [
      "Open the keyboard and tap the character you need.",
      "Copy the finished text into Translate, Chat, or any other module.",
      "Install the keyboard as a separate app from the keyboard page if you want it on your home screen.",
    ],
  },
  {
    id: "chat",
    emoji: "💬",
    title: "AI Chat",
    href: "/app/chat",
    summary:
      "Ask the Dangme assistant for a word, a phrase, or a short explanation in English or Dã́ngme.",
    steps: [
      "Type your question or tap the microphone.",
      "The assistant answers in the language you used and can translate a phrase for you.",
      "Tap the speaker on a reply to hear the Dã́ngme.",
    ],
  },
  {
    id: "messages",
    emoji: "✉️",
    title: "Messages",
    href: "/app/messages",
    summary:
      "Private learner-to-learner chat, with in-system notifications for new messages and replies.",
    steps: [
      "Open Messages and choose a learner from the list.",
      "Type a message and press Enter to send, or Shift+Enter for a new line.",
      "The notification bell at the top shows unread messages. Open it to jump straight to the conversation.",
    ],
  },
  {
    id: "uploads",
    emoji: "📤",
    title: "Uploads & review",
    href: "/app/uploads",
    summary:
      "Share Dangme worksheets, pictures, documents and audio. Choose public or developer-only visibility.",
    steps: [
      "Open Uploads and fill in the title, description and type.",
      "Choose Everyone (after review) or Developer team only.",
      "Attach a file up to 12 MB and upload it. Public files are reviewed before they appear in the library.",
      "Open a material to read or listen to it in the browser. Files stay inside the site.",
    ],
  },
  {
    id: "account",
    emoji: "👤",
    title: "Profile & leaderboard",
    href: "/app/profile",
    summary: "Manage your name and avatar, and see how your practice compares with other learners.",
    steps: [
      "Open Profile to update your display name and picture.",
      "Open Leaderboard to see scores by activity.",
      "Sign out from the menu when you finish on a shared device.",
    ],
  },
];

const SECTIONS = [
  { id: "quick-start", label: "Quick start" },
  ...MODULES.map((module) => ({ id: module.id, label: module.title })),
  { id: "catalogue", label: "Games catalogue" },
  { id: "offline", label: "Offline & phone" },
  { id: "feedback", label: "Corrections" },
];

export default function TutorialPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav active="tutorial" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Start here
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">
            How to use Kwēnɔ̄kĩ́
          </h1>
          <p className="mt-3 text-muted">
            A plain, step-by-step guide to every part of the app. You do not need to read
            it all at once: use the list to jump to the module you need.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <Card className="p-3">
              <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-widest text-subtle">
                On this page
              </p>
              <nav aria-label="Tutorial sections" className="space-y-0.5">
                {SECTIONS.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="block rounded-xl px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-elevated hover:text-fg"
                  >
                    {section.label}
                  </a>
                ))}
              </nav>
            </Card>
          </aside>

          <div className="min-w-0 space-y-8">
            <section id="quick-start" className="scroll-mt-24">
              <Card className="p-5 sm:p-6">
                <h2 className="text-xl font-extrabold text-fg">Quick start</h2>
                <ol className="mt-3 space-y-3 text-sm leading-6 text-muted">
                  <li>
                    <span className="font-bold text-fg">1. Sign in.</span> Your levels,
                    messages, uploads and corrections are tied to your account.
                  </li>
                  <li>
                    <span className="font-bold text-fg">2. Pick a starting point.</span>{" "}
                    Translate for a word or sentence, Games for practice, Study for
                    reference, or Orature for a story.
                  </li>
                  <li>
                    <span className="font-bold text-fg">3. Use the bottom player.</span>{" "}
                    Audio keeps playing while you move between modules.
                  </li>
                  <li>
                    <span className="font-bold text-fg">4. Send corrections.</span> Every
                    translation result has a Suggest a better translation link.
                  </li>
                </ol>
              </Card>
            </section>

            {MODULES.map((module) => (
              <section key={module.id} id={module.id} className="scroll-mt-24">
                <Card className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-xl">
                        {module.emoji}
                      </span>
                      <div>
                        <h2 className="text-xl font-extrabold text-fg">{module.title}</h2>
                        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
                          {module.summary}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={module.href}
                      className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition hover:border-accent hover:text-accent"
                    >
                      Open
                    </Link>
                  </div>
                  <ol className="mt-4 space-y-2 text-sm leading-6 text-muted">
                    {module.steps.map((step, index) => (
                      <li key={step} className="flex gap-3">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-elevated text-[10px] font-bold text-subtle">
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  {module.tip ? (
                    <p className="mt-4 rounded-2xl border border-line bg-elevated/60 px-4 py-3 text-xs leading-relaxed text-muted">
                      <span className="font-bold text-fg">Tip: </span>
                      {module.tip}
                    </p>
                  ) : null}
                </Card>
              </section>
            ))}

            <section id="catalogue" className="scroll-mt-24">
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-fg">Games catalogue</h2>
                  <Badge tone="neutral">{GAME_COUNT} activities</Badge>
                </div>
                <p className="mt-1 text-sm text-muted">
                  Every game below is reachable from the Games hub. Each one has five
                  levels unless noted.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {SUBJECTS.map((subject) => (
                    <div key={subject.key} className="rounded-2xl border border-line p-4">
                      <p className="text-sm font-bold text-fg">
                        {subject.emoji} {subject.title}
                      </p>
                      <p className="mt-0.5 text-xs text-subtle">{subject.hint}</p>
                      <ul className="mt-2 space-y-1.5">
                        {subject.games.map((game) => (
                          <li key={game.key} className="text-sm leading-5">
                            <Link
                              href={game.href}
                              className="font-semibold text-fg underline decoration-line underline-offset-4 transition hover:text-accent hover:decoration-accent"
                            >
                              {game.emoji} {game.title}
                            </Link>
                            <span className="block text-xs text-muted">{game.desc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Card>
            </section>

            <section id="offline" className="scroll-mt-24">
              <Card className="p-5 sm:p-6">
                <h2 className="text-xl font-extrabold text-fg">Offline &amp; phone</h2>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-muted">
                  <li>
                    <span className="font-bold text-fg">Install the app.</span> Use the
                    install prompt, or on iPhone choose Share → Add to Home Screen.
                  </li>
                  <li>
                    <span className="font-bold text-fg">Pictures and audio stay in the site.</span>{" "}
                    Open them inside the app; there are no download-to-device buttons.
                  </li>
                  <li>
                    <span className="font-bold text-fg">Online first.</span> Orature audio
                    and translations need a connection. Pages and pictures you have already
                    opened are kept by the browser so they reopen quickly.
                  </li>
                  <li>
                    <span className="font-bold text-fg">Background audio.</span> On
                    supported phones, the story keeps playing with the screen off. Use the
                    lock-screen controls or the mini player to pause it.
                  </li>
                </ul>
              </Card>
            </section>

            <section id="feedback" className="scroll-mt-24">
              <Card className="p-5 sm:p-6">
                <h2 className="text-xl font-extrabold text-fg">Corrections make it better</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Dangme has three main dialect areas — Ada, Ningo and Prampram — and
                  spelling and tone marks can differ between them. When a translation does
                  not match how you speak, send the form you use and choose your dialect.
                  Corrections are stored continuously, reviewed, and used to improve the
                  translation model and the game vocabulary.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href="/translate"
                    className="rounded-full bg-gradient-to-br from-clay-500 to-clay-700 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Open Translate
                  </Link>
                  <Link
                    href="/app/uploads"
                    className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg transition hover:border-accent hover:text-accent"
                  >
                    Share a material
                  </Link>
                </div>
              </Card>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
