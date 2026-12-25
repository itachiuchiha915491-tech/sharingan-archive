const CACHE_NAME = 'dojutsu-archive-v1';
const ASSETS = [
  '/sharingan-archive/',
  '/sharingan-archive/index.html',
  '/sharingan-archive/css/styles.css',
  '/sharingan-archive/js/dojutsu-data.js',
  '/sharingan-archive/js/audio-engine.js',
  '/sharingan-archive/js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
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
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
