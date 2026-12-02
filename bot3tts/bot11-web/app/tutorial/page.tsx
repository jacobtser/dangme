import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { SUBJECTS } from "@/lib/games";

export const metadata: Metadata = {
  title: "How to use the app",
  description: "Step-by-step help for every part of Kwēnɔ̄kĩ́.",
};

type Guide = {
  id: string;
  title: string;
  href: string;
  what: string;
  steps: string[];
  note?: string;
};

const GUIDES: Guide[] = [
  {
    id: "translate",
    title: "Translate",
    href: "/translate",
    what: "Turn English into Dangme or Dangme into English, hear the result, and help correct it.",
    steps: [
      "Check the direction at the top of the box, for example English to Dangme. Press Swap to reverse it.",
      "Type or paste your text. To speak English instead, press Speak English and talk.",
      "Leave the translation version on Version 2 unless you want to compare with Version 1.",
      "Press Translate. Long text is split into sentences and joined back together.",
      "Press Listen to hear the Dangme, or Copy to use it somewhere else.",
      "Under the result you see where it came from: the Dangme corpus, or the model with how sure it is. Other recorded forms (other dialects and spellings) or the model's next-best translations are listed too.",
      "You can leave the page while it translates. Come back and the result is waiting.",
      "If something is wrong, press Suggest a better translation. Write your version, choose the dialect if it is Ada, Ningo or Prampram, and send it.",
    ],
    note: "Every correction is saved for the team. Accepted ones appear under Suggested by speakers for everyone.",
  },
  {
    id: "study",
    title: "Study",
    href: "/app/study",
    what: "Reference pages for the sounds of Dangme, numbers, example sentences, money and a picture library.",
    steps: [
      "Choose a tab: Phonetics, Numbering, Examples, Currency or Pictures.",
      "Tap any Dangme letter, syllable or word to hear it.",
      "In Pictures, pick a category or search, then tap a picture. It opens full screen with its Dangme and English names underneath.",
      "Swipe left or right to move to the next picture. Tap × to close.",
      "To use Study without a connection, press Save Study for offline at the top. Tick the picture library too if you are on Wi-Fi.",
    ],
  },
  {
    id: "games",
    title: "Games",
    href: "/app",
    what: "Short rounds that practise words, sounds, numbers and grammar. Every game has five levels.",
    steps: [
      "Open Games and choose a game from any subject.",
      "Leave the level on Auto and it moves up when you answer at least 80% of a round correctly.",
      "When you get an answer wrong, the correct one is shown so you learn it.",
      "Finish a round to save your score to the leaderboard.",
    ],
    note: "In Number race you can tap a number and then its Dangme word, or draw a line between them with your finger.",
  },
  {
    id: "orature",
    title: "Orature",
    href: "/app/orature",
    what: "Dangme stories told by Kenney Nyanya, one of them as a full lesson in Dangme and English.",
    steps: [
      "Open Orature and choose a story.",
      "Press Listen. A small player appears at the bottom of the screen.",
      "Use the controls to go back or forward 10 seconds, jump to the previous or next story, or change the speed.",
      "Keep using the app while the story plays: the player stays at the bottom of every page (tap its title for all the controls), and on most phones it keeps playing with the screen off.",
      "Press Comments to read what others said about the story, reply to them, or add your own.",
    ],
    note: "The player needs an internet connection the first time a story plays. Stories you have played once also play offline.",
  },
  {
    id: "speech",
    title: "Speech",
    href: "/app/speech",
    what: "Type Dangme text and hear it read aloud.",
    steps: [
      "Type or paste Dangme text. Open Dangme characters to add letters such as ɛ, ɔ and tone marks.",
      "Choose Slower, Normal or Faster.",
      "Press Generate speech, then replay as often as you like.",
    ],
  },
  {
    id: "look-tell",
    title: "Look & Tell",
    href: "/app/look-tell",
    what: "Use your phone camera to learn the Dangme name of an object, or to read and translate printed text.",
    steps: [
      "Choose Object to name a thing, or Text to read a page or sign.",
      "Choose Back camera or Front camera. If your phone asks, allow the camera.",
      "Point at one clear object and press Capture, or fill the frame with the text and press Read text.",
      "In Text mode, tick Also translate to Dangme if you want a translation as well.",
      "Press Hear it to listen to the result.",
    ],
    note: "Good light and a steady hand give the best results. You can also choose a photo from your gallery.",
  },
  {
    id: "buddy",
    title: "Dangme Buddy",
    href: "/app/chat",
    what: "A practice partner you can write to in English or Dangme. It answers questions about words and phrases.",
    steps: [
      "Type a question, for example How do I say thank you?",
      "Press the speaker on a reply to hear the Dangme.",
      "Check important phrases with a Dangme speaker. Dangme Buddy can make mistakes.",
    ],
  },
  {
    id: "keyboard",
    title: "Dangme keyboard",
    href: "/tutorial#keyboard",
    what: "Install the Dangme keyboard on your Android or iPhone/iPad to type ɛ, ɔ and tone marks in any app.",
    steps: [
      "Android: download the APK below, open it, install it, then turn on Dangme Keyboard in your phone's keyboard settings.",
      "iPhone/iPad: download the unsigned IPA below, install it with Sideloadly or AltStore, trust the developer certificate, then add Dã́ngme Keyboard in Settings → General → Keyboard → Keyboards.",
      "The iOS build is unsigned (v1.3). A free Apple ID signature lasts 7 days (re-sideload to renew); a paid Apple Developer account lasts about 1 year.",
      "Inside this app you can also use the Dangme letter buttons in Translate, Speech and Dangme Buddy.",
    ],
    note: "iOS keyboards are normally disabled in secure text fields by system design. If the keyboard was installed before and needs reinstalling, use the same IPA and re-sideload it.",
  },
  {
    id: "messages",
    title: "Messages and notifications",
    href: "/app/messages",
    what: "Private conversations with other learners and the team.",
    steps: [
      "Open Messages and search for a person by name.",
      "Write your message and press Send.",
      "When someone writes to you, replies to your comment or answers your idea, the bell at the top shows a number. Tap it to go straight there.",
    ],
  },
  {
    id: "materials",
    title: "Shared materials",
    href: "/app/uploads",
    what: "Share Dangme worksheets, pictures, documents and recordings for review.",
    steps: [
      "Open Shared materials and fill in the upload form.",
      "Give it a title and a short description, then attach the file (up to 12 MB).",
      "Choose who can see it: everyone after review, or only the development team.",
      "The team reviews every upload. You get a notification when it is accepted or declined.",
    ],
    note: "Materials open inside the app. They cannot be downloaded to a device.",
  },
  {
    id: "ideas",
    title: "Ideas",
    href: "/ideas",
    what: "Tell the team what to build, improve or fix in the app.",
    steps: [
      "Open Ideas and press Suggest an idea.",
      "Choose the part of the app and the kind of idea, then say what happens now and what should happen instead.",
      "Vote for other ideas you agree with. The most-voted ideas are read first.",
      "The team marks each idea as planned, being built, done or declined, and you are notified.",
    ],
  },
  {
    id: "calendar",
    title: "Calendar",
    href: "/calendar",
    what: "Day and month names in Dangme with Ghana's public holidays and other observances.",
    steps: [
      "On the home page, tap any coming holiday to open the calendar on that day.",
      "Tap a marked day to read about it and see the Dangme greeting for it.",
    ],
  },
];

const OFFLINE = [
  "Add the app to your home screen. On Android, use the Add to home screen message or the browser menu. On iPhone, tap Share, then Add to Home Screen.",
  "Pages, pictures and stories you have opened once stay available when you lose your connection.",
  "Translation, Look & Tell, messages and uploads need a connection.",
];

export default function TutorialPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav active="tutorial" />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-bold text-fg">How to use the app</h1>
        <p className="mt-1 max-w-2xl text-muted">
          Short steps for every part of Kwēnɔ̄kĩ́. Start with Translate or Games, then explore the rest
          at your own pace.
        </p>

        <div className="mt-8 grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav aria-label="Contents" className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-sm font-bold text-subtle">Contents</p>
            <ul className="mt-2 columns-2 gap-4 text-sm sm:columns-3 lg:columns-1">
              {GUIDES.map((guide) => (
                <li key={guide.id} className="break-inside-avoid py-1">
                  <a href={`#${guide.id}`} className="font-semibold text-fg hover:text-accent">
                    {guide.title}
                  </a>
                </li>
              ))}
              <li className="py-1">
                <a href="#offline" className="font-semibold text-fg hover:text-accent">
                  Using it offline
                </a>
              </li>
            </ul>
          </nav>

          <div className="min-w-0">
            {GUIDES.map((guide) => (
              <section
                key={guide.id}
                id={guide.id}
                aria-labelledby={`${guide.id}-title`}
                className="scroll-mt-24 border-b border-line pb-8 pt-2 [&+section]:pt-8"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2 id={`${guide.id}-title`} className="text-2xl font-bold text-fg">
                    {guide.title}
                  </h2>
                  <Link href={guide.href} className="text-sm font-bold text-accent hover:underline">
                    Open {guide.title.split(" and ")[0]}
                  </Link>
                </div>
                <p className="mt-1 text-muted">{guide.what}</p>
                <ol className="mt-4 list-decimal space-y-2 pl-6 leading-7 text-fg marker:font-bold marker:text-subtle">
                  {guide.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {guide.note ? (
                  <p className="mt-4 rounded-xl bg-elevated px-4 py-3 text-sm text-fg">{guide.note}</p>
                ) : null}
                {guide.id === "keyboard" ? (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <a
                      href="/download/DangmeKeyboard-1.4.1.apk"
                      className="inline-flex items-center rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-fg hover:border-accent hover:text-accent"
                    >
                      Download for Android (APK v1.4.1)
                    </a>
                    <a
                      href="/download/DangmeKeyboard-unsigned.ipa"
                      className="inline-flex items-center rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-fg hover:border-accent hover:text-accent"
                    >
                      Download for iPhone/iPad (IPA v1.3)
                    </a>
                  </div>
                ) : null}
                {guide.id === "games" ? (
                  <details className="mt-4">
                    <summary className="cursor-pointer font-bold text-fg">Every game, by subject</summary>
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                      {SUBJECTS.map((subject) => (
                        <div key={subject.key}>
                          <p className="font-bold text-fg">{subject.title}</p>
                          <ul className="mt-1 text-sm text-muted">
                            {subject.games.map((game) => (
                              <li key={game.key}>
                                <Link href={game.href} className="hover:text-accent">
                                  {game.title}
                                </Link>
                                : {game.desc}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </section>
            ))}

            <section id="offline" aria-labelledby="offline-title" className="scroll-mt-24 pt-8">
              <h2 id="offline-title" className="text-2xl font-bold text-fg">
                Using it offline
              </h2>
              <ul className="mt-4 list-disc space-y-2 pl-6 leading-7 text-fg">
                {OFFLINE.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="mt-6 text-muted">
                Still stuck? Send the team a message from{" "}
                <Link href="/app/messages" className="font-bold text-accent hover:underline">
                  Messages
                </Link>{" "}
                or suggest a fix in{" "}
                <Link href="/ideas" className="font-bold text-accent hover:underline">
                  Ideas
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
