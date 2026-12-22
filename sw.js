// Legt das ganze Spiel beim ersten Besuch ab und startet danach immer aus dem Speicher.
// Bei jeder Änderung an den Dateien VERSION erhöhen, sonst sehen Spieler weiter die alte Fassung.
const VERSION = "1.1.0", CACHE = "kistenkontor-" + VERSION;
const FILES = ["./", "manifest.webmanifest", "levels.js", "solver.js", "scene.js", "game.js", "pwa.js", "vendor/three/three.min.js",
  "vendor/fonts/saira-stencil-one-latin-400-normal.woff2", "vendor/fonts/barlow-latin-500-normal.woff2", "vendor/fonts/barlow-latin-600-normal.woff2", "vendor/fonts/barlow-latin-700-normal.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png"];
addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("kistenkontor-") && n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const home = e.request.mode === "navigate" && [new URL("./", registration.scope).pathname, new URL("index.html", registration.scope).pathname].includes(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c => await c.match(home ? "./" : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
