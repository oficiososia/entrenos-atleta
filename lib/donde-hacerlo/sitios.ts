/**
 * DÓNDE: el sitio que encaja con la serie, de dos fuentes:
 *  · los SEGMENTOS de «Mis rutas» (los suyos y los de su entrenador por los
 *    que ha pasado): terreno que el atleta ya conoce, y por eso van primero a
 *    igualdad;
 *  · los TRAMOS de «Dónde entrenar» (OpenStreetMap y el MDT del IGN, de la
 *    zona de la salida, ya juzgados con la misma exigencia).
 *
 * Sirve si mide lo que la serie (o es un circuito) y tiene el terreno que pide:
 * llano de verdad (≤ 15 m de desnivel por km, la misma regla que los tramos) o
 * la pendiente de la ventana de la cuesta. Entre los que sirven, el mejor es el
 * que queda a la distancia del CALENTAMIENTO: el calentamiento es el camino.
 *
 * Cada sitio sale ORIENTADO: en una cuesta, de abajo arriba; en llano, desde la
 * punta más cercana a la salida.
 *
 * PURO, con su test al lado.
 */
import type { Punto } from "@/lib/geo";

import { metrosEntre } from "./linea";
import { CIRCUITO_M } from "./serie";
import type { DeporteDondeHacerlo, SerieDeLaSesion } from "./sesion";

export interface SitioPosible {
  id: string;
  fuente: "segmento" | "tramo";
  nombre: string | null;
  /** En el orden en que se guardó. */
  linea: Punto[];
  largoM: number;
  /** Pendiente neta (%), con el signo del orden guardado. */
  pendientePct: number;
  /** Desnivel positivo acumulado por km; `null` si no se sabe. */
  desnivelPorKm: number | null;
}

export interface SitioPropuesto extends SitioPosible {
  /** La línea en el sentido en que se hace la serie. */
  orientada: Punto[];
  inicio: Punto;
  cerrado: boolean;
  /** Camino estimado desde la salida hasta el inicio (recta × rodeo). */
  caminoEstimadoM: number;
}

/** Lo que alarga el camino de verdad sobre la línea recta. Valor nuestro (como `FACTOR_RODEO` de los bucles). */
export const RODEO = 1.3;
/** Desnivel por km por debajo del cual el terreno es llano (la regla de los tramos, `osm/zonas.ts`). */
export const LLANO_MAX_M_KM = 15;
/** Lo más lejos que se propone ir a hacer la serie (camino estimado). */
export const CAMINO_MAX_M: Record<DeporteDondeHacerlo, number> = { carrera: 10_000, bici: 40_000 };
/** Sin calentamiento en la sesión, a esto se busca el sitio. */
export const CAMINO_POR_DEFECTO_M: Record<DeporteDondeHacerlo, number> = { carrera: 2_000, bici: 8_000 };
/** Cuántos se proponen. */
export const SITIOS_MAX = 3;

export function sirveParaLaSerie(s: SitioPosible, serie: Pick<SerieDeLaSesion, "largoM" | "pendiente">): boolean {
  const cerrado = s.linea.length > 2 && metrosEntre(s.linea[0], s.linea[s.linea.length - 1]) < CIRCUITO_M;
  if (serie.pendiente.min > 0) {
    if (cerrado) return false;
    const media = Math.abs(s.pendientePct);
    // En cuesta vale uno más corto que la serie si no le falta más de un cuarto: se sube lo que hay.
    return media >= serie.pendiente.min && media <= serie.pendiente.max && s.largoM >= serie.largoM * 0.75;
  }
  const llano = s.desnivelPorKm == null ? Math.abs(s.pendientePct) <= 2 : s.desnivelPorKm <= LLANO_MAX_M_KM;
  if (!llano) return false;
  // Un circuito sirve si no es diminuto; una recta, si cabe la serie en ida o en ida y vuelta (hasta 2 pasadas).
  return cerrado ? s.largoM >= 300 : s.largoM * 2 >= serie.largoM;
}

export function orientar(s: SitioPosible, salida: Punto, enSubida: boolean): SitioPropuesto {
  const cerrado = s.linea.length > 2 && metrosEntre(s.linea[0], s.linea[s.linea.length - 1]) < CIRCUITO_M;
  let orientada = s.linea;
  if (enSubida) {
    if (s.pendientePct < 0) orientada = [...s.linea].reverse();
  } else if (!cerrado && metrosEntre(salida, s.linea[s.linea.length - 1]) < metrosEntre(salida, s.linea[0])) {
    orientada = [...s.linea].reverse();
  }
  const inicio = orientada[0];
  return { ...s, orientada, inicio, cerrado, caminoEstimadoM: Math.round(metrosEntre(salida, inicio) * RODEO) };
}

/**
 * Los sitios que se proponen, el mejor primero: los que sirven, a no más de
 * `CAMINO_MAX_M`, por cercanía del camino al calentamiento; a igualdad (±10 %),
 * los segmentos del atleta antes que los tramos del mapa.
 */
export function proponerSitios(
  posibles: readonly SitioPosible[],
  salida: Punto,
  serie: Pick<SerieDeLaSesion, "largoM" | "pendiente">,
  deporte: DeporteDondeHacerlo,
  calentamientoM: number | null,
): SitioPropuesto[] {
  const objetivo = calentamientoM && calentamientoM > 0 ? calentamientoM : CAMINO_POR_DEFECTO_M[deporte];
  const enSubida = serie.pendiente.min > 0;
  const vistos = new Set<string>();
  return posibles
    .filter((s) => s.linea.length >= 2 && sirveParaLaSerie(s, serie))
    .map((s) => orientar(s, salida, enSubida))
    .filter((s) => s.caminoEstimadoM <= CAMINO_MAX_M[deporte])
    .map((s) => ({ s, nota: Math.abs(s.caminoEstimadoM - objetivo) / objetivo - (s.fuente === "segmento" ? 0.1 : 0) }))
    .sort((a, b) => a.nota - b.nota || a.s.caminoEstimadoM - b.s.caminoEstimadoM)
    .map(({ s }) => s)
    .filter((s) => {
      // Dos sitios que empiezan en el mismo sitio (un segmento y el tramo de su calle) son uno.
      const clave = `${s.inicio.lat.toFixed(3)},${s.inicio.lon.toFixed(3)}`;
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    })
    .slice(0, SITIOS_MAX);
}
