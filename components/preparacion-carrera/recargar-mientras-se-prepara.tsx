"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * (52) «Estoy preparando tu plan…»: mientras el plan se genera solo («Generar y
 * entregar al recibir»), el enlace personal se vuelve a pedir al servidor cada
 * `cadaSegundos` (sin recargar la página ni perder el scroll), como mucho
 * `maximo` veces: si no llega en ese rato, se queda como está (la petición
 * espera a su entrenador). No pinta nada.
 */
export function RecargarMientrasSePrepara({ cadaSegundos = 15, maximo = 60 }: { cadaSegundos?: number; maximo?: number }) {
  const router = useRouter();
  useEffect(() => {
    let veces = 0;
    const t = window.setInterval(() => {
      if (++veces > maximo) return window.clearInterval(t);
      if (document.visibilityState === "visible") router.refresh();
    }, cadaSegundos * 1000);
    return () => window.clearInterval(t);
  }, [router, cadaSegundos, maximo]);
  return null;
}
