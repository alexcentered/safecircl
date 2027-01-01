// Replaces the SafeCircl service worker while the site is taken down.
async function clearSafeCirclCaches() {
  const keys = await caches.keys();
  await Promise.all(
    keys.filter((key) => key.startsWith("safecircl-")).map((key) => caches.delete(key)),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await clearSafeCirclCaches();
    const windows = await self.clients.matchAll({ type: "window" });
    await self.registration.unregister();
    await Promise.all(
      windows.map((client) => client.navigate(client.url).catch(() => null)),
    );
  })());
});
