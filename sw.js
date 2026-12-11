/* Gestion de classe — service worker PWA
   Cache maîtrisé : uniquement l'app shell (page, manifest, icônes).
   Aucune donnée scolaire, aucune requête Firebase/Google n'est mise en cache. */
const CACHE = "gestion-classe-shell-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Jamais de cache hors de notre origine : Firebase, Google, etc. passent en direct.
  if (url.origin !== self.location.origin) return;

  const estPage = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  if (estPage) {
    // Réseau d'abord pour la page (toujours la dernière version), repli cache hors ligne.
    event.respondWith(
      fetch(req)
        .then(res => {
          const copie = res.clone();
          caches.open(CACHE).then(cache => cache.put("./index.html", copie));
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }
  // Icônes et manifest : cache d'abord, réseau en secours.
  if (/\.(png|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copie = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copie));
        return res;
      }))
    );
  }
  // Tout le reste : réseau direct, sans cache.
});
