import "server-only";

import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import type { PuntoDeRuta } from "@/lib/rutas/gpx";

import { dentroDeLaPrevision, obtenerFranjasDeVariosSitios } from "./prevision-del-dia";
import { recortarPrevision, rejillaDeLaRuta, type PrevisionDeLaRuta } from "./rejilla-de-la-ruta";

/**
 * LA PREVISIÓN DE UNA RUTA PARA UN DÍA, con la red: la rejilla de la ruta
 * (`rejillaDeLaRuta`) en UNA petición a Open-Meteo con los siete días
 * (`obtenerFranjasDeVariosSitios`, 30 min de caché por URL: el detalle y la
 * comparativa de la misma ruta comparten la entrada), recortada a las horas
 * que puede usar una salida de ese día (`recortarPrevision`).
 *
 * Lo llaman las páginas de «Mis rutas» (`app/(app)/rutas/[id]/page.tsx` y
 * `app/(app)/rutas/comparar/page.tsx`), después de `requireAthlete`.
 * `ok: false` = la petición falló: se dice, nunca se hace pasar por «seco».
 */
export type LecturaDePrevisionDeRuta = { ok: true; prevision: PrevisionDeLaRuta } | { ok: false; error: string };

export async function leerPrevisionDeLaRuta(
  puntos: readonly PuntoDeRuta[],
  fecha: string,
  hoy: string,
  fetchImpl: typeof fetch = fetch,
): Promise<LecturaDePrevisionDeRuta> {
  if (!dentroDeLaPrevision(fecha, hoy)) return { ok: false, error: "Fuera del alcance de la previsión." };
  const rejilla = rejillaDeLaRuta(puntos);
  if (rejilla.length === 0) return { ok: false, error: "La ruta no tiene puntos." };
  const r = await obtenerFranjasDeVariosSitios(rejilla, [fecha, sumarDias(fecha, 1)], hoy, fetchImpl);
  if (!r.ok) return r;
  return { ok: true, prevision: recortarPrevision({ rejilla, franjas: r.sitios }, fecha) };
}
