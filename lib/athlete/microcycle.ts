import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

export interface CurrentMicrocycleTarget {
  /** Target TSS planeado por el coach para la semana (NULL = no fijado). */
  targetTss: number | null;
  /** ID del microciclo (para edición del coach). */
  microcycleId: string;
  /**
   * Nombre de la fase del mesociclo padre (p.ej. "Base", "Específico"). Es la
   * etiqueta corta de la cabecera de «Hoy». Hasta el 12-oct ganaba
   * `mesocycles.notes`, la columna vieja del «Objetivo del bloque», que la app
   * del entrenador ya no escribía y que se retiró (migración 20261012500300 de
   * entrenos-online); el objetivo vive en `coach_block_objective`, una frase
   * de hasta 500 caracteres que no cabe en una etiqueta.
   */
  mesocycleLabel: string | null;
  /** ISO del lunes de la semana del microciclo. */
  weekStart: string;
}

/** El microciclo de una semana con su mesociclo, tal como sale de la base. */
export interface FilaDelMicrociclo {
  id: string;
  week_start: string;
  target_tss: number | null;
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
 * La lectura ÚNICA del microciclo de una semana, con lo que necesitan los dos
 * que la miran en «Hoy»: el objetivo de la semana (aquí) y el bloque del
 * título (`leerBloqueDeHoy`, `components/hoy/bloque-de-hoy-servidor.ts`).
 * Piden EXACTAMENTE lo mismo, así que dentro de una petición Next funde las
 * dos en una sola consulta (las GET idénticas de un render se memoizan); con
 * dos `select` distintos eran dos.
 */
export async function leerFilaDelMicrociclo(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  weekStartIso: string,
): Promise<{ data: FilaDelMicrociclo | null; error: { message: string } | null }> {
  const { data, error } = await supabase
    .from("microcycles")
    .select(
      `
      id, week_start, target_tss, microcycle_type,
      mesocycles!inner (
        start_date, end_date, periodization_id,
        training_phases ( name ),
        periodizations!inner ( athlete_id )
      )
    `,
    )
    .eq("week_start", weekStartIso)
    .eq("mesocycles.periodizations.athlete_id", athleteId)
    .maybeSingle();
  return { data: data as unknown as FilaDelMicrociclo | null, error };
}

/**
 * Resultado discriminado de `fetchCurrentMicrocycleTargetResult`.
 * `ok: true` + `data: null` significa "no hay microciclo para esa semana" —
 * situación válida, no un error. `ok: false` indica fallo de BD.
 */
export type FetchMicrocycleResult =
  | { ok: true; data: CurrentMicrocycleTarget | null }
  | { ok: false; error: string };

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
 *
 * Envuelve `fetchCurrentMicrocycleTargetResult`, que es la implementación
 * ÚNICA (una sola copia del `.select()` con sus embeds): aquí el fallo de BD se
 * colapsa a `null`, indistinguible de "no hay microciclo", y por eso se
 * registra.
 */
export async function fetchCurrentMicrocycleTarget(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  weekStartIso: string,
): Promise<CurrentMicrocycleTarget | null> {
  const res = await fetchCurrentMicrocycleTargetResult(
    supabase,
    athleteId,
    weekStartIso,
  );
  if (res.ok) return res.data;
  console.error("[fetchCurrentMicrocycleTarget]", res.error);
  return null;
}

/**
 * Implementación única, en forma de Result.
 *
 * - `{ ok: true, data: CurrentMicrocycleTarget }` → microciclo encontrado
 * - `{ ok: true, data: null }` → no hay microciclo para esa semana (válido)
 * - `{ ok: false, error: string }` → fallo de BD distinguible del "sin datos"
 */
export async function fetchCurrentMicrocycleTargetResult(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  weekStartIso: string,
): Promise<FetchMicrocycleResult> {
  const { data: raw, error } = await leerFilaDelMicrociclo(supabase, athleteId, weekStartIso);

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!raw) return { ok: true, data: null };

  if (!raw.mesocycles?.periodizations) return { ok: true, data: null };

  const phaseName = raw.mesocycles.training_phases?.name ?? null;

  return {
    ok: true,
    data: {
      targetTss: raw.target_tss,
      microcycleId: raw.id,
      mesocycleLabel: phaseName,
      weekStart: raw.week_start,
    },
  };
}
