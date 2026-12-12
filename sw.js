/* ExamRankers offline worker v1.
   HTML: network-first (hamesha taaza jab online), cache fallback offline.
   Assets/data: stale-while-revalidate (tez load + background update).
   Cross-origin (Google login/fonts) kabhi cache nahi. */
var CACHE = "examrankers-v19";
var SHELL = ["./", "index.html", "manifest.webmanifest",
             "assets/catalog-index.js", "assets/practice-data.js",
             "assets/icon-192.png", "assets/icon-512.png",
             "assets/logo-mark.webp", "assets/favicon-64.png",
             "assets/i18n-en.js",
             "assets/app.css", "assets/app.js"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(SHELL);
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      return (k === CACHE || k === "examrankers-v1") ? null : caches.delete(k);
    }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var isPage = req.mode === "navigate" || url.pathname.endsWith(".html") ||
               url.pathname.endsWith("/");
  if (isPage) {
    /* Speed (12 Dec 2026): page cache se turant, peeche taaza copy.
       Pehli baar network, uske baad homepage turant khulta hai. */
    e.respondWith(caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () { return hit || caches.match("index.html"); });
      return hit || net;
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
