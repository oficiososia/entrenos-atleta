/**
 * LA LUZ DEL DÍA — amanecer y atardecer, y qué franjas caen con luz. Lo usan
 * la tira por horas (`tiempo-de-la-sesion.ts`, sus marcas de amanecer y
 * atardecer), la gráfica de la vista completa (`/tiempo/[fecha]`, la noche
 * sombreada) y la mejor hora por sesión (`mejor-hora.ts`, que solo propone
 * horas con luz).
 *
 * El dato sale de la MISMA petición de 7 días (`prevision-del-dia.ts`, que lo
 * lee del proveedor y lo deja en `LuzDelDia`): aquí no se sabe de Open-Meteo.
 *
 * Una franja «de h a h+1» es DE LUZ si su punto medio cae entre el amanecer y
 * el atardecer: con el sol a las 7:58, la de 7 a 8 es de noche y la de 8 a 9
 * de día. Regla nuestra, no de literatura.
 *
 * PURO, con su test al lado.
 */

export interface LuzDelDia {
  /** Instante UTC ISO del amanecer. */
  amanecerUtc: string;
  /** Instante UTC ISO del atardecer. */
  atardecerUtc: string;
}

const HORA_MS = 3_600_000;

/** ¿La franja que empieza en `inicioUtc` es de luz? Sin dato de luz, `null`. */
export function esFranjaDeLuz(inicioUtc: string, luz: LuzDelDia | null): boolean | null {
  if (!luz) return null;
  const medio = Date.parse(inicioUtc) + HORA_MS / 2;
  return medio >= Date.parse(luz.amanecerUtc) && medio <= Date.parse(luz.atardecerUtc);
}

/**
 * Dónde cae un instante sobre una serie de franjas seguidas, en «franjas»
 * desde el inicio de la primera (3,5 = a mitad de la cuarta). `null` si cae
 * fuera. Para colocar el amanecer y el atardecer en una tira o una gráfica.
 */
export function posicionEnLasFranjas(
  instanteUtc: string,
  franjas: ReadonlyArray<{ inicioUtc: string }>,
): number | null {
  if (franjas.length === 0) return null;
  const t = Date.parse(instanteUtc);
  const t0 = Date.parse(franjas[0].inicioUtc);
  const fin = Date.parse(franjas[franjas.length - 1].inicioUtc) + HORA_MS;
  if (Number.isNaN(t) || t < t0 || t > fin) return null;
  // Por índice y no por (t - t0) / 1 h: una serie con un hueco no descoloca la marca.
  for (let i = 0; i < franjas.length; i++) {
    const ini = Date.parse(franjas[i].inicioUtc);
    if (t >= ini && t <= ini + HORA_MS) return i + (t - ini) / HORA_MS;
  }
  return null;
}

/** «7:58»: la hora de Madrid de un instante, para las marcas y los nombres accesibles. */
export function horaEnMadrid(instanteUtc: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(instanteUtc));
}
