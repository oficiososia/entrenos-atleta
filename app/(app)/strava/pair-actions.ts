"use server";

import { revalidatePath, updateTag } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { stravaAthleteTag } from "@/lib/strava/cached-queries";

export type PairResult = { ok: true } | { ok: false; error: string };

/**
 * Pair (or unpair) a Strava activity to a `workout_assignments` row manually.
 *
 * - If `assignmentId` is a string -> set `matched_assignment_id` AND
 *   `manual_pair = true`. The trigger will respect this on future syncs.
 *   Emparejar da la sesión por HECHA (status 'completed', completed_at = fecha
 *   de la actividad, actual_tss = su TSS) — lo hace la base, trigger
 *   `strava_activities_sincronizar_hecho` (entrenos-online, 20261011110100);
 *   desemparejar retira lo que puso el emparejado.
 * - If `assignmentId` is `null` -> clear pairing and `manual_pair = false`,
 *   letting the trigger auto-pair again next time.
 *
 * RLS restringe el UPDATE al dueño de la actividad —
 * `strava_activities_athlete_update`, y las columnas están acotadas por grant,
 * en 20260802140000_strava_activities_athlete_writes.sql. Aquí se filtra
 * ADEMÁS por `athlete_id` explícitamente.
 *
 * Hasta esa migración esa frase era falsa: la tabla solo tenía políticas de
 * SELECT, así que este UPDATE casaba con cero filas y PostgREST respondía 204
 * sin error. Emparejar a mano no hacía nada y la pantalla decía que sí. De ahí
 * el `.select("id")`: una respuesta vacía significa que no se tocó la fila, y
 * eso tiene que llegar al usuario como un fallo, no como un éxito.
 */
export async function manuallyPairActivity(
  activityId: number,
  assignmentId: string | null,
): Promise<PairResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Guard the update by athlete_id explicitly so we never let RLS leak through
  // a creative update from another session.
  const patch =
    assignmentId == null
      ? { matched_assignment_id: null, manual_pair: false }
      : { matched_assignment_id: assignmentId, manual_pair: true };

  const { data: touched, error } = await supabase
    .from("strava_activities")
    .update(patch)
    .eq("id", activityId)
    .eq("athlete_id", athlete.id)
    .select("id");

  if (error) {
    console.error("[manuallyPairActivity]", activityId, assignmentId, error);
    return { ok: false, error: error.message };
  }

  if ((touched?.length ?? 0) === 0) {
    console.error(
      `[manuallyPairActivity] el UPDATE no tocó ninguna fila (actividad ${activityId}, atleta ${athlete.id}). ` +
        "Sin error de PostgREST: o la actividad no es de este atleta, o falta el permiso de UPDATE.",
    );
    return {
      ok: false,
      error: "No se pudo guardar el emparejamiento de esta actividad.",
    };
  }

  // If we just unpaired, give the trigger a chance via the SQL function so it
  // re-pairs automatically without waiting for the next sync.
  if (assignmentId == null) {
    const { error: rpcErr } = await supabase.rpc(
      "auto_match_activity_to_assignment",
      { p_activity_id: activityId },
    );
    if (rpcErr) console.warn("[manuallyPairActivity] rematch", rpcErr.message);
  }

  // Server Action → read-your-own-writes: `updateTag` expira el cache
  // del feed Strava de este atleta inmediatamente para que la siguiente
  // navegación vea el pairing actualizado sin contenido stale.
  updateTag(stravaAthleteTag(athlete.id));
  revalidatePath("/strava");
  revalidatePath("/");
  // Emparejar cambia el «hecho» de la sesión (trigger de la base): el
  // calendario también.
  revalidatePath("/calendario");
  revalidatePath(`/strava/actividad/${activityId}`);
  return { ok: true };
}

export interface CandidateAssignment {
  id: string;
  scheduled_date: string;
  scheduled_time: string | null;
  title: string;
  discipline_code: string | null;
  /** True if there is already another Strava activity paired to it. */
  is_taken: boolean;
}

export type PairingCandidatesResult =
  | { ok: true; candidates: CandidateAssignment[] }
  | { ok: false; error: string };

const CANDIDATOS_NO_LEIDOS =
  "No hemos podido cargar tus entrenos cercanos. Inténtalo de nuevo.";

/**
 * Returns assignments within ±days around `aroundDate` for the current athlete.
 * Used to populate the manual pairing modal.
 *
 * `ok: false` si alguna de las dos lecturas falla. Un `[]` ahí se pintaba como
 * «no hay entrenos cerca»; y si fallaba solo la segunda (qué entrenos ya están
 * emparejados), todos salían como libres y el atleta podía emparejar con uno
 * que ya tenía actividad.
 */
export async function fetchPairingCandidates(
  aroundDateIso: string,
  days = 3,
): Promise<PairingCandidatesResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const around = new Date(`${aroundDateIso}T00:00:00Z`);
  if (Number.isNaN(around.getTime())) return { ok: true, candidates: [] };
  const from = new Date(around);
  from.setUTCDate(from.getUTCDate() - days);
  const to = new Date(around);
  to.setUTCDate(to.getUTCDate() + days);
  const fromIso = from.toISOString().slice(0, 10);
  const toIso = to.toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("workout_assignments")
    .select(
      `
        id, scheduled_date, scheduled_time,
        workouts (
          workout_blocks ( disciplines ( code ) )
        ),
        workout_sessions!workout_assignments_session_id_fkey (
          name,
          disciplines ( code )
        ),
        microcycles!inner (
          mesocycles!inner ( periodizations!inner ( athlete_id ) )
        )
      `,
    )
    // `workout_assignments` NO tiene `athlete_id`: el atleta cuelga del plan
    // (microciclo → mesociclo → periodización). Filtrar por una columna que no
    // existe daba 42703 en CADA apertura del modal, y el atleta leía «no hemos
    // podido cargar tus entrenos»: emparejar a mano no funcionaba nunca. RLS
    // (`wa_athlete_read`) ya limita a lo suyo; esto es el cinturón.
    .eq("microcycles.mesocycles.periodizations.athlete_id", athlete.id)
    .gte("scheduled_date", fromIso)
    .lte("scheduled_date", toIso)
    .order("scheduled_date", { ascending: true });

  if (error) {
    console.error("[fetchPairingCandidates]", error);
    return { ok: false, error: CANDIDATOS_NO_LEIDOS };
  }
  if (!data) return { ok: true, candidates: [] };

  // Find which assignments already have an activity matched to them.
  const ids = (data as { id: string }[]).map((a) => a.id);
  const takenIds = new Set<string>();
  if (ids.length > 0) {
    const { data: paired, error: pairedError } = await supabase
      .from("strava_activities")
      .select("matched_assignment_id")
      .in("matched_assignment_id", ids);
    if (pairedError) {
      console.error("[fetchPairingCandidates] emparejados", pairedError);
      return { ok: false, error: CANDIDATOS_NO_LEIDOS };
    }
    for (const row of paired ?? []) {
      if (row.matched_assignment_id) takenIds.add(row.matched_assignment_id);
    }
  }

  interface Raw {
    id: string;
    scheduled_date: string;
    scheduled_time: string | null;
    workouts: {
      workout_blocks: { disciplines: { code: string } | null } | null;
    } | null;
    workout_sessions: {
      name: string;
      disciplines: { code: string } | null;
    } | null;
  }

  const candidates = (data as unknown as Raw[]).map((a) => {
    const discipline =
      a.workouts?.workout_blocks?.disciplines?.code ??
      a.workout_sessions?.disciplines?.code ??
      null;
    const title =
      a.workout_sessions?.name ??
      (discipline
        ? discipline.charAt(0).toUpperCase() + discipline.slice(1)
        : "Entreno");
    return {
      id: a.id,
      scheduled_date: a.scheduled_date,
      scheduled_time: a.scheduled_time,
      title,
      discipline_code: discipline,
      is_taken: takenIds.has(a.id),
    };
  });
  return { ok: true, candidates };
}
