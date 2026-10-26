import { distanciaHaversineM, type Punto } from "@/lib/geo";

import type { Exigencia } from "../exigencia";

/**
 * Tramos de una ZONA ya calculada, juzgados contra lo que pide la sesión.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * Por qué calculado aparte y no en vivo
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Coser los tramos exige traerse la red viaria entera de Overpass, y eso no
 * aguanta una petición web. Medido el 2026-08-14 contra tres servidores con la
 * consulta de 3 km sobre Madrid: `overpass-api.de` devolvió 504 dos veces,
 * `kumi.systems` 504 en 67 y 80 s, y `private.coffee` respondió con 10,4 MB en
 * 35 s… y a la siguiente, 504. Y adelgazar la consulta no salva nada, porque
 * **el tiempo lo pone la carga del servidor, no el tamaño**.
 *
 * Así que cada zona se calcula UNA vez, en segundo plano (`calcular-zona.ts`),
 * y se guarda en `tramos_zonas`; aquí solo se juzga lo guardado, que es puro y
 * cuesta microsegundos. Hasta el 26-oct-2026 solo existía Madrid centro, en un
 * JSON del repo; ahora cualquier zona de España se calcula la primera vez que
 * alguien la pide (`zonas-queries.ts`).
 */

/** Lo que se guarda de cada tramo en `tramos_zonas.tramos`. */
export type TramoGuardado = {
  id: string;
  nombre: string | null;
  largoM: number;
  /** Desnivel positivo acumulado por km. Es lo que distingue llano de tobogán. */
  desnivelPorKm: number;
  pendienteMediaPct: number;
  sinuosidad: number;
  superficie: string | null;
  /** Trazado en [lat, lon], adelgazado para que la fila no engorde. */
  coords: Array<[number, number]>;
};

/** Un tramo tal como lo ve la pantalla: con su distancia al atleta y su veredicto. */
export type TramoEncontrado = {
  id: string;
  nombre: string | null;
  largoM: number;
  /** En línea recta desde el atleta hasta la punta más cercana. */
  distanciaM: number;
  desnivelPorKm: number;
  pendienteMediaPct: number;
  sinuosidad: number;
  superficie: string | null;
  coords: Punto[];
  sirve: boolean;
  motivo: string | null;
};

/**
 * Desnivel acumulado que separa «llano» de «tobogán», en metros por kilómetro.
 * Por debajo de 15 el terreno no manda sobre el ritmo.
 */
const LLANO_MAX_M_KM = 15;

function evaluar(tramo: TramoGuardado, exigencia: Exigencia): { sirve: boolean; motivo: string | null } {
  if (tramo.largoM < exigencia.largoM) {
    return { sirve: false, motivo: `Se queda corto: faltan ${exigencia.largoM - tramo.largoM} m` };
  }

  // Llano se juzga por desnivel ACUMULADO, no por la pendiente entre las
  // puntas: 19 de los 94 tramos largos de Madrid pasaban ese filtro siendo
  // sube-y-baja con los extremos a la misma cota.
  if (exigencia.pendiente.min < 0) {
    return tramo.desnivelPorKm <= LLANO_MAX_M_KM
      ? { sirve: true, motivo: null }
      : { sirve: false, motivo: `Sube y baja: ${tramo.desnivelPorKm} m por km` };
  }

  // La pendiente neta lleva el signo del sentido en que se guardó el tramo, y
  // una cuesta se sube desde la punta de abajo: cuenta su valor absoluto.
  const media = Math.abs(tramo.pendienteMediaPct);
  if (media < exigencia.pendiente.min) return { sirve: false, motivo: `Sube solo al ${media}%` };
  if (media > exigencia.pendiente.max) return { sirve: false, motivo: `Demasiado dura: ${media}%` };
  return { sirve: true, motivo: null };
}

/** Cuántos se enseñan. Más de una docena no se recorre en un móvil. */
const TOPE = 12;

/** Los que sirven primero y, dentro, el más cercano. */
export function tramosParaLaSesion(
  guardados: readonly TramoGuardado[],
  atleta: Punto,
  exigencia: Exigencia,
): TramoEncontrado[] {
  return guardados
    .map((t): TramoEncontrado => {
      const coords = t.coords.map(([lat, lon]) => ({ lat, lon }));
      return {
        id: t.id,
        nombre: t.nombre,
        largoM: t.largoM,
        distanciaM: Math.round(
          Math.min(
            distanciaHaversineM(atleta, coords[0]),
            distanciaHaversineM(atleta, coords[coords.length - 1]),
          ),
        ),
        desnivelPorKm: t.desnivelPorKm,
        pendienteMediaPct: t.pendienteMediaPct,
        sinuosidad: t.sinuosidad,
        superficie: t.superficie,
        coords,
        ...evaluar(t, exigencia),
      };
    })
    .sort((a, b) => Number(b.sirve) - Number(a.sirve) || a.distanciaM - b.distanciaM)
    .slice(0, TOPE);
}
