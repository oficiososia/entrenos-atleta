"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import type { Punto } from "@/lib/geo";
import { queHacerConLaPosicion } from "@/lib/meteo/posicion-del-dispositivo";

import { dejarDeUsarPosicionDelDispositivo, usarPosicionDelDispositivo } from "./tiempo-actions";
import { EVENTO_UBICACION, leerPreferencia, posicionSiHayPermiso } from "./ubicacion-del-dispositivo";

/**
 * EL VIGÍA DE LA UBICACIÓN (cliente). No pinta nada. Al abrir la app, al
 * volver a ella y al cambiar la preferencia: si «usar mi ubicación» está
 * activo en este dispositivo y el navegador YA tiene el permiso, lee la
 * posición (sin diálogo) y decide con `queHacerConLaPosicion` si el tiempo
 * pasa a ser el de donde está; si cambia algo, lo deja en el servidor
 * (`usarPosicionDelDispositivo` / `dejarDeUsarPosicionDelDispositivo`) y
 * refresca. Nunca pide permiso: eso solo pasa al tocar «Usar mi ubicación».
 * Lo monta `vigia-de-la-ubicacion.tsx`, una vez, en el layout de la app.
 */
export function VigiaCliente({ guardada, actual }: { guardada: Punto | null; actual: Punto | null }) {
  const router = useRouter();
  const ocupado = useRef(false);

  useEffect(() => {
    // Sin «¿sigue montado?»: en desarrollo React monta, desmonta y vuelve a
    // montar los efectos, y esa marca dejaba la primera revisión a medias y la
    // segunda fuera por `ocupado`. Las dos actions son idempotentes.
    const revisar = async () => {
      if (ocupado.current || !guardada) return;
      ocupado.current = true;
      try {
        const posicion = leerPreferencia() ? await posicionSiHayPermiso() : null;
        const que = queHacerConLaPosicion({ posicion, guardada, actual });
        if (que === "usar" && posicion) {
          if (await usarPosicionDelDispositivo(posicion)) router.refresh();
        } else if (que === "dejar") {
          if (await dejarDeUsarPosicionDelDispositivo()) router.refresh();
        }
      } catch (e) {
        // Nunca rompe nada: se queda la localidad guardada.
        console.warn("[meteo.vigia]", e);
      } finally {
        ocupado.current = false;
      }
    };
    const alVolver = () => {
      if (document.visibilityState === "visible") void revisar();
    };
    void revisar();
    window.addEventListener(EVENTO_UBICACION, revisar);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.removeEventListener(EVENTO_UBICACION, revisar);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [router, guardada, actual]);

  return null;
}
