/* The service worker, kept deliberately small.

   It exists for two reasons and no others: a page in the dock should open
   even when the network is slow, and Chrome will not offer to install without
   one. It is NOT a caching layer for the app's data — the desk's data lives in
   Convex and stale rows served from a cache would be worse than no rows.

   So: the design system bundle, fonts and icons are cached hard because they
   are immutable and large. Documents are network-first with a cached fallback,
   so a deploy is picked up on the next load rather than pinned until somebody
   clears their storage. Anything touching /api or Convex is never cached —
   a cached auth response is a bug with a very long tail. */

/* Bumped when a precached or immutable asset changes its bytes without
   changing its name: /icons/ is served cache-first, so the old artwork would
   outlive the deploy otherwise. */
const VERSION = 'involets-v5';
const SHELL = `${VERSION}-shell`;
const DOCS = `${VERSION}-docs`;

/* Enough to draw something on a cold start with no network. The desk is
   /app; / is the marketing site, which hands a signed-in reader straight on
   to the desk, so it is precached too for the dock icon that still opens it. */
const PRECACHE = [
  '/app',
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((c) => c.addAll(PRECACHE))
      /* A failed precache must not wedge the install — the page works without
         the worker, and a half-installed one is worse than none. */
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function isImmutable(url) {
  return url.pathname.startsWith('/_ds/')
    || url.pathname.startsWith('/icons/')
    || /^\/app\/(avatars|icons|logo|lucide|vendor)\//.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  /* Someone else's origin is not ours to cache — that includes Convex,
     which must never be served from a cache. */
  if (url.origin !== self.location.origin) return;

  /* The API is live by definition. A cached /api/config would pin a reader to
     an old backend, and a cached mail response would be a lie. */
  if (url.pathname.startsWith('/api/')) return;

  /* An app's request to connect is in the address: never kept. */
  if (url.pathname.startsWith('/oauth/')) return;

  if (isImmutable(url)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  /* Everything else — documents, the JSX modules — network first, so a deploy
     lands on the next load. The cache is only there for a dead network. */
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(DOCS).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('/app')))
  );
});
