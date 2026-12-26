/**
 * Qué se le ofrece al atleta con el pulso máximo VISTO en sus entrenos.
 *
 * Un máximo visto es un SUELO, no una medida: quien no ha ido a tope este año
 * da una lectura baja. Por eso, con un máximo ya guardado, solo se propone
 * cambiarlo si lo visto lo SUPERA (por `DIFERENCIA_MINIMA_LPM`, para no dar la
 * lata por un par de latidos). Nunca se propone bajarlo: aceptar esa rebaja
 * movería todas las zonas y recalcularía la carga entera con un dato peor.
 * Sin máximo guardado, lo visto es lo mejor que hay y se propone tal cual.
 *
 * El umbral solo se propone si no hay uno guardado (puede haberlo puesto el
 * entrenador), y se estima desde el máximo que va a quedar: el visto si se
 * propone, el guardado si no.
 */

/** Lo que tiene que superar lo visto a lo guardado para proponer el cambio. */
export const DIFERENCIA_MINIMA_LPM = 5;

export type SugerenciaDePulso =
  /** Nada que ofrecer. */
  | { que: "nada" }
  /** Proponer el máximo visto (y, si `conUmbral`, el umbral que sale de él). */
  | { que: "maximo"; maximo: number; conUmbral: boolean }
  /** El máximo guardado se queda; solo falta el umbral, que sale del guardado. */
  | { que: "solo-umbral"; maximoGuardado: number };

const hay = (lpm: number | null | undefined): lpm is number =>
  typeof lpm === "number" && Number.isFinite(lpm) && lpm > 0;

export function queSugerir(
  vistoLpm: number,
  maximoGuardado: number | null | undefined,
  umbralGuardado: number | null | undefined,
): SugerenciaDePulso {
  const faltaElUmbral = !hay(umbralGuardado);

  if (!hay(maximoGuardado) || vistoLpm - maximoGuardado >= DIFERENCIA_MINIMA_LPM) {
    return { que: "maximo", maximo: vistoLpm, conUmbral: faltaElUmbral };
  }
  return faltaElUmbral ? { que: "solo-umbral", maximoGuardado } : { que: "nada" };
}
