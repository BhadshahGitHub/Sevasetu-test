/* SevaSetu service worker — offline-first shell with network-first JS/CSS */
const CACHE = 'sevasetu-v13';
const SHELL = [
  './', './index.html', './request.html', './dashboard.html',
  './operator.html', './admin.html', './staff-login.html',
  './style.css', './app.js', './scanner-real.js', './vault-crypto.js',
  './site-config.js', './firebase-config.js', './firebase-bridge.js',
  './favicon.svg', './manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const isCode = e.request.destination === 'document' || url.pathname.endsWith('.js') || url.pathname.endsWith('.css');
  if (isCode) {
    e.respondWith(
      fetch(e.request)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
        .catch(() => caches.match(e.request).then((r) => r || (e.request.destination === 'document' ? caches.match('./index.html') : undefined)))
    );
  } else {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
  }
});
