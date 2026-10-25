import "server-only";

/**
 * hecho-del-dia-queries.ts — el TRAMO CON DATOS de un atleta: su primera y su
 * última actividad, de cualquier fuente (`intervals_activities` y
 * `trainingpeaks_activities`). Lo usa `hayDatoDelDia` (`hecho-del-dia.ts`)
 * para no pintar en rojo lo que no sabemos. Lo llaman `lib/athlete/queries.ts`
 * y `lib/athlete/calendar.ts`.
 *
 * Cuatro lecturas de UNA fila (la más antigua y la más reciente de cada
 * tabla), con la sesión del atleta (RLS). `undefined` = alguna falló: quien
 * llama no cambia nada (pinta como antes).
 */

import type { ClienteActividades } from "@/lib/actividades/leer";
import type { TramoConDatos } from "@/lib/actividades/hecho-del-dia";

export async function tramoConDatos(
  supabase: ClienteActividades,
  athleteId: string,
): Promise<TramoConDatos | null | undefined> {
  const una = (tabla: "intervals_activities" | "trainingpeaks_activities", ascending: boolean) =>
    supabase
      .from(tabla)
      .select("start_date_local")
      .eq("athlete_id", athleteId)
      .not("start_date_local", "is", null)
      .order("start_date_local", { ascending })
      .limit(1);
  try {
    const rs = await Promise.all([
      una("intervals_activities", true),
      una("intervals_activities", false),
      una("trainingpeaks_activities", true),
      una("trainingpeaks_activities", false),
    ]);
    const fallo = rs.find((r) => r.error);
    if (fallo) {
      console.error("[tramoConDatos]", fallo.error?.message);
      return undefined;
    }
    const fechas = rs
      .map((r) => (r.data?.[0] as { start_date_local?: string | null } | undefined)?.start_date_local)
      .filter((f): f is string => typeof f === "string" && f.length >= 10)
      .map((f) => f.slice(0, 10))
      .sort();
    if (fechas.length === 0) return null;
    return { primera: fechas[0]!, ultima: fechas[fechas.length - 1]! };
  } catch (e) {
    console.error("[tramoConDatos]", e instanceof Error ? e.message : e);
    return undefined;
  }
}
