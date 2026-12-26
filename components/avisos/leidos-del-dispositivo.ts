"use client";

/**
 * leidos-del-dispositivo.ts — lo leído, VIVO en el navegador. La cookie es la
 * de `lib/avisos/leidos.ts`; aquí, el gancho que la lee y la escribe.
 *
 * El servidor pinta con la cookie que le llegó (`delServidor`) y el navegador
 * sigue con la suya: así, al volver a «Hoy» o a «Avisos» por una pantalla ya
 * guardada, lo que se acaba de leer sale leído aunque el servidor no haya
 * vuelto a contestar. La campana y la lista usan este mismo gancho: no pueden
 * decir cosas distintas.
 */

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { cookieDeLeidos, escribirLeidos, leerLeidos, valorEnLasCookies, type Leidos } from "@/lib/avisos/leidos";

const CAMBIO = "nexo:avisos-leidos";

/** Si el navegador no guarda cookies, lo leído dura lo que dure la carga. */
let enMemoria: string | null = null;

function suscribir(avisar: () => void): () => void {
  window.addEventListener(CAMBIO, avisar);
  window.addEventListener("pageshow", avisar);
  document.addEventListener("visibilitychange", avisar);
  return () => {
    window.removeEventListener(CAMBIO, avisar);
    window.removeEventListener("pageshow", avisar);
    document.removeEventListener("visibilitychange", avisar);
  };
}

function delNavegador(): string {
  return enMemoria ?? valorEnLasCookies(document.cookie) ?? "";
}

export function useLeidos(atleta: string, delServidor: string): { leidos: Leidos; guardar: (l: Leidos) => void } {
  const crudo = useSyncExternalStore(suscribir, delNavegador, () => delServidor);
  const leidos = useMemo(() => leerLeidos(crudo, atleta), [crudo, atleta]);
  const guardar = useCallback(
    (l: Leidos) => {
      const valor = escribirLeidos(l, atleta);
      document.cookie = cookieDeLeidos(l, atleta, window.location.protocol === "https:");
      // ¿Se ha guardado? Si no (cookies cerradas), en memoria.
      enMemoria = valorEnLasCookies(document.cookie) === valor ? null : valor;
      window.dispatchEvent(new Event(CAMBIO));
    },
    [atleta],
  );
  return { leidos, guardar };
}
