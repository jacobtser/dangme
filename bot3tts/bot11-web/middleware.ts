import { NextResponse, type NextRequest } from "next/server";
/**
 * Every path below is proxied to the Flask backend (see next.config.mjs).
 * When that backend is not running the proxy fails and Next.js answers with a
 * bare "Internal Server Error". This middleware probes the backend first and,
 * if it is unreachable, returns a friendly page explaining how to start it.
 *
 * Middleware runs before rewrites, so it intercepts these requests first.
 */
const DEFAULT_BACKEND = "http://127.0.0.1:10000";
const BACKEND = (process.env.FLASK_ORIGIN || DEFAULT_BACKEND).replace(/\/+$/, "");

/**
 * next.config.mjs bakes its rewrite destinations at build time (always the
 * default :10000). When the launcher starts Flask on a different port it sets
 * FLASK_ORIGIN; in that case middleware does the proxying itself, using the
 * runtime value. With the default port the baked rewrites are used unchanged.
 */
const DYNAMIC_PROXY = BACKEND !== DEFAULT_BACKEND;

/**
 * Hosts that may reach the app through the cloudflared tunnel while it is
 * still warming up. A brand new quick-tunnel hostname is not resolvable for
 * a few seconds, which makes the backend health probe fail and would
 * otherwise flash the "backend offline" page at a first-time visitor.
 */
const TUNNEL_HOST = /\.trycloudflare\.com$/i;

export const config = {
  matcher: [
    "/api/:path*",
    "/auth/:path*",
    "/bot11/:path*",
    "/static/:path*",
    "/tts",
    "/orature/:path*",
    "/confirm-email/:path*",
  ],
};

/** Proxy a matched request to Flask (same path mapping as next.config.mjs). */
function proxyToBackend(req: NextRequest) {
  let path = req.nextUrl.pathname;
  // /auth/login -> Flask /login (the baked rewrite strips the /auth prefix).
  if (path === "/auth" || path.startsWith("/auth/")) {
    path = path.slice("/auth".length) || "/";
  }
  return NextResponse.rewrite(new URL(path + req.nextUrl.search, BACKEND));
}

// Trust a successful probe for a few seconds so we don't hit the backend on
// every single request.
let lastHealthy = 0;
const HEALTHY_TTL_MS = 5000;

/**
 * Probe the backend. IMPORTANT: any HTTP response — even a 503 "degraded"
 * /health page — means the server is up and reachable. Only a network
 * failure (connection refused / timeout) counts as offline.
 */
async function probeBackend(): Promise<boolean> {
  const controller = new AbortController();
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(BACKEND);
  const timer = setTimeout(() => controller.abort(), isLocal ? 5000 : 12000);
  try {
    await fetch(`${BACKEND}/health`, { signal: controller.signal, cache: "no-store" });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function backendIsUp(): Promise<boolean> {
  if (Date.now() - lastHealthy < HEALTHY_TTL_MS) return true;

  if (await probeBackend()) {
    lastHealthy = Date.now();
    return true;
  }
  // A single miss can just mean the backend is busy (e.g. mid speech
  // synthesis, or loading its model). Retry once before declaring it offline.
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (await probeBackend()) {
    lastHealthy = Date.now();
    return true;
  }
  return false;
}

function offlinePage(): string {
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(BACKEND);
  const title = isLocal ? "Backend offline - Kwēnɔ̄kĩ́" : "Server starting - Kwēnɔ̄kĩ́";
  const badge = isLocal ? "Backend offline" : "Server starting";
  const heading = isLocal ? "The app server isn't running" : "The app server is waking up";
  const body = isLocal
    ? `The web frontend is fine, but it couldn't reach the Flask backend it depends on at <code>${BACKEND}</code>. Logins, translations and games all need it.`
    : `The app is connecting to its server. This can take a moment on first load. Please try again shortly.`;
  const fix = isLocal
    ? `<p><strong>To fix it:</strong> open the project root (the folder that contains <code>app.py</code>) and double-click <code>start-app.bat</code>.</p>
    <p>Wait for the line <code>Running on ${BACKEND}</code>, then reload this page.</p>`
    : `<p>Please wait a few seconds, then tap <strong>Retry</strong>. If it keeps happening, check your connection and try again.</p>`;
  const autoRefresh = isLocal ? "" : `<meta http-equiv="refresh" content="8" />`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${autoRefresh}
<title>${title}</title>
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100dvh; display: grid; place-items: center;
    font: 16px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    background: #f7f4f0; color: #2b2521; padding: 24px;
  }
  .card {
    max-width: 560px; width: 100%; background: #fff; border: 1px solid #e7ded5;
    border-radius: 16px; padding: 28px 28px 24px;
    box-shadow: 0 10px 30px rgba(60, 40, 20, .08);
  }
  .badge {
    display: inline-flex; align-items: center; gap: 8px; font-size: 13px;
    font-weight: 600; color: #9a3412; background: #fff1e6;
    border: 1px solid #fbd6bb; border-radius: 999px; padding: 5px 12px;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #ea580c; }
  h1 { font-size: 22px; margin: 16px 0 8px; }
  p { margin: 8px 0; color: #4b423b; }
  code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; }
  pre {
    background: #f3efea; border: 1px solid #e7ded5; border-radius: 10px;
    padding: 12px 14px; overflow-x: auto; margin: 10px 0;
  }
  .row { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 18px; }
  .btn {
    display: inline-block; border: 0; cursor: pointer; text-decoration: none;
    font: inherit; font-weight: 600; padding: 10px 16px; border-radius: 10px;
  }
  .primary { background: #b45309; color: #fff; }
  .primary:hover { background: #92400e; }
  .ghost { background: #f3efea; color: #2b2521; border: 1px solid #e7ded5; }
  .hint { margin-top: 16px; font-size: 13px; color: #6b6259; }
  @media (prefers-color-scheme: dark) {
    body { background: #1c1917; color: #f2ede8; }
    .card { background: #262220; border-color: #3a332e; box-shadow: none; }
    p { color: #cfc6bd; }
    pre { background: #1c1917; border-color: #3a332e; }
    .badge { background: #3a2317; border-color: #5c3319; color: #fdba74; }
    .ghost { background: #1c1917; color: #f2ede8; border-color: #3a332e; }
    .hint { color: #a89e94; }
  }
</style>
</head>
<body>
  <main class="card">
    <span class="badge"><span class="dot"></span> ${badge}</span>
    <h1>${heading}</h1>
    <p>${body}</p>
    ${fix}
    <div class="row">
      <button class="btn primary" onclick="location.reload()">Retry</button>
      <a class="btn ghost" href="/">Go to home</a>
    </div>
  </main>
</body>
</html>`;
}

const LOCAL_BACKEND = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(BACKEND);

export async function middleware(req: NextRequest) {
  // A deployed backend is proxied straight away. Probing its /health first
  // added a Vercel-to-Render round trip to every API call and every picture,
  // and the answer did not change what happened next.
  if (!LOCAL_BACKEND) {
    return DYNAMIC_PROXY ? proxyToBackend(req) : NextResponse.next();
  }

  const tunnel = TUNNEL_HOST.test(req.headers.get("host") ?? "");
  if (tunnel) {
    return DYNAMIC_PROXY ? proxyToBackend(req) : NextResponse.next();
  }

  if (await backendIsUp()) {
    return DYNAMIC_PROXY ? proxyToBackend(req) : NextResponse.next();
  }

  // For deployed backends (e.g. Render free), a probe miss is often a cold
  // start. Proxy through so the real request can wake the server instead of
  // blocking the user with an offline page.
  if (DYNAMIC_PROXY) {
    return proxyToBackend(req);
  }

  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/") || pathname.startsWith("/bot11/")) {
    const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(BACKEND);
    return NextResponse.json(
      {
        error: "backend_offline",
        message: isLocal
          ? `The Flask backend at ${BACKEND} is not running. Double-click start-app.bat in the project root (the folder containing app.py), then try again.`
          : "The app server is starting up or temporarily unavailable. Please wait a moment and try again.",
      },
      { status: 503, headers: { "cache-control": "no-store", ...(isLocal ? {} : { "Retry-After": "8" }) } },
    );
  }

  const isLocalBackend = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(BACKEND);
  return new NextResponse(offlinePage(), {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      ...(isLocalBackend ? {} : { "Retry-After": "8" }),
    },
  });
}