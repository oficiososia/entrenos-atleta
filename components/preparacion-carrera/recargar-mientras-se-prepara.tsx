"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * (52) «Estoy preparando tu plan…»: mientras el plan se genera solo («Generar y
 * entregar al recibir»), el enlace personal se vuelve a pedir al servidor cada
 * `cadaSegundos` (sin recargar la página ni perder el scroll), como mucho
 * `maximo` veces: si no llega en ese rato, se queda como está (la petición
 * espera a su entrenador). (55) Con `hasta` (la entrega con retraso), una sola
 * vez a esa hora y al volver a la pestaña si ya pasó. No pinta nada.
 */
export function RecargarMientrasSePrepara({ cadaSegundos = 15, maximo = 60, hasta }: { cadaSegundos?: number; maximo?: number; hasta?: string }) {
  const router = useRouter();
  useEffect(() => {
    // (55) Con hora: una vez a esa hora (la base lo entrega al mirarlo) y al volver a la pestaña si ya pasó.
    if (hasta) {
      const a = Date.parse(hasta);
      if (!Number.isFinite(a)) return;
      const alVolver = () => {
        if (document.visibilityState === "visible" && Date.now() >= a) router.refresh();
      };
      const t = window.setTimeout(() => router.refresh(), Math.min(Math.max(a - Date.now() + 5_000, 1_000), 2_147_000_000));
      document.addEventListener("visibilitychange", alVolver);
      return () => {
        window.clearTimeout(t);
        document.removeEventListener("visibilitychange", alVolver);
      };
    }
    let veces = 0;
    const t = window.setInterval(() => {
      if (++veces > maximo) return window.clearInterval(t);
      if (document.visibilityState === "visible") router.refresh();
    }, cadaSegundos * 1000);
    return () => window.clearInterval(t);
  }, [router, cadaSegundos, maximo, hasta]);
  return null;
}
