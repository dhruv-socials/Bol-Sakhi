/* Bol Sakhi service worker — app-shell caching for offline worker use.
 * - Never caches /api/* (authenticated data lives in IndexedDB, written by the app itself).
 * - Worker pages: network-first (3s), falling back to the cached shell.
 * - Build assets (/_next/static): cache-first (immutable, content-hashed).
 */
const VERSION = "bs-v2";
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const WORKER_ROUTES = ["/w", "/w/talk", "/w/tasks", "/w/beneficiaries", "/w/records", "/w/settings", "/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(warm().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => /^bs-v\d+-/.test(k) && !k.startsWith(VERSION + "-")).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function warm() {
  // Fetch each worker route and cache the hashed JS/CSS it references, so screens open offline.
  const shell = await caches.open(SHELL);
  const assets = await caches.open(ASSETS);
  const pages = await Promise.allSettled(WORKER_ROUTES.map(async (route) => {
    const response = await fetch(route, { credentials: "same-origin" });
    if (!response.ok || response.redirected) return [];
    await shell.put(route, response.clone());
    const html = await response.text();
    return html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [];
  }));
  const urls = new Set(pages.flatMap((page) => page.status === "fulfilled" ? page.value : []));
  await Promise.allSettled([...urls].map(async (url) => { if (!(await assets.match(url))) await assets.add(url); }));
}

self.addEventListener("message", (event) => {
  if (event.data === "warm") event.waitUntil(warm());
  if (event.data === "clear") event.waitUntil(caches.delete(SHELL));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)); }

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API responses

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(
      caches.open(ASSETS).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (req.mode === "navigate" && (url.pathname === "/w" || url.pathname.startsWith("/w/") || url.pathname === "/offline")) {
    event.respondWith(
      (async () => {
        const c = await caches.open(SHELL);
        try {
          const res = await Promise.race([fetch(req), timeout(3000)]);
          if (res.ok && !res.redirected) c.put(url.pathname, res.clone());
          return res;
        } catch (_) {
          return (await c.match(url.pathname)) || (await c.match("/w")) || (await c.match("/offline")) || Response.error();
        }
      })(),
    );
  }
});
