// ESPEJO de entrenos-online/lib/actividades/mmp.ts — adaptado: STANDARD_WINDOWS_S arranca en 1 s (2c5ed8d) para que la curva del atleta empiece donde la de Strava; allí arranca en 5 s. Un arreglo aquí debe llevarse allí (y al revés).
/**
 * Mean Maximal Power (MMP) curve helper — Phase C2.
 *
 * Función pura. No depende de Supabase. Recibe streams ya resampleados a
 * buckets fijos (1s, ver `lib/actividades/detail.ts`) y calcula la mejor potencia
 * media sostenida para 22 ventanas en escala logarítmica (1s–1h).
 *
 * Algoritmo: rolling sum O(n) por actividad, tracking del mejor avg + activity
 * donde se logró. `degraded=true` si `window_s < bucket_s` (precisión limitada).
 */

import { porSegundo } from "./serie";

export interface MmpStreamInput {
  /** Id canónico de la actividad (lib/actividades: el de intervals.icu o el de TrainingPeaks). */
  activity_id: string;
  start_date_local: string;
  /** Tamaño de bucket en segundos (5 con el shape actual). */
  bucket_s: number;
  /** Serie de potencia ya resampleada (W medios por bucket). */
  watts: number[];
  /**
   * El segundo de cada muestra (`StreamsCompactos.sampled_at_s`). Con él, la
   * serie se pasa a un valor por cubo de verdad antes de medir (`porSegundo`):
   * con la «grabación inteligente» cada muestra dura 3-7 s, no un cubo.
   */
  sampled_at_s?: number[];
}

export interface MmpPoint {
  duration_s: number;
  max_watts: number;
  achieved_in_activity_id: string | null;
  achieved_at: string | null;
  /** True si la ventana es menor que un bucket — precisión aproximada. */
  degraded: boolean;
}

export const STANDARD_WINDOWS_S = [
  1, 2, 3, 5, 10, 15, 20, 30, 45,
  60, 90, 120, 180, 240,
  300, 480, 600, 900,
  1200, 1800, 2700, 3600,
];

/**
 * Por cada `window`, busca la mejor media móvil de `windowBuckets` consecutivos
 * en cualquiera de los streams. Devuelve un `MmpPoint` por ventana (o 0W si
 * no hay datos).
 *
 * Si todos los streams son más cortos que la ventana, el punto se devuelve
 * con `max_watts=0` y `achieved_in_activity_id=null` — ignóralo en el render
 * (queda como gap natural en el SVG).
 */
export function computeMmp(
  streams: MmpStreamInput[],
  windows: number[] = STANDARD_WINDOWS_S,
): MmpPoint[] {
  const points: MmpPoint[] = [];
  const series = streams.map((s) => ({
    ...s,
    watts: Array.isArray(s.watts) ? porSegundo(s.watts, s.sampled_at_s, s.bucket_s) : s.watts,
  }));

  for (const windowS of windows) {
    let bestAvg = -Infinity;
    let bestActivity: string | null = null;
    let bestAt: string | null = null;
    let degraded = false;

    for (const s of series) {
      if (!Array.isArray(s.watts) || s.watts.length === 0) continue;
      if (!Number.isFinite(s.bucket_s) || s.bucket_s <= 0) continue;

      // windowBuckets en términos enteros del bucket actual.
      const windowBuckets = Math.max(1, Math.round(windowS / s.bucket_s));

      // Si pedimos menos resolución que el bucket → marcamos degraded
      if (windowS < s.bucket_s) degraded = true;

      // Si el stream es más corto que la ventana, no podemos calcularla aquí.
      if (s.watts.length < windowBuckets) continue;

      // Rolling sum O(n). Tratamos NaN como 0 — los buckets vacíos vienen NaN
      // del resampler (ver detail.ts).
      let sum = 0;
      for (let i = 0; i < windowBuckets; i++) {
        const v = s.watts[i];
        sum += Number.isFinite(v) ? v : 0;
      }
      const firstAvg = sum / windowBuckets;
      if (firstAvg > bestAvg) {
        bestAvg = firstAvg;
        bestActivity = s.activity_id;
        bestAt = s.start_date_local;
      }

      for (let i = windowBuckets; i < s.watts.length; i++) {
        const add = s.watts[i];
        const rem = s.watts[i - windowBuckets];
        sum += (Number.isFinite(add) ? add : 0) - (Number.isFinite(rem) ? rem : 0);
        const avg = sum / windowBuckets;
        if (avg > bestAvg) {
          bestAvg = avg;
          bestActivity = s.activity_id;
          bestAt = s.start_date_local;
        }
      }
    }

    points.push({
      duration_s: windowS,
      max_watts: bestAvg === -Infinity ? 0 : Math.round(bestAvg),
      achieved_in_activity_id: bestActivity,
      achieved_at: bestAt,
      degraded,
    });
  }

  return points;
}
