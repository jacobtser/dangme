/** @type {import('next').NextConfig} */
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FLASK = process.env.FLASK_ORIGIN || "http://127.0.0.1:10000";

// `next start` cannot serve a standalone build (Next warns and chunks go
// missing). The Docker image needs standalone output, so make it opt-in and
// keep local `npm run build` + `npm start` on the normal server output.
const standalone = process.env.NEXT_STANDALONE === "1";

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: __dirname,
  ...(standalone ? { output: "standalone" } : {}),
  async headers() {
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(self), geolocation=(), microphone=(self)",
      },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ];
    if (process.env.NODE_ENV === "production") {
      headers.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }
    return [
      { source: "/:path*", headers },
      // Keep service workers/manifests fresh so updates are picked up on open.
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Content-Type", value: "application/manifest+json" }],
      },
      {
        // Retiring worker for old web-keyboard installs: always re-fetched.
        source: "/keyboard-app/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        // The keyboard installer is the one file the site offers to save.
        source: "/download/DangmeKeyboard-1.4.1.apk",
        headers: [
          { key: "Content-Disposition", value: "attachment" },
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // The retired web keyboard now points to the keyboard download page.
      { source: "/keyboard-app", destination: "/download", permanent: false },
      { source: "/keyboard-app/index.html", destination: "/download", permanent: false },
      { source: "/keyboard-app/", destination: "/download", permanent: false },
    ];
  },
  async rewrites() {
    return [
      // JSON API
      { source: "/api/:path*", destination: `${FLASK}/api/:path*` },
      // Flask static assets (images, audio, game JS)
      { source: "/static/:path*", destination: `${FLASK}/static/:path*` },
      // bot11 helper endpoints (csrf, etc.)
      { source: "/bot11/:path*", destination: `${FLASK}/bot11/:path*` },
      // TTS audio — numbers are pronounced by the backend's number engine
      { source: "/tts", destination: `${FLASK}/tts` },
      // Orature media (audio / video / transcripts)
      { source: "/orature/:path*", destination: `${FLASK}/orature/:path*` },
      // Auth forms (Flask session login/register/logout)
      { source: "/auth/:path*", destination: `${FLASK}/:path*` },
      // Email confirmation link from Flask (verifies, then redirects to /login)
      { source: "/confirm-email/:path*", destination: `${FLASK}/confirm-email/:path*` },
      // Note: /reset-password/[token] is a real Next page (app/reset-password),
      // which calls POST /bot11/api/reset-password. No rewrite needed.
    ];
  },
};

export default nextConfig;
