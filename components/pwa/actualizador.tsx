"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { canUseServiceWorker, ensureServiceWorkerRegistration } from "@/lib/push/browser";
import { decidirRecarga, INTERVALO_COMPROBACION_MS, preguntarVersion } from "@/lib/pwa/recarga";
import { VERSION_APP } from "@/lib/pwa/version";

/**
 * Registra el service worker y mantiene la app AL DÍA sin que el atleta haga
 * nada (sustituye a `app/sw-register.tsx`). Lo monta `app/layout.tsx`.
 *
 * 1. Pregunta si hay versión nueva (`registration.update()`) al volver la app
 *    a primer plano y cada 30 min con ella delante. Cada despliegue cambia los
 *    bytes de `/sw.js` (`lib/pwa/service-worker.ts`), así que el navegador lo
 *    instala y entra solo (skipWaiting + clients.claim).
 * 2. Cuando el SW nuevo toma el control (`controllerchange`), le pregunta su
 *    versión. Si es la de esta página (la primera apertura tras un despliegue:
 *    el HTML ya vino de la red), no hace nada; si es otra o no contesta,
 *    recarga — salvo que haya un formulario a medias: entonces espera al
 *    siguiente cambio de ruta. La regla es pura, en `lib/pwa/recarga.ts`.
 *
 * «A medias» = se ha escrito en un campo desde la última navegación o el
 * último envío. Se escucha en el documento (`input`/`change`), así que vale
 * para los campos controlados de React, cuyo `defaultValue` no sirve de pista.
 */

let formularioAMedias = false;
let recargaPendiente = false;

export function Actualizador() {
  const pathname = usePathname();

  // Cambio de ruta = siguiente navegación: lo escrito se ha ido o enviado.
  useEffect(() => {
    formularioAMedias = false;
    if (recargaPendiente) window.location.reload();
  }, [pathname]);

  useEffect(() => {
    if (!canUseServiceWorker()) return;
    const sw = navigator.serviceWorker;
    const habiaControlador = sw.controller !== null;
    let recargando = false;

    const alEscribir = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) {
        formularioAMedias = true;
      }
    };
    const alEnviar = () => {
      formularioAMedias = false;
    };
    document.addEventListener("input", alEscribir, true);
    document.addEventListener("change", alEscribir, true);
    document.addEventListener("submit", alEnviar, true);

    const alCambiarControlador = async () => {
      if (recargando || !habiaControlador) return;
      const versionNueva = await preguntarVersion(sw.controller);
      if (recargando) return;
      // `formularioAMedias` se mira DESPUÉS de preguntar: pudo empezar a escribir mientras tanto.
      const d = decidirRecarga({ habiaControlador, formularioAMedias, versionDeLaPagina: VERSION_APP, versionNueva });
      if (d === "recargar") {
        recargando = true;
        window.location.reload();
      } else if (d === "esperar") {
        recargaPendiente = true;
      }
    };
    sw.addEventListener("controllerchange", alCambiarControlador);

    let registro: ServiceWorkerRegistration | null = null;
    const comprobar = () => {
      if (document.visibilityState !== "visible" || !registro) return;
      registro.update().catch(() => {
        /* sin red: ya se comprobará la próxima vez */
      });
    };
    const alCargar = () => {
      void ensureServiceWorkerRegistration().then((r) => {
        registro = r;
        comprobar();
      });
    };
    if (document.readyState === "complete") alCargar();
    else window.addEventListener("load", alCargar, { once: true });

    document.addEventListener("visibilitychange", comprobar);
    const intervalo = window.setInterval(comprobar, INTERVALO_COMPROBACION_MS);

    return () => {
      document.removeEventListener("input", alEscribir, true);
      document.removeEventListener("change", alEscribir, true);
      document.removeEventListener("submit", alEnviar, true);
      sw.removeEventListener("controllerchange", alCambiarControlador);
      window.removeEventListener("load", alCargar);
      document.removeEventListener("visibilitychange", comprobar);
      window.clearInterval(intervalo);
    };
  }, []);

  return null;
}
