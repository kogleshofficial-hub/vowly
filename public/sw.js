// VOWLY service worker: keep install support without intercepting network requests.
// The previous pass-through fetch handler could reject navigation requests without an offline fallback.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
