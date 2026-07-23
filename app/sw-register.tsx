"use client";

import { useEffect } from "react";

import {
  canUseServiceWorker,
  ensureServiceWorkerRegistration,
} from "@/lib/push/browser";

/**
 * Registra el service worker en producción (una vez cargada la página).
 *
 * El gate de producción y el registro idempotente viven en
 * `lib/push/browser.ts` (fuente única): tanto este registro automático como el
 * alta de avisos push pasan por `ensureServiceWorkerRegistration()`, así que no
 * se pueden desincronizar.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!canUseServiceWorker()) return;

    const onLoad = () => {
      void ensureServiceWorkerRegistration();
    };
    window.addEventListener("load", onLoad);
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return null;
}
