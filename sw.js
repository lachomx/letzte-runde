// Alles beim ersten Besuch laden, danach immer aus dem Speicher. Bei jeder Änderung an der App FASSUNG erhöhen.
const FASSUNG = 'letzterunde-202612231235';
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css',
  ...['app', 'bild', 'fortschritt', 'gaeste', 'regeln', 'speicher', 'szene', 'ton'].map(n => `js/${n}.js`),
  'bilder/theke.webp', 'bilder/major.webp', 'bilder/orden.webp', 'bilder/icon-180.png', 'bilder/icon-192.png', 'bilder/icon-512.png',
  ...Array.from({ length: 10 }, (_, i) => `bilder/glas-${String(i + 1).padStart(2, '0')}.webp`)];

const fuelle = () => caches.open(FASSUNG).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' }))));
self.addEventListener('install', e => e.waitUntil(fuelle().then(() => self.skipWaiting())));
// Unter derselben Adresse liegen weitere Apps: nur die eigenen alten Speicher löschen.
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('letzterunde-') && k !== FASSUNG).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.waitUntil(caches.has(FASSUNG).then(da => da || fuelle()).catch(() => {}));
  e.respondWith(caches.open(FASSUNG).then(c => c.match(e.request, { ignoreSearch: true }))
    .then(t => t || (e.request.mode === 'navigate' ? caches.open(FASSUNG).then(c => c.match('index.html')) : null))
    .then(t => t || fetch(e.request)));
});
