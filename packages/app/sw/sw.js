/* Anno Mundi service worker (Phase 16a): plays offline after one visit. Hand-written, no packages.
 * The build fills in VERSION and SHELL (every file the game needs to start).
 * - The shell is stored when the worker installs; a new version waits until the player reloads.
 * - Pages: the network first (to find new versions), the stored copy when offline.
 * - Everything else: the stored copy first. Files that are not stored yet (pictures, music) are
 *   stored as they are used, and refreshed in the background.
 */
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
const CACHE = `anno-shell-${VERSION}`;
const RUNTIME = 'anno-runtime';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))),
  );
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
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Music is fetched in ranges; leave those to the browser.
  if (req.headers.has('range')) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() =>
          caches
            .match('./index.html', { ignoreSearch: true, ignoreVary: true })
            .then((hit) => hit || Response.error()),
        ),
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => {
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
      // Files with a content hash in their name never change: no need to fetch them again.
      if (hit && /\/assets\//.test(req.url)) return hit;
      return hit || net;
    }),
  );
});
