import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "@/components/motion";
import ToastHost from "@/components/Toasts";
import Pwa from "@/components/Pwa";
import AudioPlayerProvider from "@/components/AudioPlayer";
import AudioRuntime from "@/components/AudioRuntime";
import DevtoolsGuard from "@/components/DevtoolsGuard";
import RoleRouteGuard from "@/components/RoleRouteGuard";
import { SYSTEM_DESCRIPTION, SYSTEM_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100",
  ),
  title: {
    default: `${SYSTEM_NAME} — Dangme language and culture`,
    template: `%s · ${SYSTEM_NAME}`,
  },
  description: SYSTEM_DESCRIPTION,
  keywords: ["Dangme", "Dangbe", "Ghana", "language learning", "translation", "culture"],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: SYSTEM_NAME,
    statusBarStyle: "default",
  },
  openGraph: {
    title: `${SYSTEM_NAME} — Dangme language and culture`,
    description: SYSTEM_DESCRIPTION,
    type: "website",
    siteName: SYSTEM_NAME,
  },
  twitter: {
    card: "summary",
    title: `${SYSTEM_NAME} — Dangme language and culture`,
    description: SYSTEM_DESCRIPTION,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1715" },
  ],
};

/* Runs before first paint so the theme never flashes the wrong colours. */
const THEME_BOOTSTRAP = `(function(){try{var k='dangme-theme';var s=localStorage.getItem(k);var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var m=(s==='dark'||s==='light')?s:(d?'dark':'light');var r=document.documentElement;if(m==='dark'){r.classList.add('dark');}else{r.classList.remove('dark');}r.style.colorScheme=m;}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Andika:ital,wght@0,400;0,700;1,400&display=swap"
          rel="stylesheet"
        />
        {/* crypto.randomUUID shim for non-secure (HTTP) contexts — the Puter.js
            chatbot SDK needs it, and it must run before any SDK code. */}
        <script src="/crypto-polyfill.js" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="min-h-dvh antialiased" suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-fg focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-accent"
        >
          Skip to main content
        </a>
        <AudioPlayerProvider>
          <Providers>
            <div id="main-content" tabIndex={-1}>
              <RoleRouteGuard>{children}</RoleRouteGuard>
            </div>
          </Providers>
        </AudioPlayerProvider>
        <ToastHost />
        <AudioRuntime />
        <Pwa />
        <DevtoolsGuard />
      </body>
    </html>
  );
}
