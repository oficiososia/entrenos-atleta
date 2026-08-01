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
 * - If `assignmentId` is `null` -> clear pairing and `manual_pair = false`,
 *   letting the trigger auto-pair again next time.
 *
 * RLS already restricts updates to the activity's owner; we additionally guard
 * via `athlete_id = current athlete`.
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

  const { error } = await supabase
    .from("strava_activities")
    .update(patch)
    .eq("id", activityId)
    .eq("athlete_id", athlete.id);

  if (error) {
    console.error("[manuallyPairActivity]", activityId, assignmentId, error);
    return { ok: false, error: error.message };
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

/**
 * Returns assignments within ±days around `aroundDate` for the current athlete.
 * Used to populate the manual pairing modal.
 */
export async function fetchPairingCandidates(
  aroundDateIso: string,
  days = 3,
): Promise<CandidateAssignment[]> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const around = new Date(`${aroundDateIso}T00:00:00Z`);
  if (Number.isNaN(around.getTime())) return [];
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
        )
      `,
    )
    .eq("athlete_id", athlete.id)
    .gte("scheduled_date", fromIso)
    .lte("scheduled_date", toIso)
    .order("scheduled_date", { ascending: true });

  if (error || !data) {
    if (error) console.error("[fetchPairingCandidates]", error);
    return [];
  }

  // Find which assignments already have an activity matched to them.
  const ids = (data as unknown as { id: string }[]).map((a) => a.id);
  const takenIds = new Set<string>();
  if (ids.length > 0) {
    const { data: paired } = await supabase
      .from("strava_activities")
      .select("matched_assignment_id")
      .in("matched_assignment_id", ids);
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

  return (data as unknown as Raw[]).map((a) => {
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
}
