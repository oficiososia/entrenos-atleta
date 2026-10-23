import { fuenteDelServiceWorker } from "@/lib/pwa/service-worker";
import { VERSION_APP } from "@/lib/pwa/version";

/**
 * `/sw.js` — el service worker con la versión del despliegue dentro (ver
 * `lib/pwa/service-worker.ts`). No toca datos de la petición, así que se
 * prerenderiza en el build. `no-cache`: el navegador lo revalida siempre
 * (además se registra con `updateViaCache: "none"`, `lib/push/browser.ts`).
 */
export function GET() {
  return new Response(fuenteDelServiceWorker(VERSION_APP), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, max-age=0, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
