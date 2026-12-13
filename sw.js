// Ronin do Véu — cache offline (o jogo funciona sem internet depois de aberto uma vez)
const CACHE = 'ronin-v10';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/three.bundle.js', 'assets/atlas.js', 'assets/images.js', 'assets/models.js', "src/kaykit.js","src/actors3d.js","src/ambient.js","src/core.js","src/data.js","src/entities.js","src/faces.js","src/main.js","src/models.js","src/platform.js","src/render3d.js","src/techs.js","src/partner.js","src/ults.js","src/bosses.js","src/scenes.js","src/touch.js","src/vfx.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).pathname.includes('/v2/')) return; // a v2 2D tem ciclo próprio
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => {
    const copy = res.clone();
    if (res.ok && new URL(e.request.url).origin === location.origin) caches.open(CACHE).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => r)));
});
