/* Anno Mundi service worker (Phase 16a): plays offline after one visit. Hand-written, no packages.
 * The build fills in VERSION and SHELL (every file the game needs to start).
 * - The shell is stored when the worker installs; a new version waits until the player reloads.
 * - The page: the stored copy, so the game opens however slow the network is (owner report,
 *   28 December 2026: it used to wait for the newest version). The browser looks for a new version
 *   in the background; once that is stored whole, the next start uses it (pwa.ts).
 * - Everything else: the stored copy first. Files that are not stored yet (pictures, music) are
 *   stored as they are used, and refreshed in the background.
 */
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
const CACHE = `anno-shell-${VERSION}`;
const RUNTIME = 'anno-runtime';

/** Files with a content hash in their name never change. */
const hashed = (url) => /\/assets\//.test(url);

/**
 * Stores every file of this version. What an earlier version already stored under the same name is
 * taken from there, so an update downloads only what changed.
 */
async function store() {
  const cache = await caches.open(CACHE);
  await Promise.all(
    SHELL.map(async (u) => {
      const had = hashed(u) && (await caches.match(u, { ignoreVary: true }));
      const res = had || (await fetch(new Request(u, hashed(u) ? {} : { cache: 'reload' })));
      if (!res.ok) throw new Error(`${u}: ${res.status}`);
      await cache.put(u, res);
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(store());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('anno-shell-') && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
  // Asked by a page that has just opened. Not while another tab plays on with the older files.
  if (event.data === 'skipWaitingIfAlone')
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((open) => {
        if (open.length <= 1) return self.skipWaiting();
        // The page stands back until it knows (pwa.ts); older versions send no port.
        event.ports[0]?.postMessage('another tab is open');
      }),
    );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Music is fetched in ranges; leave those to the browser.
  if (req.headers.has('range')) return;
  if (req.mode === 'navigate') {
    // The stored game at once, however slow the network is. (Other pages come from the network.)
    const path = new URL(req.url).pathname;
    const home = new URL('./', self.location).pathname;
    if (path !== home && path !== `${home}index.html`) return;
    event.respondWith(
      caches
        .open(CACHE)
        .then((c) => c.match('./index.html', { ignoreVary: true }))
        .then((hit) => hit || fetch(req)),
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => {
      // Files with a content hash in their name never change: no need to fetch them again.
      if (hit && hashed(req.url)) return hit;
      const net = fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(RUNTIME).then((c) => c.put(req, copy));
          }
          return res;
        })
        // Offline and never stored: a plain network error (never "no answer").
        .catch(() => hit || Response.error());
      return hit || net;
    }),
  );
});
