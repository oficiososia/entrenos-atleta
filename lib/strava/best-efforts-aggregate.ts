// ESPEJO de entrenos-online/lib/strava/best-efforts-aggregate.ts — idéntico. Un arreglo aquí debe llevarse allí (y al revés).
/**
 * Aggregated Best Efforts (running) helper — Phase C2.
 *
 * Strava devuelve `best_efforts: [{ name, distance, moving_time }]` por
 * actividad de running (lo persistimos como JSONB en `strava_activity_details`).
 * Este helper junta best efforts de muchas actividades y por cada distancia
 * única devuelve el mejor `moving_time` y la actividad/fecha donde se logró.
 *
 * Función pura. No depende de Supabase.
 */

export interface BestEffortRow {
  activity_id: number;
  start_date_local: string;
  best_efforts: { name: string; distance: number; moving_time: number }[] | null;
}

export interface AggregatedBestEffort {
  name: string;
  distance_m: number;
  best_seconds: number;
  activity_id: number;
  achieved_at: string;
}

/**
 * Recorre todas las filas, agrupa best_efforts por `distance` (m) y se queda
 * con el `moving_time` mínimo. Devuelve los efforts ordenados por distancia
 * ascendente. Si el array está vacío o sin best_efforts útiles, devuelve [].
 */
export function computeBestEffortsAggregated(
  rows: BestEffortRow[],
): AggregatedBestEffort[] {
  type Acc = AggregatedBestEffort;
  const byDistance = new Map<number, Acc>();

  for (const row of rows) {
    if (!Array.isArray(row.best_efforts)) continue;
    for (const e of row.best_efforts) {
      if (
        !e ||
        typeof e.distance !== "number" ||
        typeof e.moving_time !== "number" ||
        e.distance <= 0 ||
        e.moving_time <= 0
      ) {
        continue;
      }
      const prev = byDistance.get(e.distance);
      if (!prev || e.moving_time < prev.best_seconds) {
        byDistance.set(e.distance, {
          name: e.name,
          distance_m: e.distance,
          best_seconds: e.moving_time,
          activity_id: row.activity_id,
          achieved_at: row.start_date_local,
        });
      }
    }
  }

  return Array.from(byDistance.values()).sort(
    (a, b) => a.distance_m - b.distance_m,
  );
}
