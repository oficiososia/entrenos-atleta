import { marca } from "@/marcas";
import type { IconosDeMarca } from "@/marcas/tipos";

/**
 * El SERVICE WORKER de la app, como texto con la VERSIÓN dentro. Lo sirve
 * `app/sw.js/route.ts` en `/sw.js` (prerenderizado en el build). Antes era un
 * fichero fijo en `public/sw.js`: idéntico en cada despliegue, así que el
 * navegador nunca veía «uno nuevo» y la app instalada no se enteraba de nada.
 * Ahora cada despliegue cambia la versión → cambian los bytes → el navegador
 * instala el nuevo, que entra en el acto (skipWaiting + clients.claim) y
 * `components/pwa/actualizador.tsx` recarga la página si es de otra versión (se
 * la pregunta a este archivo con el mensaje `{tipo: "version"}`).
 *
 * Reglas:
 *   - Navegaciones (HTML): SOLO red; nunca se cachean (es HTML del atleta con
 *     sesión: guardarlo filtraría una cuenta a otra tras un logout, y además
 *     un HTML viejo apunta a chunks que tras un despliegue ya no existen). Sin
 *     red, `/offline.html`.
 *   - `/_next/static`, iconos, `/offline.html`: cache-first en una caché POR
 *     VERSIÓN; al activarse una versión se borran las cachés de las demás, así
 *     que los chunks viejos no se quedan para siempre.
 *   - API, auth, datos de Next y el propio manifiesto: no se tocan.
 *   - Avisos push (M5): `push` + `notificationclick`; el contrato del payload
 *     es { title, body, url?, tag?, icon?, badge? } (docs/specs/app-atleta/m5-push/).
 *     El de un mensaje del entrenador es { title, body, url: "/coach", tag: "chat" }:
 *     pulsarlo enfoca la app y la lleva a /coach, y como lleva `tag` el SW pone
 *     `renotify` para que cada mensaje nuevo siga sonando. Los del grupo
 *     (`lib/grupo-social/avisos-texto.ts`) llevan url "/grupo" y tag
 *     "grupo-aplauso" / "grupo-comentario"; el tablón y las insignias los emite
 *     el entrenador. Pulsar cualquiera abre SU `url`, sin casos especiales.
 */
export function fuenteDelServiceWorker(version: string, iconos: IconosDeMarca = marca.iconos): string {
  return `// Nexo — service worker, versión ${version.replace(/[^\w.-]/g, "")}
const VERSION = ${JSON.stringify(version)};
const CACHE = "entrenos-atleta-" + VERSION;
const OFFLINE_URL = "/offline.html";
const STATIC_ASSETS = [OFFLINE_URL, ${JSON.stringify(iconos.svg)}, ${JSON.stringify(iconos.png192)}];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        STATIC_ASSETS.map((asset) =>
          cache.add(new Request(asset, { cache: "reload" })).catch(() => {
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
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.tipo === "version" && event.ports && event.ports[0]) {
    event.ports[0].postMessage(VERSION);
  }
});

function isNoStore(res) {
  const cc = res.headers.get("Cache-Control");
  return typeof cc === "string" && cc.toLowerCase().includes("no-store");
}

function isCacheableAsset(url) {
  if (url.origin !== self.location.origin) return false;
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icon") ||
    url.pathname.startsWith("/marcas/") ||
    url.pathname === "/apple-touch-icon.png" ||
    url.pathname === OFFLINE_URL
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/login") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/recuperar") ||
    url.pathname.startsWith("/poner-contrasena") ||
    url.pathname.startsWith("/_next/data/") ||
    url.pathname.endsWith("manifest.webmanifest") ||
    url.pathname === "/sw.js"
  ) {
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() =>
        caches.match(OFFLINE_URL).then(
          (cached) =>
            cached ||
            new Response('<!doctype html><html lang="es"><meta charset="utf-8"><title>Sin conexion</title><h1>Sin conexion</h1>', {
              headers: { "Content-Type": "text/html; charset=utf-8" },
            }),
        ),
      ),
    );
    return;
  }

  if (isCacheableAsset(url)) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req).then(
          (cached) =>
            cached ||
            fetch(req).then((res) => {
              if (res.ok && res.type !== "opaque" && !isNoStore(res)) {
                cache.put(req, res.clone()).catch(() => {});
              }
              return res;
            }),
        ),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (e) {
      payload = { body: event.data.text() };
    }
  }
  const title = payload.title || "Nexo";
  const options = {
    body: payload.body || "",
    icon: payload.icon || ${JSON.stringify(iconos.png192)},
    // El badge de Android es una SILUETA: solo usa el canal alfa. Con el icono a
    // color salía un cuadrado blanco en la barra de notificaciones.
    badge: payload.badge || ${JSON.stringify(iconos.badge96)},
    tag: payload.tag,
    // Con un \`tag\` repetido el aviso nuevo REEMPLAZA al anterior; sin renotify
    // lo haría en silencio y el segundo mensaje del entrenador no sonaría ni
    // vibraría. Con tag es obligatorio ponerlo a true; SIN tag, renotify a true
    // lanza TypeError, así que solo se manda cuando hay tag.
    renotify: Boolean(payload.tag),
    data: { url: payload.url || "/" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = new URL(data.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (new URL(client.url).origin !== self.location.origin) continue;
        if ("focus" in client) {
          const focused = client.focus();
          if (client.url !== targetUrl && "navigate" in client) {
            return Promise.resolve(focused)
              .then(() => client.navigate(targetUrl))
              // Algún navegador no deja navegar a una pestaña ya abierta: se abre otra.
              .catch(() => (self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined));
          }
          return focused;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    }),
  );
});
`;
}
