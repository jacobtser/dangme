const CACHE_NAME = "dangme-kannelo-v2";
const STATIC_CACHE = "dangme-static-v2";
const MEDIA_CACHE = "dangme-media-v2";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const keep = new Set([CACHE_NAME, STATIC_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

const MEDIA_EXTENSIONS = /\.(png|jpe?g|webp|gif|svg|avif|mp3|wav|m4a|ogg|opus|webm)$/i;

function isMedia(request, url) {
  return (
    request.destination === "image" ||
    request.destination === "audio" ||
    request.destination === "video" ||
    MEDIA_EXTENSIONS.test(url.pathname)
  );
}

/** Immutable Next.js chunks: serve from cache, fill it once. */
async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.status === 200) {
    cache.put(request, response.clone());
  }
  return response;
}

/** Pictures: show the cached copy at once, refresh it in the background. */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(MEDIA_CACHE);
  const hit = await cache.match(request, { ignoreVary: true });
  const network = fetch(request)
    .then((response) => {
      if (response.ok && response.status === 200) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);
  return hit || (await network) || Response.error();
}

/**
 * Audio: keep streaming online, and quietly store the whole file the first
 * time so the story still plays when the connection drops.
 *
 * Media elements send `Range` requests. Those must go to the network so
 * seeking works; a separate full fetch fills the offline cache.
 */
async function audioNetworkFirst(request, url) {
  const cache = await caches.open(MEDIA_CACHE);
  const hit = await cache.match(url.href, { ignoreVary: true });

  if (!hit) {
    // Prime the cache without a Range header, in the background.
    fetch(url.href)
      .then((response) => {
        if (response.ok && response.status === 200) cache.put(url.href, response.clone());
      })
      .catch(() => {});
  }

  try {
    return await fetch(request);
  } catch (error) {
    if (hit) return hit;
    throw error;
  }
}

/** Pages and everything else: fresh when possible, cached when offline. */
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const hit = await cache.match(request, { ignoreVary: true });
    if (hit) return hit;
    if (request.mode === "navigate") {
      const shell = await cache.match("/", { ignoreVary: true });
      if (shell) return shell;
      return new Response(
        "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Offline</title><body style='font-family:system-ui;padding:2rem;line-height:1.6'><h1>You are offline</h1><p>This page has not been saved yet. Reconnect and open it once, then it will work offline.</p><p><a href='/'>Try the home page</a></p>",
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
    throw error;
  }
}

// Runtime caching keeps pictures, audio and app pages usable inside the site.
// Nothing here exposes a download-to-device control.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API/auth/backend-proxied routes.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/bot11/") ||
    url.pathname.startsWith("/tts") ||
    url.pathname.startsWith("/download/")
  ) {
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(event.request));
    return;
  }

  if (isMedia(event.request, url)) {
    if (event.request.headers.has("range") || event.request.destination === "audio") {
      event.respondWith(audioNetworkFirst(event.request, url));
    } else {
      event.respondWith(staleWhileRevalidate(event.request));
    }
    return;
  }

  event.respondWith(networkFirst(event.request));
});
