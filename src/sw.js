/* Wayne Connect service worker: caches the site so it works offline. */
const CACHE = "wayne-connect-v1.20.0";
const CORE = ["./", "index.html", "resources.html", "events.html", "help.html", "purpose.html", "sources.html", "resource.html",
  "assets/style.css?v=1.20.0", "assets/a11y.css?v=1.20.0", "assets/a11y.js?v=1.20.0", "assets/data.js?v=1.20.0", "assets/config.js?v=1.20.0", "assets/app.js?v=1.20.0", "assets/forest.css?v=1.20.0", "assets/places/nj-transit.webp", "assets/photos/food.webp", "assets/photos/planting.webp", "assets/photos/cleanup.webp", "assets/photos/tutoring.webp", "assets/photos/seniors.webp", "assets/photos/market.webp", "assets/assistant.js?v=1.20.0", "assets/interactive.js?v=1.20.0", "assets/sound.js?v=1.20.0",
  "assets/finder.js?v=1.20.0", "assets/events.js?v=1.20.0", "assets/pages.js?v=1.20.0", "assets/resource.js?v=1.20.0", "assets/directions.js?v=1.20.0", "assets/emailshare.js?v=1.20.0", "assets/places.js?v=1.20.0", "assets/directory.css?v=1.20.0", "assets/tree.js?v=1.20.0", "assets/scene.css?v=1.20.0", "assets/scene3d.js?v=1.20.0", "assets/forest/tree.glb", "assets/forest/props.glb", "assets/forest/bark.jpg", "assets/forest/sprig.png", "assets/forest/grass-edge.webp", "assets/forest/frame.webp", "assets/forest2d.css?v=1.20.0", "assets/photos.js?v=1.20.0", "assets/gallery.js?v=1.20.0", "assets/forest2d/frame-vine.webp", "assets/forest2d/vine-divider.webp", "assets/forest2d/medallion.webp", "assets/forest2d/plank.webp", "assets/forest2d/floor-edge.webp", "assets/tree/tree-day.webp", "assets/tree/tree-lit.webp", "assets/tree/spots.json", "assets/icon.svg", "manifest.webmanifest"];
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
