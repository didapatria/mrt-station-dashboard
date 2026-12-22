// Keeps no copies: map tiles expire by the headers of their server, which the browser cache follows.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

// Older versions kept map tiles for ever.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.map((name) => caches.delete(name)))),
  );
});
