/**
 * callados.ts — LOS PENDIENTES QUE ESTE DISPOSITIVO HA CALLADO («Ahora no»),
 * en una cookie. Sin base ni navegador: solo texto y fechas.
 *
 * «Ahora no» ya se guardaba en `localStorage` (`components/hoy/avisos.ts`),
 * que el servidor no ve: «Avisos» pintaba «Para hacer» con lo callado y el
 * navegador lo quitaba al despertar, con lo de debajo subiendo de golpe. Con
 * la misma marca en una cookie, el servidor ya pinta lo que se va a ver.
 *
 * Formato: `disponibilidad.<cuándo en base 36>_reloj.<cuándo en base 36>`.
 * No lleva de quién es: son tres días, y en un móvil compartido lo peor que
 * pasa es que al otro le tarde ese rato en salir el mismo recordatorio.
 */

import { cerradoHacePoco, ORDEN_DE_AVISOS, ordenarAvisos, PAUSA_MS, type AvisoId, type Cerrados } from "@/components/hoy/avisos";

export const COOKIE_DE_CALLADOS = "nexo_callados";

/** La cookie dura lo que dura el silencio. */
const VIDA_S = Math.ceil(PAUSA_MS / 1000);

/** El valor de la cookie → cuándo se calló cada uno. Cualquier cosa rara, nada. */
export function leerCallados(crudo: string | null | undefined): Cerrados {
  const out: Cerrados = {};
  if (!crudo) return out;
  for (const trozo of crudo.split("_").slice(0, 8)) {
    const [id, cuando36] = trozo.split(".");
    const cuando = parseInt(cuando36 ?? "", 36);
    if (ORDEN_DE_AVISOS.includes(id as AvisoId) && Number.isFinite(cuando) && cuando > 0) out[id as AvisoId] = cuando;
  }
  return out;
}

export function escribirCallados(cerrados: Cerrados): string {
  return ORDEN_DE_AVISOS.filter((id) => cerrados[id] != null)
    .map((id) => `${id}.${Math.round(cerrados[id]!).toString(36)}`)
    .join("_");
}

/** La línea para `document.cookie`. */
export function cookieDeCallados(cerrados: Cerrados, seguro: boolean): string {
  return `${COOKIE_DE_CALLADOS}=${escribirCallados(cerrados)}; path=/; max-age=${VIDA_S}; samesite=lax${seguro ? "; secure" : ""}`;
}

/** El valor de la cookie dentro de `document.cookie` (o null). */
export function calladosEnLasCookies(todas: string): string | null {
  for (const trozo of todas.split(";")) {
    const [nombre, ...resto] = trozo.trim().split("=");
    if (nombre === COOKIE_DE_CALLADOS) return resto.join("=");
  }
  return null;
}

/** Los que siguen callados ahora, como texto estable: «», «reloj», «disponibilidad,reloj». */
export function calladosAhora(cerrados: Cerrados, ahoraMs: number): string {
  return ordenarAvisos(ORDEN_DE_AVISOS)
    .filter((id) => cerradoHacePoco(id, cerrados, ahoraMs))
    .join(",");
}

/** Lo que el servidor le pasa a la pantalla: los callados, ahora, según la cookie que le llegó. */
export function calladosDelServidor(crudo: string | null | undefined, ahoraMs: number = Date.now()): string {
  return calladosAhora(leerCallados(crudo), ahoraMs);
}

/** La más reciente de cada uno: lo de la cookie y lo de `localStorage` son la misma lista. */
export function juntarCallados(a: Cerrados, b: Cerrados): Cerrados {
  const out: Cerrados = {};
  for (const id of ORDEN_DE_AVISOS) {
    const t = Math.max(a[id] ?? 0, b[id] ?? 0);
    if (t > 0) out[id] = t;
  }
  return out;
}
