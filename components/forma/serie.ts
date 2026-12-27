/**
 * LA SERIE DE «TU FORMA», UNA SOLA PARA TODAS LAS PANTALLAS (23-dic-2026).
 *
 * Hoy, el Calendario y Analítica pintan la forma del MISMO PMC
 * (`getPmcForecastForAthlete`, que calcula la serie entera desde el arranque y
 * luego la recorta): un día dado tiene un CTL, un ATL y un TSB, y las tres
 * pantallas lo dicen igual. Este módulo es el paso de ese PMC a lo que recibe
 * `<TarjetaDeForma>`, para que ninguna pantalla lo rehaga a su manera.
 * Analítica pide un año de historia sin previsión y lo pasa por aquí igual
 * (`components/analitica/lecturas.ts`); su rango solo decide cuánto se ve.
 *
 *   · `serieDelPmc`: lo medido y lo previsto, en orden, sin la carga (`tss`)
 *     que la tarjeta no usa (menos datos al cliente).
 *   · `hastaElDia`: lo que se pinta para un día: la serie que acaba en ese
 *     día; si el día es futuro, acaba hoy (se pinta lo medido, no la
 *     previsión). Si la forma acaba antes porque puede faltar algo
 *     (`lib/athlete/datos-de-la-forma.ts`), se pasa ese día y acaba ahí.
 *
 * PURO, con su test al lado (`serie.test.ts`).
 */
import type { PuntoDeLaPmc } from "./forma";

interface PmcDeLaTarjeta {
  historical: readonly PuntoDeLaPmc[];
  forecast?: readonly PuntoDeLaPmc[];
}

export function serieDelPmc(pmc: PmcDeLaTarjeta): PuntoDeLaPmc[] {
  return [...pmc.historical, ...(pmc.forecast ?? [])].map(({ date, ctl, atl, tsb }) => ({ date, ctl, atl, tsb }));
}

/** El último día que se pinta para `dia`: él mismo o, si es futuro, hoy. */
export function finDeLaSerie(dia: string, hoy: string): string {
  return dia <= hoy ? dia : hoy;
}

export function hastaElDia(serie: readonly PuntoDeLaPmc[], dia: string, hoy: string): PuntoDeLaPmc[] {
  const fin = finDeLaSerie(dia, hoy);
  return serie.filter((p) => p.date <= fin);
}
