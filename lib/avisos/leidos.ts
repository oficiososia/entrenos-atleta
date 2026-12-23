/**
 * leidos.ts — QUÉ AVISOS HA LEÍDO ESTE DISPOSITIVO. PURO.
 *
 * Nada en la base guarda «leído» de un aviso (solo los mensajes tienen su
 * `read_at`, que pone el chat al abrirlo). Hasta que exista la tabla de
 * avisos, lo recuerda EL DISPOSITIVO en una cookie: así el servidor pinta ya
 * lo leído y lo no leído (sin parpadeo) y la campana de «Hoy» y la pantalla
 * «Avisos» leen lo mismo. En otro móvil, lo leído aquí sale sin leer: es el
 * precio de no tener tabla.
 *
 * La cookie guarda dos cosas, y poco:
 *   · `hasta`: todo lo anterior a ese instante está leído («Leer todo»).
 *   · `ids`: los avisos sueltos que se han tocado después.
 * Y de quién son: en un móvil compartido, lo leído por uno no vale para otro.
 *
 * Formato: `1.<atleta>.<hasta en base 36>.<id_id_id>`.
 */

import type { Novedad } from "./modelo";

export const COOKIE_DE_LEIDOS = "nexo_avisos";

/** Un año largo: lo que deja guardar un navegador (400 días). */
export const VIDA_DE_LA_COOKIE_S = 400 * 24 * 60 * 60;

/** Cuántos avisos sueltos se recuerdan: los que caben en la pantalla. */
const TOPE_DE_IDS = 30;

const VERSION = "1";

export interface Leidos {
  /** Milisegundos: lo de antes (o de ese instante) está leído. */
  hasta: number;
  /** Los tocados uno a uno después de `hasta`. */
  ids: readonly string[];
}

export const NADA_LEIDO: Leidos = { hasta: 0, ids: [] };

/** Lo que va en la cookie para saber de quién es: nada que identifique fuera de la app. */
export function atletaCorto(athleteId: string): string {
  return athleteId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase();
}

const ID_VALIDO = /^[a-z0-9]{2,24}$/;

/** El valor de la cookie → lo leído. Cualquier cosa rara, o de otro atleta, es «nada». */
export function leerLeidos(crudo: string | null | undefined, atleta: string): Leidos {
  if (!crudo) return NADA_LEIDO;
  const [version, quien, hasta36, lista = ""] = crudo.split(".");
  if (version !== VERSION || !quien || quien !== atleta) return NADA_LEIDO;
  const hasta = parseInt(hasta36 ?? "", 36);
  if (!Number.isFinite(hasta) || hasta < 0) return NADA_LEIDO;
  const ids = lista
    .split("_")
    .filter((id) => ID_VALIDO.test(id))
    .slice(0, TOPE_DE_IDS);
  return { hasta, ids };
}

/** Lo leído → el valor de la cookie. */
export function escribirLeidos(l: Leidos, atleta: string): string {
  const ids = l.ids.filter((id) => ID_VALIDO.test(id)).slice(-TOPE_DE_IDS);
  return [VERSION, atleta, Math.max(0, Math.round(l.hasta)).toString(36), ids.join("_")].join(".");
}

/** La línea para `document.cookie`. `seguro`: la página va por https. */
export function cookieDeLeidos(l: Leidos, atleta: string, seguro: boolean): string {
  return `${COOKIE_DE_LEIDOS}=${escribirLeidos(l, atleta)}; path=/; max-age=${VIDA_DE_LA_COOKIE_S}; samesite=lax${seguro ? "; secure" : ""}`;
}

/** El valor de nuestra cookie dentro de `document.cookie`, o `null`. */
export function valorEnLasCookies(todas: string): string | null {
  for (const trozo of todas.split(";")) {
    const [nombre, ...resto] = trozo.trim().split("=");
    if (nombre === COOKIE_DE_LEIDOS) return resto.join("=") || null;
  }
  return null;
}

export function estaLeido(n: Novedad, l: Leidos): boolean {
  return n.leidoEnOrigen || n.cuandoMs <= l.hasta || l.ids.includes(n.id);
}

export function cuantosSinLeer(novedades: readonly Novedad[], l: Leidos): number {
  let n = 0;
  for (const x of novedades) if (!estaLeido(x, l)) n++;
  return n;
}

/** Tocar un aviso lo lee. */
export function conLeido(l: Leidos, id: string): Leidos {
  if (!ID_VALIDO.test(id) || l.ids.includes(id)) return l;
  return { hasta: l.hasta, ids: [...l.ids, id].slice(-TOPE_DE_IDS) };
}

/**
 * «Leer todo»: lo de la lista, y lo que haya llegado hasta ahora, queda leído.
 * La lista de sueltos se vacía: todos caen ya antes de `hasta`.
 */
export function conTodoLeido(l: Leidos, novedades: readonly Novedad[], ahora: number): Leidos {
  let hasta = Math.max(l.hasta, ahora);
  for (const n of novedades) if (Number.isFinite(n.cuandoMs)) hasta = Math.max(hasta, n.cuandoMs);
  return { hasta, ids: [] };
}

/** Fuera los sueltos que ya no están en la lista o que `hasta` ya cubre. */
export function podar(l: Leidos, novedades: readonly Novedad[]): Leidos {
  const vivos = new Set(novedades.filter((n) => n.cuandoMs > l.hasta).map((n) => n.id));
  const ids = l.ids.filter((id) => vivos.has(id));
  return ids.length === l.ids.length ? l : { hasta: l.hasta, ids };
}
