// Uses the newest version when online and the saved copy when offline.
const CACHE = "pomodoro-v1";
const FILES = ["./", "./style.css", "./app.js", "./logic.js", "./log.js", "./worker.js",
  "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok || fresh.type === "opaque") await cache.put(e.request, fresh.clone()).catch(() => {});
      return fresh;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: e.request.mode === "navigate" })) ?? Response.error();
    }
  })());
});
