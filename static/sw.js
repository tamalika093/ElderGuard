/*
 * ElderGuard service worker.
 * Keeps the app shell cached for faster reopening. It cannot guarantee
 * background audio or push delivery without a native app / FCM integration.
 */
const CACHE = 'elderguard-v10';
const SHELL = ['/', '/manifest.json', '/tailwind.js', '/i18n.js', '/features.js'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api/')) return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
