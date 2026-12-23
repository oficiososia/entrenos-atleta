import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { PhysiologyThresholds } from "@/lib/actividades/metrics";
import { getAthleteZones, umbralesEnPantalla, type AthleteDisciplineZones } from "@/lib/athlete/zones-queries";
import type { Database } from "@/lib/database.types";

/**
 * Los umbrales VIGENTES del atleta y, con ellos, SUS ZONAS ya resueltas.
 *
 * Es lo mismo que `getUmbralesVigentes` (`lib/athlete/zones-queries.ts`), con
 * las mismas lecturas y ni una más, pero sin tirar las zonas por el camino:
 * la ficha las necesita para decir qué banda de vatios era la «Z5» que pedía
 * el plan (el árbol de pasos solo guarda la zona, no los vatios).
 *
 * `null` si alguna lectura falla: sin umbrales no se reconoce ninguna serie.
 */
export async function leerUmbralesDeLaFicha(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  bodyWeightKg: number | null,
): Promise<{ umbrales: PhysiologyThresholds; zonas: AthleteDisciplineZones[] } | null> {
  const { data: fc, error } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_hr, max_hr")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (error) {
    console.error("[umbrales-de-la-ficha] athlete_physiology", error);
    return null;
  }
  const zonas = await getAthleteZones(supabase, athleteId, { ftpWattsEspejo: fc?.ftp_watts ?? null, bodyWeightKg });
  if (!zonas) return null;
  const v = umbralesEnPantalla(zonas);
  return {
    umbrales: {
      ftpWatts: v.ftpWatts,
      thresholdHr: fc?.threshold_hr ?? null,
      maxHr: fc?.max_hr ?? null,
      thresholdPaceSPerKm: v.thresholdPaceSPerKm,
      cssSwimSPer100m: v.cssSwimSPer100m,
    },
    zonas,
  };
}
