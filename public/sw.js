// Service worker mínimo de Juntadas.
// No guarda páginas ni datos (todo se pide siempre al servidor, así nunca se ve algo viejo):
// solo hace que la app se pueda instalar y muestra un aviso lindo si no hay internet.

const CACHE = "juntadas-v1";
const SIN_CONEXION = "/offline.html";

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll([SIN_CONEXION, "/iconos/icono-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  // Solo las páginas: si no hay conexión, el aviso. Todo lo demás va directo a la red.
  if (evento.request.mode !== "navigate") return;
  evento.respondWith(fetch(evento.request).catch(() => caches.match(SIN_CONEXION)));
});
