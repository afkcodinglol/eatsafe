/* Offline support: saves the app's files on the phone so it works
   with no signal in the store.
   IMPORTANT: when you change any file, bump the version number below
   (v1 -> v2) so phones pick up the new version. */
const CACHE = "ocanada-v49";
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "app.js",
  "data/products.js",
  "data/places.js",
  "data/watch.js",
  "data/stores.js",
  "data/subtypes.js",
  "manifest.json",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Try the network first so updates show up; fall back to the saved copy offline.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok && e.request.url.startsWith(self.location.origin)) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
