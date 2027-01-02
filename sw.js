/* ÖVERBLICK Pro – Offline: App und zuletzt geladene Daten bleiben im Browser, IKEA-Bilder bis zu einer Obergrenze.
   App und Daten: erst Netz, ohne Netz der letzte Stand. Bilder: erst Zwischenspeicher. Daten bleiben verschlüsselt. */
const APP = "ov-app-v1", DATA = "ov-data-v1", IMG = "ov-img-v1", IMG_MAX = 1500;

const SHELL = ["./", "app.js", "core.js", "styles.css", "manifest.webmanifest", "icons/icon.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function netFirst(req, cacheName) {
  const c = await caches.open(cacheName);
  try {
    const r = await fetch(req, { cache: "no-cache" });          // immer beim Server nachfragen, nie den 10-Minuten-Zwischenspeicher des Browsers nehmen
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (err) {
    const hit = (await c.match(req)) || (await c.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await c.match("./") : null);
    if (hit) return hit;
    throw err;
  }
}

async function trim(c) {
  const keys = await c.keys();
  for (let i = 0; i < keys.length - IMG_MAX; i++) await c.delete(keys[i]);   // älteste zuerst; nur der Zwischenspeicher, keine Daten
}

async function imgFirst(req) {
  const c = await caches.open(IMG), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === "opaque") { c.put(req, r.clone()); trim(c); }
  return r;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (/\/(d|k)\/[^/]+\.bin$|\/files\.json$/.test(u.pathname)) e.respondWith(netFirst(req, DATA));
    else e.respondWith(netFirst(req, APP));
  } else if (u.hostname === "www.ikea.com" && u.pathname.includes("/images/")) {
    e.respondWith(imgFirst(req));
  }
});
