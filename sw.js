/* قناة اليمن نت — service worker
   Instant updates: network-first (no-store) for EVERY same-origin GET,
   so HTML/assets are never stale when online. Cache is only an
   offline fallback. Cross-origin requests (channel data, media)
   always go straight to the network. */
const CACHE = "alymenet-v55";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icon.svg"];

self.addEventListener("install", (event) => {
  // Activate immediately; don't let precaching delay or block install.
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(
        ASSETS.map((a) => cache.add(new Request(a, { cache: "no-store" })))
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Page can force-activate a waiting worker.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  const isPage = event.request.mode === "navigate"
    || url.pathname.endsWith("/")
    || url.pathname.endsWith("/index.html");

  // Network-first always, bypassing the HTTP cache (GitHub Pages sends
  // max-age=600, which otherwise serves stale HTML for up to 10 min).
  event.respondWith(
    fetch(url.href, { cache: "no-store", credentials: "same-origin" })
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          const copy2 = isPage ? response.clone() : null;
          caches.open(CACHE).then((cache) => {
            cache.put(event.request, copy);
            if (copy2) cache.put("./index.html", copy2);
          }).catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request, { ignoreSearch: true })
          .then((cached) => cached || (isPage ? caches.match("./index.html") : Response.error()))
      )
  );
});

// Browser notification tap: focus the page if open, else open it.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
