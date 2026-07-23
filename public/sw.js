// Service worker minimo para que la app sea instalable.
// Estrategia: network-first para HTML/JSON, cache para assets estaticos.
// NO cachea respuestas autenticadas para evitar fugas entre cuentas.

const CACHE = "entrenos-atleta-v1";
const STATIC_ASSETS = ["/", "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(STATIC_ASSETS)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // No cachear rutas dinamicas / API / auth
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/login") ||
    url.pathname.startsWith("/register") ||
    url.pathname.startsWith("/_next/data/")
  ) {
    return;
  }

  // Para navegaciones (HTML): network-first con fallback a cache.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((r) => r ?? caches.match("/"))),
    );
    return;
  }

  // Para assets estaticos: cache-first.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icon") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ??
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
            return res;
          }),
      ),
    );
  }
});

// --- Avisos push (M5) -------------------------------------------------------
// El envío real (cron + web-push + VAPID) es el paso diferido; ver
// docs/specs/app-atleta/m5-push/. Aquí solo se PINTA lo que llegue.
//
// Contrato del payload (JSON): { title, body, url?, tag?, icon?, badge? }.

self.addEventListener("push", (event) => {
  /** @type {{ title?: string, body?: string, url?: string, tag?: string, icon?: string, badge?: string }} */
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      // Si el cuerpo no es JSON, trátalo como texto plano del body.
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || "Entrenos";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/icon.svg",
    badge: payload.badge || "/icon.svg",
    // `tag` agrupa/colapsa avisos del mismo tipo (p.ej. el entreno de un día).
    tag: payload.tag,
    // La URL de destino viaja en `data` para leerla en notificationclick.
    data: { url: payload.url || "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetUrl = new URL(data.url || "/", self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // Si ya hay una ventana de la app abierta, enfócala (y navégala si el
        // destino es otro), en vez de abrir una pestaña nueva.
        for (const client of clientList) {
          if (new URL(client.url).origin !== self.location.origin) continue;
          if ("focus" in client) {
            const focused = client.focus();
            if (client.url !== targetUrl && "navigate" in client) {
              return Promise.resolve(focused).then(() =>
                client.navigate(targetUrl),
              );
            }
            return focused;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
