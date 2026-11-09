/**
 * REFRESCAR AL VOLVER a la app (QA 9-nov, MAS-08: tras horas en segundo plano
 * los datos seguían viejos hasta navegar). Lo puro: cuándo toca. Lo usa
 * `components/layout/refrescar-al-volver.tsx`, montado en el shell de `(app)`,
 * al volver la pestaña a primer plano (`visibilitychange`) o la ventana al foco.
 *
 * El proyecto de la base es pequeño (plan gratuito, con aviso de disco): como
 * mucho UNA lectura por pantalla cada `INTERVALO_REFRESCO_MS`. Cada pantalla
 * cuenta desde que se cargó (navegar a ella ya trae datos frescos) o desde su
 * último refresco; y no se refresca con un campo de texto a medio escribir.
 */

/** Cinco minutos: lo mínimo entre dos refrescos de la MISMA pantalla. */
export const INTERVALO_REFRESCO_MS = 5 * 60 * 1000;

export function tocaRefrescar(s: {
  /** Cuándo se cargó o refrescó por última vez esta pantalla (ms), o `undefined` si nunca. */
  ultimo: number | undefined;
  ahora: number;
  /** ¿Está la pestaña a la vista? */
  visible: boolean;
  /** ¿Hay red? (`navigator.onLine`) */
  enLinea: boolean;
  /** ¿Está el foco en un campo de texto? (no se pisa lo que escribe) */
  escribiendo: boolean;
}): boolean {
  if (!s.visible || !s.enLinea || s.escribiendo) return false;
  if (s.ultimo === undefined) return false;
  return s.ahora - s.ultimo >= INTERVALO_REFRESCO_MS;
}
