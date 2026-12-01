const CACHE_NAME = "tdtu-notes-v2-shell-v1";
const STATIC_ASSETS = ["/", "/manifest.webmanifest"];

const BYPASS_PREFIXES = [
  "/api/",
  "/auth/",
  "/login",
  "/register",
  "/forgot-password",
  "/share/",
];

function shouldBypassCache(url) {
  return BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(STATIC_ASSETS.map((asset) => cache.add(asset))),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (
    request.headers.has("authorization") ||
    request.headers.has("range") ||
    shouldBypassCache(url)
  ) {
    return;
  }

  // Static assets đã hash của Next.js: Cache-First
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
    return;
  }

  // Điều hướng trang App Shell: Network-First, fallback cache khi ngoại tuyến
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const cacheControl = response.headers.get("cache-control") || "";
          if (
            response.ok &&
            response.type === "basic" &&
            !cacheControl.includes("no-store")
          ) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const shellFallback = await caches.match("/");
          return (
            shellFallback ||
            new Response(
              "Bạn đang ngoại tuyến. Vui lòng kết nối mạng để tải lại trang này.",
              {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              },
            )
          );
        }),
    );
  }
});
