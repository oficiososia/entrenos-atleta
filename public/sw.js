// Service worker minimo para que la app sea instalable.
//
// Regla dura: SOLO se cachean assets estaticos y no personalizados
// (`/_next/static/`, iconos, el manifest y `/offline.html`). El HTML de las
// navegaciones NUNCA entra en cache: es especifico del atleta con sesion
// iniciada y, si se guardara, un atleta podria ver offline la pagina del
// anterior tras un logout (fuga entre cuentas).
//
// Estrategia:
//   - navegaciones (HTML): solo red. Si la red falla, se sirve
//     `/offline.html`, una pagina estatica sin datos de usuario.
//   - assets estaticos: cache-first con relleno perezoso.
//   - API / auth / datos de Next: no se tocan (pasan directos a la red).
//
// Ademas, por si acaso, no se guarda ninguna respuesta que venga marcada con
// `Cache-Control: no-store`.

const CACHE = "entrenos-atleta-v2";
const OFFLINE_URL = "/offline.html";
// Nada de `/`: esa ruta devuelve HTML autenticado. Solo estaticos neutros.
const STATIC_ASSETS = [
  OFFLINE_URL,
  "/icon.svg",
  "/icon-192.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // `addAll` es todo-o-nada: si un asset opcional aun no existe, el SW no
      // se instalaria. Se cachea uno a uno y la pagina offline es la unica
      // obligatoria.
      Promise.all(
        STATIC_ASSETS.map((asset) =>
          cache.add(asset).catch(() => {
            if (asset === OFFLINE_URL) throw new Error("offline page missing");
          }),
        ),
      ),
    ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    // Borra cualquier cache que no sea la actual. Al subir de v1 a v2 esto
    // tira la cache vieja, que si contenia HTML autenticado.
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

/** ¿La respuesta pide explicitamente no ser almacenada? */
function isNoStore(res) {
  const cc = res.headers.get("Cache-Control");
  return typeof cc === "string" && cc.toLowerCase().includes("no-store");
}

/** ¿Es un asset estatico y no personalizado que si podemos cachear? */
function isCacheableAsset(url) {
  // Solo mismo origen: `/icon…` de un tercero no es asunto nuestro.
  if (url.origin !== self.location.origin) return false;
  return (
    url.pathname.startsWith("/_next/static/") ||
    // Cubre /icon.svg, /icon-maskable.svg y los PNG /icon-192.png, /icon-512.png.
    url.pathname.startsWith("/icon") ||
    url.pathname === "/apple-touch-icon.png" ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === OFFLINE_URL
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Rutas dinamicas / API / auth: siempre red, sin pasar por el SW.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/login") ||
    url.pathname.startsWith("/register") ||
    url.pathname.startsWith("/_next/data/")
  ) {
    return;
  }

  // Navegaciones (HTML): SOLO red. No se cachea la respuesta —es HTML del
  // atleta con sesion— y si la red falla se cae a la pagina offline estatica.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() =>
        caches
          .match(OFFLINE_URL)
          .then(
            (cached) =>
              cached ??
              new Response(
                "<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><title>Sin conexion</title><h1>Sin conexion</h1>",
                { headers: { "Content-Type": "text/html; charset=utf-8" } },
              ),
          ),
      ),
    );
    return;
  }

  // Assets estaticos: cache-first, con relleno al vuelo.
  if (isCacheableAsset(url)) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ??
          fetch(req).then((res) => {
            // Solo se guardan respuestas OK, del mismo origen y sin no-store.
            if (res.ok && res.type !== "opaque" && !isNoStore(res)) {
              const copy = res.clone();
              caches
                .open(CACHE)
                .then((c) => c.put(req, copy))
                .catch(() => {});
            }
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
    // PNG por defecto: Android/Chrome no pinta SVG en icon/badge.
    icon: payload.icon || "/icon-192.png",
    badge: payload.badge || "/icon-192.png",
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
