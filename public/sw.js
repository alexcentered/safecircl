const BASE = self.registration.scope.replace(/\/$/, "") || "";
const CACHE = "safecircl-shell-v2";
const SHELL = [`${BASE}/`, `${BASE}/app/`, `${BASE}/manifest.webmanifest`, `${BASE}/icon.svg`].map((path) =>
  path.replace(/\/{2,}/g, "/").replace(":/", "://"),
);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  event.respondWith(
    fetch(request).catch(() =>
      caches.match(request).then((cached) => cached || caches.match(`${BASE}/app/`) || caches.match(`${BASE}/app`)),
    ),
  );
});
