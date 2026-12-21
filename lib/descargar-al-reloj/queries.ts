import "server-only";

/**
 * queries.ts — Lo que la ruta de descarga (`app/api/reloj/[id]/route.ts`) lee:
 * la sesión (con la sesión del atleta y su RLS: la de otro no se lee) y sus
 * umbrales y zonas, por la MISMA cascada que /zonas y «Ver la sesión». Solo
 * lecturas.
 */
import { fetchMyAssignmentsOrThrow, type AthleteAssignment } from "@/lib/athlete/queries";
import { getAthleteZones, umbralesEnPantalla } from "@/lib/athlete/zones-queries";
import { createClient } from "@/lib/supabase/server";

import type { UmbralesDelReloj } from "./objetivos";

/** La sesión, si es suya; `null` si no existe o no la puede ver. */
export async function leerSesionParaElReloj(assignmentId: string): Promise<AthleteAssignment | null> {
  const supabase = await createClient();
  const { data: fila, error } = await supabase
    .from("workout_assignments")
    .select("scheduled_date")
    .eq("id", assignmentId)
    .maybeSingle();
  if (error) throw error;
  if (!fila?.scheduled_date) return null;
  const delDia = await fetchMyAssignmentsOrThrow({ from: fila.scheduled_date, to: fila.scheduled_date });
  return delDia.find((a) => a.id === assignmentId) ?? null;
}

/**
 * Sus zonas y umbrales vigentes. Si alguna lectura falla, `null`: la ruta
 * baja entonces el fichero SIN objetivos antes que con unos a medias.
 */
export async function leerUmbralesDelReloj(athleteId: string, bodyWeightKg: number | null): Promise<UmbralesDelReloj | null> {
  const supabase = await createClient();
  const { data: fc, error } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_hr")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (error) {
    console.error("[descargar-al-reloj.leerUmbralesDelReloj] athlete_physiology", error.code ?? "");
    return null;
  }
  const zonas = await getAthleteZones(supabase, athleteId, { ftpWattsEspejo: fc?.ftp_watts ?? null, bodyWeightKg });
  if (!zonas) return null;
  const v = umbralesEnPantalla(zonas);
  const de = (k: "natacion" | "ciclismo" | "carrera") => zonas.find((z) => z.disciplineKind === k)?.zones ?? [];
  return {
    zonas: { natacion: de("natacion"), ciclismo: de("ciclismo"), carrera: de("carrera") },
    ftpWatts: v.ftpWatts,
    ritmoUmbralSPorKm: v.thresholdPaceSPerKm,
    cssSPor100m: v.cssSwimSPer100m,
    fcUmbral: fc?.threshold_hr ?? null,
  };
}
