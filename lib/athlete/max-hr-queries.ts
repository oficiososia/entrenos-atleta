import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import type { ActividadConPulso } from "@/lib/athlete/max-hr";
import { leerActividades, type ClienteActividades } from "@/lib/actividades/leer";

/**
 * Trae de las ACTIVIDADES del atleta (de cualquier fuente: Strava o
 * intervals.icu, ya fundidas por `lib/actividades/leer.ts`) lo justo para
 * estimar el pulso máximo. Es justo donde la segunda fuente pesa: un atleta
 * cuyo Strava llega sin pulso (el de pruebas: 0 de 58) lo tiene en el fichero
 * de su reloj, que intervals.icu sí recibe — y la fusión lo toma de ahí.
 *
 * Cuatro campos y nada más: el cálculo es puro y no necesita el resto.
 *
 * Los errores NO se tragan. Se devuelven, porque «no hay datos» y «la consulta
 * falló» son cosas distintas y confundirlas es justo el fallo que este proyecto
 * lleva arrastrando (12 instancias catalogadas). Si esto falla, la pantalla
 * tiene que poder callarse en vez de decirle al atleta que no tiene histórico.
 *
 * Lo llama `app/(app)/zonas/max-hr-suggestion.tsx`.
 */
export async function fetchActividadesConPulso(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  desdeIso: string,
): Promise<
  | { ok: true; actividades: ActividadConPulso[] }
  | { ok: false; error: string }
> {
  const lectura = await leerActividades(supabase as unknown as ClienteActividades, {
    athleteIds: [athleteId],
    desde: desdeIso,
  });
  if (!lectura.ok) {
    return { ok: false, error: lectura.error };
  }

  return {
    ok: true,
    actividades: lectura.actividades
      .filter((a) => a.max_heartrate != null)
      .map((a) => ({
        sportType: a.sport_type,
        maxHeartrate: a.max_heartrate,
        startDateLocal: a.start_date_local,
        movingTimeS: a.moving_time_s,
      })),
  };
}
