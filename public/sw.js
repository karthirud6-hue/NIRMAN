// Nirman service worker: makes the app installable and lets the app shell open without a connection.
//
// Deliberately minimal and safe:
//   * Only same-origin GET requests are handled. Supabase (data, auth, files) is a different origin,
//     so business data, signed file links and every write ALWAYS go to the network: nothing financial
//     is cached or queued offline.
//   * Page loads are network-first, so a new deployment is picked up immediately; the cached shell
//     is used only when the network fails.
//   * Built assets have content hashes in their names, so they're cached on first use and never change.
const SHELL = 'nirman-shell-v2';
const ASSETS = 'nirman-assets-v2';
const MAX_ASSETS = 80;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.add('/')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(k);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put('/', copy));
          }
          return res;
        })
        .catch(() => caches.match('/', { cacheName: SHELL }).then((r) => r || Response.error())),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        // The host answers unknown paths with index.html (SPA fallback); never cache that as an asset.
        if (res.ok && !(res.headers.get('Content-Type') ?? '').includes('text/html')) {
          await cache.put(req, res.clone());
          trim(cache);
        }
        return res;
      }),
    );
  }
});
