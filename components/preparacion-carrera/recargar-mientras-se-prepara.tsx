"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * (52) «Estoy preparando tu plan…»: mientras el plan se genera solo («Generar y
 * entregar al recibir»), el enlace personal se vuelve a pedir al servidor (sin
 * recargar la página ni perder el scroll; no llama a la IA: solo relee el estado).
 * (6-dic) Deprisa al principio, que es cuando llega (en producción, 24-47 s tras
 * pedir): cada `rapidoSegundos` durante los primeros `rapidoDurante` segundos y,
 * después, cada `cadaSegundos`, como mucho `maximo` veces en total: si no llega en
 * ese rato, se queda como está (la petición espera a su entrenador). Solo con la
 * pestaña visible. (55) Con `hasta` (la entrega con retraso), una sola vez a esa
 * hora y al volver a la pestaña si ya pasó. No pinta nada.
 */
export function RecargarMientrasSePrepara({
  cadaSegundos = 15,
  rapidoSegundos = 5,
  rapidoDurante = 180,
  maximo = 80,
  hasta,
}: {
  cadaSegundos?: number;
  rapidoSegundos?: number;
  rapidoDurante?: number;
  maximo?: number;
  hasta?: string;
}) {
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
    const inicio = Date.now();
    let veces = 0;
    let t = 0;
    const siguiente = () => {
      if (++veces > maximo) return;
      const rapido = Date.now() - inicio < rapidoDurante * 1000;
      t = window.setTimeout(
        () => {
          if (document.visibilityState === "visible") router.refresh();
          siguiente();
        },
        (rapido ? rapidoSegundos : cadaSegundos) * 1000,
      );
    };
    siguiente();
    return () => window.clearTimeout(t);
  }, [router, cadaSegundos, rapidoSegundos, rapidoDurante, maximo, hasta]);
  return null;
}
