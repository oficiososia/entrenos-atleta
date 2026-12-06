/**
 * LOS DATOS DEL CARRUSEL DE INSTAGRAM (`/preparar/<entrenador>/<carrera>/carrusel/<n>.png`):
 *   · la carrera y el entrenador, con la MISMA puerta y las mismas lecturas que
 *     la historia (`leerDatosParaCompartir`: apagado, dirección o carrera
 *     desconocidas → null y la ruta da 404);
 *   · y lo de la guía PUBLICADA (`guia.html` del bucket `guias`, la URL de
 *     `urlDeLaGuia`), leído con `guiaParaElCarrusel`. Sin guía publicada, o si
 *     Storage no contesta, `guia` es null y las diapositivas salen sin esos
 *     datos (nunca inventados).
 * El HTML de la guía pesa ~1 MB: se guarda en memoria del proceso un minuto
 * (la misma caché que la guía, `CACHE_DE_LA_GUIA`) para no bajarlo cuatro
 * veces al pedir las cuatro diapositivas. No escribe nada.
 */
import "server-only";

import { urlDeLaGuia } from "../guia-publica";
import { leerDatosParaCompartir, type DatosParaCompartir } from "./datos";
import { guiaParaElCarrusel, type GuiaParaElCarrusel } from "./guia-para-el-carrusel";

const UN_MINUTO_MS = 60_000;
const TIEMPO_MS = 5000;
const MAX_BYTES = 8 * 1024 * 1024;

const enMemoria = new Map<string, { html: string; en: number }>();

/** El `guia.html` publicado, o null (no está, no contesta o es demasiado grande). `pedir` se cambia en los tests. */
export async function htmlDeLaGuiaPublicada(entrenador: string, carrera: string, pedir: typeof fetch = fetch, ahora = Date.now()): Promise<string | null> {
  const url = urlDeLaGuia(entrenador, carrera);
  if (!url) return null;
  const guardada = enMemoria.get(url);
  if (guardada && ahora - guardada.en < UN_MINUTO_MS) return guardada.html;
  try {
    const r = await pedir(url, { cache: "no-store", signal: AbortSignal.timeout(TIEMPO_MS) });
    if (!r.ok) return null;
    const html = await r.text();
    if (!html || html.length > MAX_BYTES) return null;
    if (enMemoria.size >= 8) enMemoria.delete(enMemoria.keys().next().value!);
    enMemoria.set(url, { html, en: ahora });
    return html;
  } catch {
    return null;
  }
}

export interface DatosDelCarrusel {
  d: DatosParaCompartir;
  guia: GuiaParaElCarrusel | null;
}

/**
 * null = 404 (la misma puerta que la historia). `aspecto`, la forma del hueco
 * del mapa; `conGuia`, si esta diapositiva lee la guía (la 3 y la 4, no).
 */
export async function leerDatosDelCarrusel(entrenador: string, carrera: string, aspecto: number, conGuia = true): Promise<DatosDelCarrusel | null> {
  const d = await leerDatosParaCompartir(entrenador, carrera);
  if (!d) return null;
  const html = conGuia ? await htmlDeLaGuiaPublicada(entrenador, carrera) : null;
  return { d, guia: html ? guiaParaElCarrusel(html, aspecto) : null };
}
