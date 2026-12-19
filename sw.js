/* قناة اليمن نت — service worker
   Network-first for navigation/index.html so visitors always get the
   latest page; cache-first for other same-origin assets so the
   installed app opens instantly and works offline. Cross-origin
   requests (channel data, media) always go to the network. */
const CACHE = "alymenet-v11";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((a) => new Request(a, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  const isPage = event.request.mode === "navigate"
    || url.pathname.endsWith("/")
    || url.pathname.endsWith("/index.html");

  if (isPage) {
    // Network-first: fresh HTML when online, cached copy only offline.
    event.respondWith(
      fetch(event.request).then((response) => {
        if (response && response.ok) {
          const copy1 = response.clone();
          const copy2 = response.clone();
          caches.open(CACHE).then((cache) => {
            cache.put(event.request, copy1);
            cache.put("./index.html", copy2);
          });
        }
        return response;
      }).catch(() => caches.match(event.request, { ignoreSearch: true })
        .then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(event.request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
