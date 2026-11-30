import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import { Card, IconTile, LinkButton } from "@/components/ui";

export const metadata = {
  title: "Use the app offline · Kwēnɔ̄kĩ́",
  description:
    "Use Dangme study materials, pictures and audio inside the app, including on weak connections.",
};

export default function DownloadPage() {
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="flex items-center gap-3">
          <IconTile size="lg">📱</IconTile>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
              Offline &amp; access
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">
              Use Kwēnɔ̄kĩ́ inside the app
            </h1>
            <p className="mt-2 max-w-2xl text-muted">
              Pictures, audio and study materials are meant to be used inside the site. Open
              them here, and the app keeps what you have already used so it loads quickly the
              next time.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <p className="text-sm font-bold text-fg">Install as an app</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              On Android or desktop Chrome, use the browser install prompt. On iPhone, open
              the Share menu and choose <span className="font-semibold text-fg">Add to Home Screen</span>.
              The installed app opens full screen and keeps your place.
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-bold text-fg">Pictures and audio</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Study pictures open in a large view inside the app. Orature audio plays in the
              mini player and can keep playing while you move around. After you open a page or
              picture once, the browser keeps it for offline use where possible.
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-bold text-fg">Dangme keyboard</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Need the special characters? Use the web keyboard inside the app. It works on
              phone and desktop and does not need a separate install.
            </p>
            <div className="mt-4">
              <LinkButton href="/app/keyboard" variant="secondary" size="sm">
                Open keyboard
              </LinkButton>
            </div>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-bold text-fg">Learning materials</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Worksheets, pictures and recordings shared by the community open in the browser.
              They stay inside the site so they can be reviewed and kept safe for learners.
            </p>
            <div className="mt-4">
              <LinkButton href="/app/uploads" variant="secondary" size="sm">
                Open materials
              </LinkButton>
            </div>
          </Card>
        </div>

        <Card className="mt-6 p-5">
          <p className="text-sm font-bold text-fg">Need help?</p>
          <p className="mt-1 text-sm leading-6 text-muted">
            The{" "}
            <Link href="/tutorial" className="font-semibold text-accent hover:underline">
              tutorial
            </Link>{" "}
            walks through every module, including offline use, messages, uploads and
            corrections.
          </p>
        </Card>
      </main>
    </div>
  );
}
