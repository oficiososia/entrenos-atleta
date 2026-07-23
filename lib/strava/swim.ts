/**
 * Helpers de natación: largos totales y cálculo de SWOLF cuando hay laps con
 * `total_strokes`. SWOLF = (segundos por largo) + (brazadas por largo).
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";

/**
 * ¿Es un nado en AGUAS ABIERTAS? Strava no marca un flag explícito, así que lo
 * inferimos: es natación, trae trazado GPS (`map_polyline`) y NO tiene longitud
 * de piscina (`pool_length`) — las sesiones de piscina siempre traen
 * `pool_length` y nunca un polyline real. En aguas abiertas no hay "largos" ni
 * SWOLF; el valor está en el mapa y las métricas GPS (distancia, ritmo, tiempo).
 */
export function isOpenWaterSwim(params: {
  discipline: DisciplineCode | null;
  poolLength: number | null | undefined;
  mapPolyline: string | null | undefined;
}): boolean {
  const { discipline, poolLength, mapPolyline } = params;
  if (discipline !== "natacion") return false;
  const hasGps = typeof mapPolyline === "string" && mapPolyline.trim().length > 0;
  const hasPool = poolLength != null && poolLength > 0;
  return hasGps && !hasPool;
}

export interface SwimLap {
  lap_index: number;
  distance: number; // m
  moving_time: number; // s
  average_speed?: number | null; // m/s
  average_heartrate?: number | null;
  average_cadence?: number | null;
  total_strokes?: number | null;
  split?: number | null;
  start_index?: number | null;
  end_index?: number | null;
  name?: string | null;
}

export interface SwimLengthRow {
  index: number; // 1-based length number
  distance: number; // m por largo
  moving_time: number; // s
  pace_per_100m: number | null; // s
  strokes: number | null;
  swolf: number | null;
}

/** Largos totales de la sesión a partir de distance y pool_length. */
export function totalLengths(
  distance: number | null | undefined,
  pool_length: number | null | undefined,
): number | null {
  if (!distance || !pool_length || pool_length <= 0) return null;
  return Math.round(distance / pool_length);
}

/**
 * Construye filas length-a-length desde laps. En piscina Strava entrega
 * "laps" que pueden ser sets de varios largos (no siempre 1 lap = 1 length).
 * Si `total_strokes` y `distance` son del lap completo y el pool_length es
 * fijo, repartimos pasos uniformemente entre los largos del lap.
 */
export function lapsToLengths(
  laps: SwimLap[] | null | undefined,
  pool_length: number | null | undefined,
): SwimLengthRow[] {
  if (!laps || laps.length === 0 || !pool_length || pool_length <= 0) return [];

  const out: SwimLengthRow[] = [];
  let idx = 1;

  for (const lap of laps) {
    const lengthsInLap = Math.max(1, Math.round(lap.distance / pool_length));
    const lapStrokes = lap.total_strokes ?? null;
    const strokesPerLength =
      lapStrokes != null ? Math.round(lapStrokes / lengthsInLap) : null;
    const timePerLength = lap.moving_time / lengthsInLap;
    const pacePer100 = pool_length > 0 ? (timePerLength * 100) / pool_length : null;
    const swolf =
      strokesPerLength != null
        ? Math.round(timePerLength + strokesPerLength)
        : null;

    for (let i = 0; i < lengthsInLap; i++) {
      out.push({
        index: idx++,
        distance: pool_length,
        moving_time: timePerLength,
        pace_per_100m: pacePer100,
        strokes: strokesPerLength,
        swolf,
      });
    }
  }

  return out;
}

/** Promedio simple de SWOLF de las filas con valor. */
export function averageSwolf(rows: SwimLengthRow[]): number | null {
  const valid = rows
    .map((r) => r.swolf)
    .filter((v): v is number => v != null);
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((s, x) => s + x, 0) / valid.length);
}
