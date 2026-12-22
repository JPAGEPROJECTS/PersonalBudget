// Service worker: guarda los archivos de la app para que abra sin conexión.
// Los datos de Supabase no pasan por aquí; app.js los guarda en el dispositivo.
// En el APK (Capacitor) no se registra: los archivos ya vienen dentro de la app.
const CACHE = "quincy-v18";   // súbelo en cada versión nueva (y el ?v= de index.html)
const ASSETS = [
  "./", "./index.html", "./styles.css?v=18", "./app.js?v=18", "./config.js?v=18",
  "./iconos.js?v=18", "./apariencia.js?v=18", "./vendor/supabase.js?v=2.120.0", "./manifest.webmanifest",
  "./fonts/inter-latin.woff2", "./fonts/atkinson-400-latin.woff2", "./fonts/atkinson-700-latin.woff2", "./fonts/literata-latin.woff2",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-32.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((a) => c.add(a).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Red primero (con 3 s de espera máxima) y, si falla, la copia guardada.
// Las fuentes y la librería de Supabase no cambian sin cambiar de nombre: van directo de la copia.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;

  const inmutable = url.pathname.includes("/fonts/") || url.pathname.includes("/vendor/");
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (inmutable) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
    }
    const net = fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
    try {
      const res = await Promise.race([net, timeout]);
      if (res) return res;
    } catch { /* sin red */ }
    const cached = await cache.match(req, { ignoreSearch: true })
      || (req.mode === "navigate" && await cache.match("./index.html"));
    return cached || net;
  })());
});
