// Cache offline do RITMO 2.0. Aumente a versão quando mudar arquivos estáticos.
var CACHE = "ritmo-cache-v7";
var ASSETS = [
  "./",
  "./index.html",
  "./style-v2.css",
  "./style.css",
  "./data.js",
  "./svg-kit.js",
  "./exercises.js",
  "./diet.js",
  "./app-core.js",
  "./tab-hoje.js",
  "./tab-treino.js",
  "./tab-dieta.js",
  "./tab-habitos.js",
  "./tab-checkin.js",
  "./app-v2.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];

var NETWORK_FIRST = [
  "/index.html",
  "/style-v2.css",
  "/style.css",
  "/data.js",
  "/svg-kit.js",
  "/exercises.js",
  "/diet.js",
  "/app-core.js",
  "/tab-hoje.js",
  "/tab-treino.js",
  "/tab-dieta.js",
  "/tab-habitos.js",
  "/tab-checkin.js",
  "/app-v2.js",
  "/app.js",
  "/manifest.webmanifest"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf("ritmo-cache-") === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req, { cache: "no-cache" }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put("./index.html", copy); });
        }
        return res;
      }).catch(function () {
        return caches.open(CACHE).then(function (c) { return c.match("./index.html"); });
      })
    );
    return;
  }

  var isNetFirst = url.pathname.endsWith("/") || NETWORK_FIRST.some(function (suffix) {
    return url.pathname.endsWith(suffix);
  });

  if (isNetFirst) {
    var cacheKey = url.pathname.endsWith("/") ? "./index.html" : "." + url.pathname.slice(url.pathname.lastIndexOf("/"));
    e.respondWith(
      fetch(req, { cache: "no-cache" }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(cacheKey, copy); });
        }
        return res;
      }).catch(function () {
        return caches.open(CACHE).then(function (c) { return c.match(cacheKey); });
      })
    );
    return;
  }

  e.respondWith(
    caches.open(CACHE).then(function (c) {
      return c.match(url.pathname).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) c.put(req, res.clone());
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      });
    })
  );
});
