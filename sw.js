const CACHE_NAME = 'kjrseva-ai-pwa-v4.2.2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './kjrseva-icon-192.png',
  './kjrseva-icon-512.png',
  './css/app.css',
  './js/core.js',
  './js/vision-orb.js',
  './js/subagents.js',
  './js/brain.js',
  './js/scholarship.js',
  './js/voice.js',
  './js/helpdesk.js',
  './js/updater-pwa.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // ALWAYS fetch version.json fresh from network so update checks are never stale
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('version.json')) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Network-first for HTML/CSS/JS so GitHub Pages updates arrive immediately; cache fallback offline
  if (req.mode === 'navigate' || /\.(html|css|js)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      })
    )
  );
});
