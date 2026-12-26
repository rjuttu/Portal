const cacheName = "portal-shell-63",
  shell = [
    "/",
    "/board",
    "/dashboard",
    "/split.html",
    "/split.js",
    "/design.css","/dm-sans.woff2","/manrope.woff2",
    "/style.css",
    "/studio.css",
    "/studio.js",
    "/persist.js",
    "/dashboard.js",
    "/feedback.js",
    "/theme.js",
    "/app.js",
    "/rooms.js",
    "/wire.js",
    "/zip.js",
    "/app.webmanifest",
    "/192.png",
    "/512.png",
  ];
self.oninstall = (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell)));
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("portal-shell-") && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
self.onfetch = (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    u.origin === location.origin &&
    (!u.search || e.request.mode === "navigate") &&
    shell.includes(u.pathname)
  )
    e.respondWith(fetch(e.request).catch(async () => {
      // Only fall back to the public shell. Never cache credentials, invite URLs or API responses.
      const cache = await caches.open(cacheName);
      return (await cache.match(u.pathname)) || Response.error();
    }));
};
