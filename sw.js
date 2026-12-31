"use strict";
const prefix = "lfv-journal-";
const version = prefix + "18";
const address = (path) => new URL(path, self.registration.scope).href;
const files = new Set(
  [
    "./",
    "style.css?v=cinema1",
    "data/films.js?v=algerie",
    "data/origins.js?v=atlas",
    "data/synopses.js?v=spotlight",
    "journal.js?v=atlas",
    "recap.js?v=cinema1",
    "statistics.css?v=screen",
    "statistics.js?v=cinema1",
    "recap.css?v=plus",
    "immersion.js?v=trailers1",
    "immersion.css?v=trailers1",
    "app.js?v=trailers1",
    "explore.js?v=cinema1",
    "atlas.js?v=cinema1",
    "atlas.css?v=atlas",
    "data/world.js?v=atlas",
    "explore.css?v=atlas",
    "cinema.js?v=trailers1",
    "cinema.css?v=cinema1",
    "data/portraits.js?v=focus2",
    "story.js?v=quiz",
    "discovery.js?v=cinema1",
    "discovery.css?v=fluid1",
    "assets/logo.svg?v=iris",
    "assets/montserrat.woff2",
    "assets/signature.woff2",
    "manifest.webmanifest",
    "assets/app-192.png",
    "assets/app-512.png",
    "assets/touch.png",
  ].map(address),
);
// Le catalogue peut être mis à jour depuis l’administration sans changer d’URL.
const homeURL = address("./");
const catalogURL = address("data/films.js?v=algerie");
const homePaths = new Set([
  new URL(homeURL).pathname,
  new URL("index.html", homeURL).pathname,
]);
const liveFiles = new Set([homeURL, catalogURL]);
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        [...files].map(
          (url) =>
            new Request(url, {
              cache: liveFiles.has(url) ? "no-cache" : "default",
              priority: "low",
            }),
        ),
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
// Une URL versionnée inconnue est laissée au réseau pendant un déploiement.
// Servir les ressources stables depuis le cache local sans revalidation à chaque visite.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.headers.has("Authorization") ||
    request.headers.has("Range")
  )
    return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const key = homePaths.has(url.pathname) ? homeURL : url.href;
  if (!files.has(key)) return;
  const cache = caches.open(version).catch(() => null);
  const cached = async () => (await cache)?.match(key).catch(() => null);
  if (!liveFiles.has(key)) {
    event.respondWith((async () => (await cached()) || fetch(request))());
    return;
  }
  // L’accueil et les ajouts de films restent prioritaires, y compris après installation.
  const fresh = fetch(request, { cache: "no-cache" });
  event.waitUntil(
    fresh
      .then(async (r) => {
        if (!r.ok || r.redirected) return;
        const copy = r.clone();
        await (await cache)?.put(key, copy);
      })
      .catch(() => {}),
  );
  event.respondWith(
    fresh.then(
      async (r) => (r.status >= 500 ? (await cached()) || r : r),
      async () => (await cached()) || Response.error(),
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
