/**
 * Cuándo recargar la app al llegar una versión nueva. Lógica PURA, la usa
 * `components/pwa/actualizador.tsx` al saltar `controllerchange` (el service
 * worker nuevo ha tomado el control) y en cada cambio de ruta.
 *
 * - Si la página no tenía service worker antes, el `controllerchange` es el
 *   de la PRIMERA instalación (clients.claim), no una versión nueva: nada.
 * - Si hay un formulario a medias, no se recarga encima: se espera a la
 *   siguiente navegación.
 */

export type Decision = "recargar" | "esperar" | "nada";

export function decidirRecarga(s: { habiaControlador: boolean; formularioAMedias: boolean }): Decision {
  if (!s.habiaControlador) return "nada";
  return s.formularioAMedias ? "esperar" : "recargar";
}

/** Cada cuánto se pregunta, con la app delante, si hay versión nueva. */
export const INTERVALO_COMPROBACION_MS = 30 * 60 * 1000;
