importScripts("./demos.js?v=2.7.1");
const CACHE = "treino-tiago-v2.7.1";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=2.7.1",
  "./app.js?v=2.7.1",
  "./demos.js?v=2.7.1",
  "./weekly-plan.js?v=2.7.1",
  "./core.js?v=2.7.1",
  "./default-plan.js?v=2.7.1",
  "./vendor/fflate.js?v=2.7.1",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./modelo-treino.txt",
];
const allowed = new Set(
  ASSETS.map((path) => new URL(path, self.registration.scope).href),
);
const demos = new Set(Object.keys(exerciseDemos).flatMap((key) =>
  ["gif", "jpg"].map((ext) => new URL("./gifs/" + key + "." + ext + "?v=2.7.1", self.registration.scope).href),
));
// Uma imagem indisponível não impede a instalação da ficha ou o uso do histórico.
async function cacheDemos() {
  const cache = await caches.open(CACHE);
  const pending = [...demos];
  async function fill() {
    while (pending.length) {
      const url = pending.pop();
      try {
        if (!(await cache.match(url))) await cache.add(url);
      } catch {
        // Nova tentativa quando o usuário abrir esta demonstração.
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, fill));
}
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("treino-tiago-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
      // O cliente solicita as ilustrações em segundo plano após a ativação.
    })(),
  ),
);
let preparing;
self.addEventListener("message", (event) => {
  if (event.data !== "prepare-demos") return;
  preparing ||= cacheDemos().finally(() => { preparing = null; });
  event.waitUntil(preparing);
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (demos.has(event.request.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(event.request);
      if (hit) return hit;
      const response = await fetch(event.request);
      if (response.ok) await cache.put(event.request, response.clone()).catch(() => {});
      return response;
    })());
    return;
  }
  if (!allowed.has(event.request.url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(event.request, response.clone());
        return response.ok
          ? response
          : (await cache.match(event.request)) || response;
      } catch (error) {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate")
          return cache.match("./index.html");
        throw error;
      }
    })(),
  );
});
