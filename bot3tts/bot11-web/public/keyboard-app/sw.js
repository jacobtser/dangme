// The web keyboard was retired. This worker replaces the old one on phones
// that installed it: it deletes the old saved copy, unregisters itself and
// sends open keyboard windows to the download page.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.includes("keyboard")).map((name) => caches.delete(name)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: "window" });
      windows.forEach((client) => client.navigate("/download"));
    })(),
  );
});
