/**
 * Tirar hacia abajo para recargar: las decisiones, sin DOM. Lo usa
 * `useTirarParaRecargar` (`components/ui/use-tirar-para-recargar.ts`), que
 * pone los eventos sobre el área de scroll del shell desde «Hoy» y
 * «Actividades» (`<TirarParaRecargar>`, `components/ui/tirar-para-recargar.tsx`).
 *
 * Reutiliza de `lib/ui/gesto-horizontal.ts` la decisión tras la holgura
 * (`reconocer`): hasta `HOLGURA` px no se sabe; luego gana el eje por el que
 * más se ha ido. Es el mismo arranque que bajar una hoja desde su cuerpo
 * (`lib/ui/gesto-hoja.ts`), con el área de scroll en lugar de la hoja.
 *
 * Las reglas, en números:
 *  · Solo HACIA ABAJO y solo con el scroll arriba del todo (el del área y el de
 *    todo lo que haya entre el dedo y ella). Hacia arriba, de lado o con algo
 *    desplazado, es del navegador.
 *  · El indicador baja con resistencia: `TOPE · d / (d + TOPE)` —pegado al
 *    dedo al principio, cada vez más pesado y nunca más de `TOPE` px—.
 *  · Recarga si al soltar el indicador ha bajado `UMBRAL` px (unos 120 px de
 *    dedo). Mientras recarga se queda en `REPOSO` px, girando.
 */

import { reconocer } from "./gesto-horizontal";

/** Lo que tiene que bajar el indicador para recargar al soltar, en px. */
export const UMBRAL = 68;
/** Lo más que baja el indicador, en px (asíntota de la resistencia). */
export const TOPE = 160;
/** Donde se queda el indicador mientras recarga, en px. */
export const REPOSO = 56;

/** Mientras se espera a la holgura: aún no se sabe, es nuestro, o es del navegador. */
export type Inicio = "esperando" | "tirar" | "soltar";

/** Con el desplazamiento hasta ahora (positivo = hacia abajo), ¿es un tirón? */
export function decidirInicio(dx: number, dy: number, enLoAlto: boolean): Inicio {
  const r = reconocer(dx, dy);
  if (r === "esperando") return "esperando";
  if (r === "horizontal" || dy <= 0 || !enLoAlto) return "soltar";
  return "tirar";
}

/**
 * Antes de decidir, ¿hay que impedir que el navegador empiece lo suyo? Sí si
 * el gesto PUEDE acabar siendo nuestro (arriba del todo y yendo hacia abajo):
 * si se dejara pasar ese primer movimiento, iOS empezaría su rebote y Chrome
 * su propio «tirar para recargar».
 */
export function retenerMientrasEspera(dx: number, dy: number, enLoAlto: boolean): boolean {
  return enLoAlto && dy > 0 && dy >= Math.abs(dx);
}

/** Lo que baja el indicador con el dedo `dy` px hacia abajo. */
export function tirado(dy: number, tope = TOPE): number {
  if (dy <= 0) return 0;
  return (tope * dy) / (dy + tope);
}

/** De 0 a 1: cuánto le falta para el umbral (el giro de la flecha). */
export function progresoDe(bajado: number, umbral = UMBRAL): number {
  return Math.min(1, Math.max(0, bajado / umbral));
}

/** Al soltar: ¿recarga? */
export function debeRecargar(bajado: number, umbral = UMBRAL): boolean {
  return bajado >= umbral;
}
