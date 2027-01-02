// Vite inserts this build's hashed JS and CSS URLs before deployment.
const files = __OUTING_FILES__;
const cacheName = "little-outings-" + __OUTING_VERSION__;
const entry = "/index.html";
const groups = __APP_GROUPS__;
const prefix = "little-outings-";
const pending = new Map();
function warm(app) {
  if (!Object.hasOwn(groups, app)) return Promise.resolve();
  if (pending.has(app)) return pending.get(app);
  const task = (async () => {
    const cache = await caches.open(cacheName);
    const marker = "/.offline-app/" + app;
    if (await cache.match(marker)) return;
    await Promise.all(
      groups[app].map(async (url) => {
        if (!(await cache.match(url))) await cache.add(url);
      }),
    );
    await cache.put(marker, new Response("ready"));
  })().finally(() => pending.delete(app));
  pending.set(app, task);
  return task;
}
self.addEventListener("message", (event) => {
  if (event.data?.type === "cache-app") event.waitUntil(warm(event.data.app));
});
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.add(new Request(entry, { cache: "reload" }));
      const apps = new Set();
      for (const client of await self.clients.matchAll({
        includeUncontrolled: true,
        type: "window",
      })) {
        const url = new URL(client.url);
        apps.add(url.pathname.split("/")[1] || url.searchParams.get("app"));
      }
      // Preserve offline support for previously opened apps across releases.
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== cacheName) {
          const previous = await caches.open(name);
          for (const app of Object.keys(groups))
            if (await previous.match("/.offline-app/" + app)) apps.add(app);
        }
      for (const app of apps) await warm(app);
      await self.skipWaiting();
    })(),
  ),
);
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
        ["outings", "weather", "niro", "oura"].includes(
          url.searchParams.get("app"),
        )));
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
        if (res.ok) {
          if (!navigation) await cache.put(key, res.clone());
          return res;
        }
        return (await cache.match(key)) || res;
      } catch {
        return (await cache.match(key)) || Response.error();
      }
    })(),
  );
});

self.addEventListener("push", (event) => {
  const { body, date, app } = event.data.json();
  if (app === "niro") {
    event.waitUntil(
      self.registration.showNotification("Flex Space · Niro EV", {
        body,
        icon: "/niro-192.png",
        tag: "niro-" + date,
        data: { app },
      }),
    );
    return;
  }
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
  if (event.notification.data?.app === "niro") {
    event.notification.close();
    event.waitUntil(self.clients.openWindow("/niro/"));
    return;
  }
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
