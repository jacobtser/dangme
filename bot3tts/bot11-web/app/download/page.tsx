import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";

export const metadata: Metadata = {
  title: "Download the Dangme keyboard",
  description: "Install the Dangme keyboard to type ɛ, ɔ and tone marks in any app.",
};

const APK = "/download/DangmeKeyboard-1.4.1.apk";
const SHA256 = "4FFF37EC742ED59CFB06C58D7F830CF2B1B0B44F8BFF455F1AFB6A448D45898E";

export default function DownloadPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-bold text-fg">Download the Dangme keyboard</h1>
        <p className="mt-2 text-muted">
          Type Dangme letters such as ɛ, ɔ and tone marks in WhatsApp, messages, documents and
          every other app on your phone.
        </p>

        <section aria-labelledby="android" className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="android" className="text-xl font-bold text-fg">Android</h2>
          <p className="mt-1 text-sm text-muted">Version 1.4.1, about 1.9 MB.</p>
          <a
            href={APK}
            download
            className="mt-4 inline-flex items-center justify-center rounded-xl bg-accent px-6 py-3 font-bold text-on-accent transition-colors hover:bg-accent-strong"
          >
            Download for Android
          </a>
          <ol className="mt-5 list-decimal space-y-2 pl-6 leading-7 text-fg">
            <li>
              Open the downloaded file. If Android asks, allow installs from your browser. After the keyboard is
              installed, you can turn that permission off again in the same setting.
            </li>
            <li>Open Settings, then System, then Keyboard (or Languages and input).</li>
            <li>Turn on Dangme Keyboard.</li>
            <li>In any app, tap the keyboard icon at the bottom of the screen and choose Dangme Keyboard.</li>
          </ol>
          <details className="mt-4 text-sm text-muted">
            <summary className="cursor-pointer font-bold text-fg">Check the file (optional)</summary>
            <p className="mt-2">SHA-256 checksum of the installer:</p>
            <code className="mt-1 block break-all rounded-lg bg-elevated px-3 py-2 text-xs text-fg">{SHA256}</code>
          </details>
        </section>

        <section aria-labelledby="iphone" className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="iphone" className="text-xl font-bold text-fg">iPhone and iPad</h2>
          <p className="mt-1 text-muted">
            Coming soon. Until then, use the Dangme letter buttons inside Translate, Speech and
            Dangme Buddy.
          </p>
        </section>
      </main>
    </div>
  );
}
