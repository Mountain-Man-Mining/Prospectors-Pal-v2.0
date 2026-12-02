// Prospectors Pal service worker.
// - Pages: network first, so a new deploy is picked up on the next launch;
//   the cached copy is used only when there's no signal.
// - /assets/*: file names change every build, so cache-first is safe.
// - /api/*: never cached.
const SHELL = 'pp-shell-v1';
const ASSETS = 'pp-assets-v1';
const PRECACHE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  // allSettled: one missing file must not break the whole install.
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    await Promise.allSettled(PRECACHE.map((u) => shell.add(u)));
    // Also cache the current build's JS/CSS so the first offline launch works.
    try {
      const html = await (await shell.match('/'))?.text();
      const files = [...(html || '').matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      const assets = await caches.open(ASSETS);
      await Promise.allSettled(files.map((u) => assets.add(u)));
    } catch { /* best effort */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== ASSETS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh.ok) (await caches.open(SHELL)).put('/', fresh.clone());
        return fresh;
      } catch {
        return (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) (await caches.open(ASSETS)).put(req, res.clone());
      return res;
    })());
    return;
  }

  event.respondWith((async () => {
    const hit = await caches.match(req);
    const net = fetch(req).then(async (res) => {
      if (res.ok) (await caches.open(SHELL)).put(req, res.clone());
      return res;
    }).catch(() => hit || Response.error());
    return hit || net;
  })());
});
