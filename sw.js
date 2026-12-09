// Keybox Stupefacenti — service worker.
// Strategia per gli asset statici same-origin (index, css, js, manifest):
// stale-while-revalidate, cioè cache-first in lettura con aggiornamento in
// background quando la rete c'è. Così l'app si apre anche offline e resta
// aggiornata quando si torna online. Le chiamate API (Supabase), i font e
// le CDN passano sempre dalla rete e non vengono messe in cache.
const CACHE = 'keybox-v1';
const PRECACHE = ['./index.html', './css/style.css', './js/config.js', './js/app.js', './manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(PRECACHE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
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
  // Solo GET same-origin: gli asset dell'app. Tutto il resto (API, font,
  // CDN) va in rete come prima.
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // index.html carica gli script con ?t=... (cache-busting): per la cache il
  // parametro viene ignorato, così la stessa versione resta valida offline.
  const key = new URL(e.request.url);
  key.searchParams.delete('t');
  e.respondWith(
    caches.match(key).then((cached) => {
      const net = fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(key, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
