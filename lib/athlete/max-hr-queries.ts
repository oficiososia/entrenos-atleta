import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import type { ActividadConPulso } from "@/lib/athlete/max-hr";

/**
 * Trae de `strava_activities` lo justo para estimar el pulso máximo.
 *
 * Cuatro columnas y nada más: el cálculo es puro y no necesita el resto. En un
 * año de entrenos serio esto son ~300 filas de 4 campos.
 *
 * Los errores NO se tragan. Se devuelven, porque «no hay datos» y «la consulta
 * falló» son cosas distintas y confundirlas es justo el fallo que este proyecto
 * lleva arrastrando (12 instancias catalogadas). Si esto falla, la pantalla
 * tiene que poder callarse en vez de decirle al atleta que no tiene histórico.
 */
export async function fetchActividadesConPulso(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  desdeIso: string,
): Promise<
  | { ok: true; actividades: ActividadConPulso[] }
  | { ok: false; error: string }
> {
  const { data, error } = await supabase
    .from("strava_activities")
    .select("sport_type, max_heartrate, start_date_local, moving_time_s")
    .eq("athlete_id", athleteId)
    .gte("start_date_local", desdeIso)
    .not("max_heartrate", "is", null);

  if (error) {
    return { ok: false, error: error.message };
  }

  const filas = (data ?? []) as unknown as Array<{
    sport_type: string | null;
    max_heartrate: number | null;
    start_date_local: string | null;
    moving_time_s: number | null;
  }>;

  return {
    ok: true,
    actividades: filas
      .filter((f): f is typeof f & { start_date_local: string } =>
        Boolean(f.start_date_local),
      )
      .map((f) => ({
        sportType: f.sport_type,
        maxHeartrate: f.max_heartrate,
        startDateLocal: f.start_date_local,
        movingTimeS: f.moving_time_s,
      })),
  };
}
