const BUILD = "__BUILD_ID__";
const PREFIX = `gardez-${BUILD}-`;
const SHELL = `${PREFIX}shell`;
const PAGES = `${PREFIX}pages`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"]).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !key.startsWith(PREFIX)).map((key) => caches.delete(key)));
      await self.clients.claim();
      const windows = await self.clients.matchAll({ type: "window" });
      await Promise.all(windows.map((client) => (typeof client.navigate === "function" ? client.navigate(client.url).catch(() => undefined) : Promise.resolve())));
    })(),
  );
});

function isRsc(request) {
  const accept = request.headers.get("accept") || "";
  return request.headers.get("RSC") === "1" || request.headers.get("Next-Router-State-Tree") != null || accept.includes("text/x-component");
}

function cacheKey(request) {
  if (!isRsc(request)) return request;
  const url = new URL(request.url);
  url.searchParams.set("__rsc", "1");
  return new Request(url.toString(), { method: "GET" });
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const key = cacheKey(request);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") await cache.put(key, response.clone());
    return response;
  } catch {
    const cached = await cache.match(key);
    if (cached) return cached;
    throw new Error("offline");
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;
  if (request.mode === "navigate" || isRsc(request)) {
    event.respondWith(networkFirst(request, PAGES));
    return;
  }
  if (url.pathname.startsWith("/_next/")) {
    event.respondWith(networkFirst(request, SHELL));
    return;
  }
  if (url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest") {
    event.respondWith(
      caches.open(SHELL).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      }),
    );
  }
});
