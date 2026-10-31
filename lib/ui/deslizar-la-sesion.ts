/**
 * Deslizar la tarjeta de una sesión PENDIENTE para marcarla hecha o saltarla:
 * las decisiones, sin DOM. Lo usa `<DeslizarLaSesion>`
 * (`components/agenda/deslizar-la-sesion.tsx`), que pone los eventos sobre la
 * tarjeta del detalle del día (`components/assignment-card.tsx`).
 *
 * Reutiliza de `lib/ui/gesto-horizontal.ts` lo que no cambia entre gestos
 * laterales —la franja del borde que es del sistema (`empiezaEnElBorde`) y la
 * decisión lateral/scroll tras la holgura (`reconocer`)— y de
 * `lib/ui/gesto-hoja.ts` la velocidad al final del gesto (`velocidadDe`).
 *
 * Las reglas, en números:
 *  · A la DERECHA → «hecho»; a la IZQUIERDA → «saltar». Es lo que hacen los
 *    botones «Marcar hecho» y «Saltar» de la misma tarjeta: el gesto no añade
 *    nada que no tenga botón.
 *  · Se confirma al soltar si el dedo ha recorrido `FRACCION_UMBRAL` del ancho
 *    de la tarjeta (nunca menos de `UMBRAL_MINIMO` px), o si el final del gesto
 *    es rápido (`VELOCIDAD_RAPIDA` px/ms) y ya lleva `RECORRIDO_RAPIDO` px. En
 *    los dos casos, más de lado que en vertical.
 *  · Hasta el umbral la tarjeta va pegada al dedo; pasado, se frena (la mitad)
 *    para que se note que «ya está». Hacia un lado sin acción, apenas se mueve.
 */

import { empiezaEnElBorde, reconocer, seguirAlDedo } from "./gesto-horizontal";
import { velocidadDe, type Muestra } from "./gesto-hoja";

export { empiezaEnElBorde, reconocer };

/** Fracción del ancho de la tarjeta que hay que recorrer para confirmar. */
export const FRACCION_UMBRAL = 0.38;
/** El umbral nunca baja de aquí, en px (una tarjeta estrecha no se dispara sola). */
export const UMBRAL_MINIMO = 96;
/** Velocidad lateral (px/ms) a partir de la cual un gesto corto también confirma. */
export const VELOCIDAD_RAPIDA = 0.65;
/** Recorrido mínimo de ese gesto rápido, en px. */
export const RECORRIDO_RAPIDO = 64;
/** Lo que se deja mover la tarjeta hacia un lado sin acción, en px. */
export const TOPE_SIN_ACCION = 24;

export type AccionDelGesto = "hecho" | "saltar";

/** Qué acciones hay hoy en la tarjeta (las que tienen botón). */
export type AccionesPermitidas = Record<AccionDelGesto, boolean>;

/** El dedo a la derecha marca hecho; a la izquierda, salta. */
export function accionDe(dx: number): AccionDelGesto {
  return dx > 0 ? "hecho" : "saltar";
}

/** El recorrido que confirma en una tarjeta de `ancho` px. */
export function umbralDe(ancho: number): number {
  return Math.max(UMBRAL_MINIMO, ancho * FRACCION_UMBRAL);
}

/** ¿Ha cruzado ya el umbral? Es el momento del «clic» háptico. */
export function pasaElUmbral(dx: number, ancho: number): boolean {
  return Math.abs(dx) >= umbralDe(ancho);
}

/** De 0 a 1: cuánto le falta al dedo para el umbral (lo usa el fondo revelado). */
export function progresoDe(dx: number, ancho: number): number {
  return Math.min(1, Math.abs(dx) / umbralDe(ancho));
}

/**
 * Lo que se mueve la tarjeta con el dedo `dx` px desplazado: igual que el dedo
 * hasta el umbral, a mitad de ritmo pasado él, y casi nada hacia un lado que
 * no tiene acción.
 */
export function seguirLaTarjeta(dx: number, ancho: number, permitidas: AccionesPermitidas): number {
  if (dx === 0) return 0;
  if (!permitidas[accionDe(dx)]) return seguirAlDedo(dx, true, TOPE_SIN_ACCION);
  const umbral = umbralDe(ancho);
  const d = Math.abs(dx);
  const movido = d <= umbral ? d : umbral + (d - umbral) / 2;
  return Math.sign(dx) * movido;
}

/** Velocidad lateral (px/ms, positiva hacia la derecha) al final del gesto. */
export function velocidadLateral(muestras: readonly { t: number; x: number }[]): number {
  // `velocidadDe` mide un eje cualquiera: se le pasa el horizontal.
  return velocidadDe(muestras.map((m): Muestra => ({ t: m.t, y: m.x })));
}

/**
 * Al soltar: la acción que toca, o `null` si no llega (ni por recorrido ni por
 * rapidez), si ha ido más en vertical que de lado o si hacia ese lado no hay
 * acción.
 */
export function decidirAlSoltar({
  dx,
  dy,
  ancho,
  velocidad,
  permitidas,
}: {
  dx: number;
  dy: number;
  ancho: number;
  velocidad: number;
  permitidas: AccionesPermitidas;
}): AccionDelGesto | null {
  if (dx === 0 || Math.abs(dx) <= Math.abs(dy)) return null;
  const accion = accionDe(dx);
  if (!permitidas[accion]) return null;
  if (pasaElUmbral(dx, ancho)) return accion;
  const rapido =
    Math.abs(dx) >= RECORRIDO_RAPIDO &&
    Math.sign(velocidad) === Math.sign(dx) &&
    Math.abs(velocidad) >= VELOCIDAD_RAPIDA;
  return rapido ? accion : null;
}
