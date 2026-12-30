/* Prima la rete, poi la copia salvata: aggiornamenti subito visibili e gioco da solo anche offline */
const C = 'tavolino-5', F = ['./', 'index.html', 'style.css', 'engine.js', 'cards.js', 'napoletane.webp', 'francesi.webp', 'ui.js', 'online.bundle.js', 'font.woff2', 'icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('tavolino-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
