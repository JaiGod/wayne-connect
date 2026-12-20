/* Wayne Connect service worker: caches the site so it works offline. */
const CACHE = "wayne-connect-v1.19.2";
const CORE = ["./", "index.html", "resources.html", "events.html", "help.html", "purpose.html", "sources.html",
  "assets/style.css?v=1.19.2", "assets/data.js?v=1.19.2", "assets/config.js?v=1.19.2", "assets/app.js?v=1.19.2", "assets/assistant.js?v=1.19.2", "assets/interactive.js?v=1.19.2", "assets/sound.js?v=1.19.2",
  "assets/finder.js?v=1.19.2", "assets/events.js?v=1.19.2", "assets/pages.js?v=1.19.2", "assets/tree.js?v=1.19.2", "assets/tree/tree-day.webp", "assets/tree/tree-lit.webp", "assets/tree/spots.json", "assets/icon.svg", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Pages: network first so updates show, cache as backup. Assets: cache first.
    if (req.mode === "navigate") e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); return r; }).catch(() => caches.match(req).then(r => r || caches.match("index.html"))));
    else e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); return res; })));
  } else if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/.test(url.host)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); return res; })));
  }
});
