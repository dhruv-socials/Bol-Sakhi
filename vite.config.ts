import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Writes dist/web/sw.js with the exact list of built files, so the app shell is
 * precached on first load and works offline afterwards. /api is never cached.
 */
function serviceWorker(): Plugin {
  return {
    name: 'bolsakhi-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      // .woff fallbacks are skipped: every browser that runs this app uses the .woff2 files.
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.woff'));
      const files = ['/', ...built.map((f) => `/${f}`), '/manifest.webmanifest', '/icon.svg'];
      const version = Date.now().toString(36);
      const source = `// Generated at build time.
const CACHE = 'bolsakhi-${version}';
const SHELL = ${JSON.stringify([...new Set(files)])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('/')));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  })));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  root: 'web',
  plugins: [react(), serviceWorker()],
  build: { outDir: '../dist/web', emptyOutDir: true },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});
