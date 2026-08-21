import "server-only";

/**
 * Guardar en `intervals_activities` y leer lo justo de `strava_activities`
 * para deduplicar.
 *
 * Casts por la misma razón que en `lib/intervals-icu/rpc.ts`: la tabla se creó
 * desde el repo del entrenador (migración `20260821160000_intervals_activities.sql`)
 * y los tipos generados de esta app no se han regenerado.
 *
 * TODO(intervals-icu): al regenerar `lib/database.types.ts`, borrar los casts.
 */

import { createClient } from "@/lib/supabase/server";
import type { IcuActivityRow } from "@/lib/intervals-icu/activities";
import type { StravaCandidata } from "@/lib/intervals-icu/dedupe";

type QueryError = { message: string } | null;

type StoreClient = {
  from: (table: "intervals_activities") => {
    upsert: (
      rows: unknown[],
      options: { onConflict: string },
    ) => PromiseLike<{ error: QueryError }>;
  };
};

/**
 * Actividades de Strava del atleta en una ventana, con lo mínimo para
 * emparejar. Se leen por el cliente TIPADO (esa tabla sí está en los tipos) y
 * nombrando `athlete_id` para que entre por su índice — la misma razón que
 * explica `currentAthleteIdOrNull` en `lib/auth.ts`.
 */
export async function fetchStravaParaDedupe(input: {
  athleteId: string;
  oldest: string;
  newest: string;
}): Promise<StravaCandidata[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select("id, start_date_local, moving_time_s, sport_type")
    .eq("athlete_id", input.athleteId)
    .gte("start_date_local", input.oldest)
    .lte("start_date_local", `${input.newest}T23:59:59`);

  if (error) {
    console.error("[icu.store] strava para dedupe:", error);
    return [];
  }

  return (data ?? []).map((r) => ({
    id: r.id,
    startLocal: r.start_date_local,
    movingTimeS: r.moving_time_s,
    type: r.sport_type,
  }));
}

/**
 * Guarda (o actualiza) las actividades traídas. `onConflict: "id"` porque su id
 * es estable: volver a traer la misma ventana ACTUALIZA en vez de duplicar, que
 * es lo que permite lanzar la traída tantas veces como haga falta.
 */
export async function upsertIcuActivities(
  rows: Array<IcuActivityRow & { matched_strava_id: number | null }>,
): Promise<{ ok: boolean; message?: string }> {
  if (rows.length === 0) return { ok: true };

  const supabase = (await createClient()) as unknown as StoreClient;
  const { error } = await supabase
    .from("intervals_activities")
    .upsert(rows, { onConflict: "id" });

  if (error) {
    console.error("[icu.store] upsert:", error);
    return { ok: false, message: error.message };
  }
  return { ok: true };
}
