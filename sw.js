"use strict";
const prefix = "lfv-journal-";
const version = prefix + "15";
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
    "atlas.js",
    "atlas.css",
    "data/world.js",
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
// Toujours préférer la version publiée. Cette liste exclut les pages d’administration.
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

// Ne stocker que les visuels publics réellement décodés. Une réponse opaque
// peut être une erreur HTTP, même si fetch() a abouti.
const visualStore = "lfv-art-" + self.registration.scope;
const pendingImages = new Map();
let writes = Promise.resolve();
const capacity = (async () => {
  try {
    const { quota } = await navigator.storage.estimate();
    // Chromium facture plusieurs Mo par réponse opaque, même pour une miniature.
    if (quota)
      return Math.min(40, Math.floor((quota * 0.04) / (8 * 1024 * 1024)));
  } catch {}
  return 12;
})();
function publicImage(request) {
  if (
    request.destination !== "image" ||
    request.method !== "GET" ||
    request.headers.has("Authorization") ||
    request.headers.has("Range")
  )
    return false;
  if (request.referrer.startsWith(address("admin.html"))) return false;
  const url = new URL(request.url);
  if (url.search) return false;
  return (
    (url.origin === "https://images.metahub.space" &&
      /^\/(background|poster)\/(small|medium)\/tt\d+\/img$/.test(
        url.pathname,
      )) ||
    (url.origin === "https://static.tvmaze.com" &&
      /^\/uploads\/images\/medium_portrait\/\d+\/\d+\.jpg$/.test(url.pathname))
  );
}
self.addEventListener("message", (event) => {
  if (
    event.data?.type !== "lfv-image" ||
    !event.source?.url?.startsWith(self.registration.scope)
  )
    return;
  pendingImages.get(event.data.url)?.(event.data.loaded === true);
});
function decoded(url) {
  pendingImages.get(url)?.(false);
  return new Promise((resolve) => {
    function finish(value) {
      clearTimeout(timer);
      pendingImages.delete(url);
      resolve(value);
    }
    const timer = setTimeout(() => finish(false), 9000);
    pendingImages.set(url, finish);
  });
}
async function rememberImage(cache, request, copy) {
  if (!(await decoded(request.url))) return;
  const limit = await capacity;
  if (!limit) return;
  writes = writes
    .then(async () => {
      const keys = await cache.keys();
      for (const key of keys.slice(0, Math.max(0, keys.length - limit + 1)))
        await cache.delete(key);
      await cache.put(request, copy);
    })
    .catch(() => {});
  await writes;
}
async function cachedVisual(request) {
  const cache = await caches.open(visualStore).catch(() => null);
  const hit = await cache?.match(request).catch(() => null);
  if (hit) return { response: hit };
  const response = await fetch(request);
  if (!cache || !(response.ok || response.type === "opaque"))
    return { response };
  const save = rememberImage(cache, request, response.clone());
  return { response, save };
}
self.addEventListener("fetch", (event) => {
  if (!publicImage(event.request)) return;
  const result = cachedVisual(event.request);
  event.respondWith(result.then((item) => item.response));
  event.waitUntil(result.then((item) => item.save).catch(() => {}));
});
