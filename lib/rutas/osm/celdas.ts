import type { Punto } from "@/lib/geo";

/**
 * La rejilla de ZONAS de tramos: qué celda cubre a un atleta.
 *
 * Los tramos se calculan por zona y se guardan en `tramos_zonas` (ver
 * `zonas-queries.ts`); la zona es una celda de esta rejilla, y su clave es lo
 * único que se guarda — nunca la posición del atleta.
 *
 * Filas de 0,035° de latitud (~3,9 km) y, en cada fila, columnas del mismo
 * ancho en metros (0,035° / cos(lat)). Con celdas de ~3,9 km el punto más
 * alejado del centro queda a ~2,75 km, dentro del radio de 3 km con el que se
 * cose la red: el atleta siempre está dentro de la zona que le toca.
 *
 * Lo usan `zonas-queries.ts` (app) y `scripts/precalcular-tramos.ts`.
 */

const PASO_GRADOS = 0.035;

/** El radio con el que se cose cada zona: lo que cabe en Overpass (ver `consulta.ts`). */
export const RADIO_ZONA_M = 3_000;

export type Celda = { clave: string; centro: Punto };

function pasoLon(fila: number): number {
  const lat = fila * PASO_GRADOS;
  return PASO_GRADOS / Math.max(Math.cos((lat * Math.PI) / 180), 0.05);
}

export function celdaDe(p: Punto): Celda {
  const fila = Math.round(p.lat / PASO_GRADOS);
  const paso = pasoLon(fila);
  const columna = Math.round(p.lon / paso);
  return {
    clave: `z${fila}_${columna}`,
    centro: {
      lat: Number((fila * PASO_GRADOS).toFixed(6)),
      lon: Number((columna * paso).toFixed(6)),
    },
  };
}

/**
 * ¿Puede haber altura del MDT05 aquí? Es del IGN y solo cubre España
 * (decisión del dueño, 26-oct-2026: solo España). Cajas de la península con
 * Baleares, Canarias, y Ceuta y Melilla. La de la península se come Portugal,
 * Andorra y un filo de Francia: ahí el IGN no devuelve altura y la zona queda
 * `fallida`, no inventada (ver `calcular-zona.ts`).
 */
const CAJAS: ReadonlyArray<{ lat: [number, number]; lon: [number, number] }> = [
  { lat: [35.9, 43.95], lon: [-9.6, 4.6] },
  { lat: [27.5, 29.5], lon: [-18.3, -13.3] },
  { lat: [35.2, 35.95], lon: [-5.45, -2.85] },
];

export function hayAlturaEn(p: Punto): boolean {
  return CAJAS.some(
    (c) => p.lat >= c.lat[0] && p.lat <= c.lat[1] && p.lon >= c.lon[0] && p.lon <= c.lon[1],
  );
}
