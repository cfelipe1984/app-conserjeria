// Service worker: deja la app funcionando sin internet (PWA).
// Al cambiar cualquier archivo de la app, subir el número de VERSION para que los teléfonos se actualicen.
const VERSION = 'v4';
const CACHE = `conserjeria-${VERSION}`;
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/styles.css',
  'js/app.js', 'js/config.js', 'js/db.js', 'js/demo.js', 'js/signature.js', 'js/util.js',
  'data/deptos.sample.csv', 'data/conserjes.sample.json',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const esData = request.url.includes('/data/');

  // Datos (deptos, conserjes): primero la red, así los cambios se ven apenas hay internet.
  if (esData) {
    e.respondWith(
      fetch(request)
        .then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(request, copia)); return r; })
        .catch(() => caches.match(request)),
    );
    return;
  }
  // Resto de la app: primero lo guardado, con respaldo en la red.
  e.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request)));
});
