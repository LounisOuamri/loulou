"use strict";
const prefix = "lfv-journal-";
const version = prefix + "13";
const address = (path) => new URL(path, self.registration.scope).href;
const files = new Set(
  [
    "./",
    "style.css",
    "data/films.js",
    "data/origins.js",
    "data/synopses.js",
    "journal.js",
    "recap.js",
    "statistics.css",
    "statistics.js",
    "recap.css",
    "app.js",
    "explore.js",
    "explore.css",
    "cinema.js",
    "cinema.css",
    "data/portraits.js",
    "story.js",
    "discovery.js",
    "discovery.css",
    "assets/logo.svg",
    "assets/montserrat.woff2",
    "assets/signature.woff2",
    "manifest.webmanifest",
    "assets/app-192.png",
    "assets/app-512.png",
    "assets/touch.png",
  ].map(address),
);
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        [...files].map((url) => new Request(url, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
// Toujours préférer la version publiée. Aucune requête admin ou tierce en cache.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("Authorization")) return;
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  const key = url.href === address("index.html") ? address("./") : url.href;
  if (!files.has(key)) return;
  const response = fetch(request, { cache: "no-cache" });
  const cache = caches.open(version);
  event.waitUntil(
    response
      .then(async (r) => {
        if (r.ok && !r.redirected) {
          const copy = r.clone();
          await (await cache).put(key, copy);
        }
      })
      .catch(() => {}),
  );
  event.respondWith(
    response.catch(
      async () => (await (await cache).match(key)) || Response.error(),
    ),
  );
});
