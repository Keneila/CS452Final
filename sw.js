/* Service worker: keeps the app's own files (HTML, CSS, JavaScript) on this device so the app opens
   without internet. Registered by src/main.js.

   It never stores anything from /api. Personal data for offline use is handled by the app itself
   (SyncedDAOFactory for beta accounts, localStorage for device-only ones), so signing out can clear it.

   Files are fetched from the network first, so changes show up right away when online, and the
   saved copy is used when the network fails or takes more than a few seconds. */
const CACHE = 'mm-app-v2';
const CORE = ['./', 'index.html', 'style.css', 'src/main.js'].concat([400, 500, 600, 700, 800].map((w) => 'fonts/figtree-latin-' + w + '-normal.woff2'));
const WAIT_MS = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const appFile = (url) => url.origin === self.location.origin && !url.pathname.startsWith('/api/');

// The page sends the files it loaded the first time (before this worker was running), so every
// module is saved even though the worker didn't see those requests.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'cache' || !Array.isArray(e.data.urls)) return;
  const urls = e.data.urls.filter((u) => { try { return appFile(new URL(u)); } catch (err) { return false; } });
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(urls.map((u) => c.add(u).catch(() => {})))));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !appFile(new URL(req.url))) return; // the server API and other sites go straight through
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('slow')), WAIT_MS))]);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const saved = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
    if (saved) return saved;
    if (req.mode === 'navigate') {
      const page = (await cache.match('index.html')) || (await cache.match('./'));
      if (page) return page;
    }
    throw err;
  }
}
