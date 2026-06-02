import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

export interface CurrentMicrocycleTarget {
  /** Target TSS planeado por el coach para la semana (NULL = no fijado). */
  targetTss: number | null;
  /** ID del microciclo (para edición del coach). */
  microcycleId: string;
  /** Label de la fase del mesociclo padre (p.ej. "Construcción", "Volumen"). */
  mesocycleLabel: string | null;
  /** ISO del lunes de la semana del microciclo. */
  weekStart: string;
}

interface RawMicrocycleRow {
  id: string;
  week_start: string;
  target_tss: number | null;
  mesocycles: {
    notes: string | null;
    training_phases: { name: string } | null;
    periodizations: { athlete_id: string } | null;
  } | null;
}

/**
 * Devuelve el microciclo activo para el atleta y la semana dada.
 *
 * Une `microcycles → mesocycles → periodizations` filtrando por
 * `periodizations.athlete_id` y `microcycles.week_start = weekStartIso`.
 * RLS se encarga del aislamiento (el atleta sólo ve sus propias
 * periodizaciones via su athlete_id).
 *
 * Devuelve `null` cuando:
 *   - No hay periodización activa esa semana.
 *   - El atleta no tiene microciclo para ese lunes.
 *
 * `targetTss` puede ser `null` aunque haya microciclo (= coach no lo fijó).
 */
export async function fetchCurrentMicrocycleTarget(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  weekStartIso: string,
): Promise<CurrentMicrocycleTarget | null> {
  const { data, error } = await supabase
    .from("microcycles")
    .select(
      `
      id, week_start, target_tss,
      mesocycles!inner (
        notes,
        training_phases ( name ),
        periodizations!inner ( athlete_id )
      )
    `,
    )
    .eq("week_start", weekStartIso)
    .eq("mesocycles.periodizations.athlete_id", athleteId)
    .maybeSingle();

  if (error) {
    console.error("[fetchCurrentMicrocycleTarget]", error);
    return null;
  }
  if (!data) return null;

  const raw = data as unknown as RawMicrocycleRow;
  if (!raw.mesocycles?.periodizations) return null;

  const phaseName = raw.mesocycles.training_phases?.name ?? null;
  const mesoNotes = raw.mesocycles.notes?.trim() || null;

  return {
    targetTss: raw.target_tss,
    microcycleId: raw.id,
    mesocycleLabel: mesoNotes ?? phaseName,
    weekStart: raw.week_start,
  };
}
