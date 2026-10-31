/**
 * Respuesta háptica corta (vibración) para confirmar un gesto en el móvil.
 *
 * Lo llaman «Marcar hecho» / «Deshacer», «Saltar» y «Reabrir»
 * (`components/agenda/estado-de-la-sesion.tsx`) y el envío al reloj
 * (`useMandarAMiReloj`, `components/intervals-icu/boton-mandar-a-mi-reloj.tsx`).
 * Y el cambio de día o de periodo deslizando el dedo
 * (`useDeslizarParaCambiar`, `components/ui/use-deslizar-para-cambiar.ts`).
 *
 * Limitación: se apoya en `navigator.vibrate`, que Safari en iOS NO implementa
 * (ni en la PWA instalada). Allí no hace nada y no hay alternativa web; el
 * pulsado visual (`.pulsable`) tiene que bastar por sí solo. Tampoco vibra con
 * el aviso del sistema silenciado en algunos Android. Por eso es un REFUERZO y
 * nunca la única señal de que algo ha pasado.
 *
 * Nunca lanza: `vibrate` puede lanzar o devolver `false` (pestaña en segundo
 * plano, permisos), y en servidor ni existe `navigator`.
 */

export type TipoHaptic = "light" | "success" | "warning";

/** Patrones en ms (vibra, pausa, vibra…). Cortos: son confirmación, no alarma. */
const PATRONES: Record<TipoHaptic, number | number[]> = {
  light: 10,
  success: [12, 40, 18],
  warning: [30, 50, 30],
};

export function haptic(tipo: TipoHaptic): void {
  try {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    navigator.vibrate(PATRONES[tipo]);
  } catch {
    // Sin háptica no se pierde nada: es un refuerzo, no una señal.
  }
}
