/* VSLA UG offline service worker.
 *
 * The app is used on cheap Androids with no data bundle, so "offline" has to
 * be true, not hopeful:
 *  - navigations: network-first (a new deploy is picked up when there is
 *    signal) with the cached shell as the offline fallback;
 *  - hashed build assets + fonts: all saved at install, so a screen nobody
 *    has opened yet still opens with no signal; cache-first after that;
 *  - /api/* is never cached — the ledger truth is the server or localStorage;
 *  - a request that is neither online nor cached gets a real offline page
 *    instead of a silent browser error, because users cannot debug a console.
 */
// The build fills these two lines in (vite.config.ts). Empty in development.
const BUILD = 'dev';
const PRECACHE = [];

const CACHE = `vsla-ug-${BUILD}`;
const SHELL = ['/app', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/fonts/material-symbols.woff2'];
// How long a weak signal may hold up opening the app before the saved copy is used.
const SLOW_NETWORK_MS = 4000;

const OFFLINE_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>VSLA UG — offline</title>
<style>body{font-family:system-ui,sans-serif;background:#F6F7F6;color:#141b2b;margin:0;padding:24px}
h1{font-size:20px}p{font-size:15px;line-height:1.5}</style></head>
<body><h1>You are offline</h1>
<p>Open the app again when you have signal. Anything already saved on this phone is safe.</p>
</body></html>`;

const isAsset = (pathname) =>
  pathname.startsWith('/assets/') ||
  pathname.startsWith('/fonts/') ||
  pathname.endsWith('.png') ||
  pathname === '/icon.svg' ||
  pathname === '/manifest.webmanifest';

const isApp = (pathname) => pathname === '/app' || pathname === '/app/';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // One bad entry must not abort the whole install.
      .then((cache) => Promise.allSettled([...SHELL, ...PRECACHE].map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        // Keep the previous version too: a page still open from before the
        // update may ask for one of its screens with no signal.
        const old = keys.filter((k) => k !== CACHE && k.startsWith('vsla-ug-'));
        return Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
      })
      .then(() => self.clients.claim())
  );
});

const putInCache = (request, response) => {
  if (response.ok === false) return; // never keep an error page
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
};

const offlineResponse = () =>
  new Response(OFFLINE_HTML, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });

// This version's copy first, so the page and its files always match. Vary is
// ignored: scripts are asked for with an Origin header that the copy saved at
// install did not have, and would otherwise be reported missing offline.
const saved = (request) =>
  caches
    .open(CACHE)
    .then((cache) => cache.match(request, { ignoreVary: true }))
    .then((hit) => hit || caches.match(request, { ignoreVary: true }));

const openApp = (request) => {
  const network = fetch(request).then((res) => {
    putInCache('/app', res);
    return res;
  });
  const fallback = () => saved('/app').then((hit) => hit || offlineResponse());
  return new Promise((resolve) => {
    const timer = setTimeout(() => saved('/app').then((hit) => hit && resolve(hit)), SLOW_NETWORK_MS);
    network
      .then(resolve)
      .catch(() => fallback().then(resolve))
      .finally(() => clearTimeout(timer));
  });
};

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Never cache the API: the ledger is server + localStorage, not the SW.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (event.request.method !== 'GET') return;

  if (event.request.mode === 'navigate') {
    // Only the app's own address may replace the saved app. The landing page is
    // a different page and is kept under its own address.
    if (isApp(url.pathname)) {
      event.respondWith(openApp(event.request));
      return;
    }
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          putInCache(event.request, res);
          return res;
        })
        .catch(() => saved(event.request).then((hit) => hit || offlineResponse()))
    );
    return;
  }

  // Hashed assets never change under the same name; the rest is refreshed.
  event.respondWith(
    saved(event.request).then((hit) => {
      if (hit && url.pathname.startsWith('/assets/')) return hit;
      const fresh = fetch(event.request)
        .then((res) => {
          putInCache(event.request, res);
          return res;
        })
        .catch(() => hit || Response.error());
      if (hit && isAsset(url.pathname)) event.waitUntil(fresh);
      return hit || fresh;
    })
  );
});
