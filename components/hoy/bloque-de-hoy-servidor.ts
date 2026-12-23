import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

import { semanaDelBloque, TIPO_DE_SEMANA, type BloqueDeHoy } from "./bloque-de-hoy";

interface FilaDelMicrociclo {
  week_start: string;
  microcycle_type: string | null;
  mesocycles: {
    start_date: string;
    end_date: string;
    periodization_id: string;
    training_phases: { name: string } | null;
    periodizations: { athlete_id: string | null } | null;
  } | null;
}

/**
 * El bloque y la semana de hoy para el título y «Tu sesión». Dos lecturas
 * pequeñas: el microciclo de esta semana (con su mesociclo, una fila) y
 * cuántos mesociclos de la misma periodización empiezan antes (solo la
 * cuenta, `head`). Si algo falla, `null`: el título dice solo la fecha.
 */
export async function leerBloqueDeHoy(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  lunesIso: string,
): Promise<BloqueDeHoy | null> {
  try {
    const { data, error } = await supabase
      .from("microcycles")
      .select(
        `week_start, microcycle_type,
         mesocycles!inner ( start_date, end_date, periodization_id,
           training_phases ( name ),
           periodizations!inner ( athlete_id ) )`,
      )
      .eq("week_start", lunesIso)
      .eq("mesocycles.periodizations.athlete_id", athleteId)
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("[leerBloqueDeHoy]", error.message);
      return null;
    }
    const fila = data as unknown as FilaDelMicrociclo;
    const meso = fila.mesocycles;
    if (!meso) return null;

    const antes = await supabase
      .from("mesocycles")
      .select("id", { count: "exact", head: true })
      .eq("periodization_id", meso.periodization_id)
      .lt("start_date", meso.start_date);
    const numero = antes.error || antes.count == null ? null : antes.count + 1;

    const posicion = semanaDelBloque(fila.week_start, meso.start_date, meso.end_date);
    return {
      numero,
      fase: meso.training_phases?.name ?? null,
      semana: posicion?.semana ?? null,
      semanas: posicion?.semanas ?? null,
      tipo: fila.microcycle_type ? (TIPO_DE_SEMANA[fila.microcycle_type] ?? null) : null,
    };
  } catch (e) {
    console.error("[leerBloqueDeHoy]", e);
    return null;
  }
}
