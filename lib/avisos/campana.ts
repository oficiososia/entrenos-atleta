/**
 * campana.ts — LO QUE LA CAMPANA DE «HOY» TIENE QUE MIRAR, y nada más. PURO.
 *
 * El punto de la campana dice «hay algo sin leer». Lo anterior al último
 * «todo leído» de este dispositivo (`leidos.hasta`) está leído por definición,
 * así que la campana no recompone la pantalla: sus lecturas empiezan en
 * `sueloDeLaCampana` y con lo que traigan se componen los mismos avisos (mismo
 * id, misma hora) que pinta «Avisos». Por eso el punto y la lista no pueden
 * decir cosas distintas.
 *
 * El suelo es `hasta` MENOS UN DÍA: las sesiones nuevas se agrupan por el día
 * (de Madrid) en que se pusieron y el id del aviso lleva cuántas son. Una
 * tanda con alguna sesión posterior a `hasta` tiene que llegar entera para
 * que su id sea el de la lista, y todas sus sesiones son de ese mismo día.
 */

import { componerAvisos, type Fuentes } from "./componer";
import type { Leidos } from "./leidos";
import { aNovedad, VENTANA_DIAS, type Novedad } from "./modelo";

const UN_DIA_MS = 86_400_000;

/** Desde qué instante (ms) leen las fuentes de la campana: nunca antes de la ventana. */
export function sueloDeLaCampana(l: Leidos, ahora: Date): number {
  return Math.max(ahora.getTime() - VENTANA_DIAS * UN_DIA_MS, l.hasta - UN_DIA_MS);
}

/** De lo leído con ese suelo, los avisos que este dispositivo aún puede tener sin leer. */
export function novedadesDeLaCampana(fuentes: Fuentes, ahora: Date, l: Leidos): Novedad[] {
  return componerAvisos(fuentes, ahora)
    .map(aNovedad)
    .filter((n) => n.cuandoMs > l.hasta);
}
