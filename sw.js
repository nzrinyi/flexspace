// Vite inserts this build's hashed JS and CSS URLs before deployment.
const files = __OUTING_FILES__;
const cacheName = "little-outings-" + __OUTING_VERSION__;
const entry = "/index.html";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(
        [entry, ...files].map((url) => new Request(url, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("little-outings-") && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const navigation =
    req.mode === "navigate" &&
    (/^\/(weather|outings|niro|oura)\/?$/.test(url.pathname) ||
      (url.pathname === "/" &&
        ["outings", "weather", "niro","oura"].includes(url.searchParams.get("app"))));
  if (!navigation && !files.includes(url.pathname)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const key = navigation ? entry : url.pathname;
      if (!navigation) {
        const hit = await cache.match(key);
        if (hit) return hit;
      }
      try {
        const res = await fetch(req, { cache: "no-cache" });
        if (res.ok) return res;
        return (await cache.match(key)) || res;
      } catch {
        return (await cache.match(key)) || Response.error();
      }
    })(),
  );
});

self.addEventListener("push", (event) => {
  const { body, date, app } = event.data.json();
  if(app==="niro"){event.waitUntil(self.registration.showNotification("Flex Space · Niro EV",{body,icon:"/niro-192.png",tag:"niro-"+date,data:{app}}));return;}
  event.waitUntil(
    self.registration.showNotification("EWO · Ottawa", {
      body,
      icon: "/ewo-192.png",
      badge: "/ewo-badge.png",
      tag: "ewo-daily-" + date,
      data: { app: "weather" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  if(event.notification.data?.app==="niro"){event.notification.close();event.waitUntil(self.clients.openWindow("/niro/"));return;}
  if (event.notification.data?.app !== "weather") return;
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const weather = windows.find(
        (client) => new URL(client.url).pathname === "/weather/",
      );
      if (weather) return weather.focus();
      return self.clients.openWindow("/weather/");
    })(),
  );
});
