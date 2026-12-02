// Permet à l'application de fonctionner sans internet.
const CACHE = 'al-abrare-v6';
const FILES = [
  './', 'index.html', 'css/style.css', 'js/config.js', 'js/icons.js', 'js/db.js', 'js/app.js',
  'manifest.webmanifest', 'fonts/manrope.woff2', 'fonts/fraunces.woff2',
  'icons/favicon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/monogram-or.png', 'icons/logo.jpg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réseau d'abord (pour recevoir les mises à jour), puis le cache hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
