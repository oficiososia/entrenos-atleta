import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import {
  stringifyStructure,
  type DisciplineCode,
} from "@/lib/workouts/stringify";
import { sportToDiscipline } from "@/lib/strava/discipline";
import { computeVerdict, type Verdict } from "@/lib/strava/match";
import type { ZoneBucket, ZoneRange } from "@/lib/strava/zones";

export type AssignmentStatus = "planned" | "completed" | "skipped";

export interface StravaActivityLite {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  max_watts: number | null;
  calories: number | null;
  has_heartrate: boolean | null;
  /** Buckets de FC inyectados desde strava_activity_details si están. */
  hr_zone_buckets?: ZoneBucket[] | null;
}

export interface AthleteAssignment {
  id: string;
  scheduled_date: string;
  scheduled_time: string | null;
  status: AssignmentStatus;
  athlete_feedback: string | null;
  title: string;
  discipline_code: DisciplineCode | null;
  description: string;
  /** Lista de matches con su veredicto individual. */
  strava_matches: Array<{
    activity: StravaActivityLite;
    verdict: Verdict;
  }>;
}

const DISCIPLINES: DisciplineCode[] = ["natacion", "ciclismo", "carrera"];

function asDiscipline(code: string | null | undefined): DisciplineCode | null {
  return code && (DISCIPLINES as string[]).includes(code)
    ? (code as DisciplineCode)
    : null;
}

function renderWorkout(
  structure: unknown,
  description: string | null,
  discipline: DisciplineCode | null,
): string {
  if (isValidStructure(structure) && discipline) {
    const text = stringifyStructure(structure as WorkoutStructure, discipline);
    if (text.trim()) return text;
  }
  return description?.trim() ?? "";
}

interface RawAssignment {
  id: string;
  scheduled_date: string;
  scheduled_time: string | null;
  status: string;
  athlete_feedback: string | null;
  custom_description: string | null;
  workouts: {
    description: string;
    structure: unknown;
    workout_blocks: { disciplines: { code: string } | null } | null;
  } | null;
  workout_sessions: {
    name: string;
    disciplines: { code: string } | null;
  } | null;
}

function isoDate(ts: string): string {
  return ts.slice(0, 10);
}

const ACTIVITY_FIELDS =
  "id, name, sport_type, start_date_local, distance_m, moving_time_s, " +
  "total_elevation_gain, average_speed_ms, average_heartrate, max_heartrate, " +
  "average_watts, max_watts, calories, has_heartrate, " +
  "strava_activity_details ( hr_zone_buckets )";

export async function fetchMyAssignments(): Promise<AthleteAssignment[]> {
  const supabase = await createClient();

  const [assignmentsRes, activitiesRes, athleteMetaRes] = await Promise.all([
    supabase
      .from("workout_assignments")
      .select(
        `
        id, scheduled_date, scheduled_time, status, athlete_feedback, custom_description,
        workouts (
          description, structure,
          workout_blocks ( disciplines ( code ) )
        ),
        workout_sessions (
          name,
          disciplines ( code )
        )
      `,
      )
      .order("scheduled_date", { ascending: true }),
    supabase.from("strava_activities").select(ACTIVITY_FIELDS),
    supabase.from("strava_athlete_meta").select("hr_zones").maybeSingle(),
  ]);

  if (assignmentsRes.error || !assignmentsRes.data) {
    if (assignmentsRes.error) console.error("[fetchMyAssignments]", assignmentsRes.error);
    return [];
  }

  // Buckets de zona embedded por el join
  type Joined = StravaActivityLite & {
    strava_activity_details: { hr_zone_buckets: ZoneBucket[] | null } | null;
  };
  const rawActivities = (activitiesRes.data ?? []) as unknown as Joined[];
  const activities: StravaActivityLite[] = rawActivities.map((r) => ({
    id: r.id,
    name: r.name,
    sport_type: r.sport_type,
    start_date_local: r.start_date_local,
    distance_m: r.distance_m,
    moving_time_s: r.moving_time_s,
    total_elevation_gain: r.total_elevation_gain,
    average_speed_ms: r.average_speed_ms,
    average_heartrate: r.average_heartrate,
    max_heartrate: r.max_heartrate,
    average_watts: r.average_watts,
    max_watts: r.max_watts,
    calories: r.calories,
    has_heartrate: r.has_heartrate,
    hr_zone_buckets: r.strava_activity_details?.hr_zone_buckets ?? null,
  }));

  // Index por fecha local
  const activitiesByDate = new Map<string, StravaActivityLite[]>();
  for (const a of activities) {
    const date = isoDate(a.start_date_local);
    const list = activitiesByDate.get(date) ?? [];
    list.push(a);
    activitiesByDate.set(date, list);
  }

  const hrZones = (athleteMetaRes.data?.hr_zones as { zones?: ZoneRange[] } | null)
    ?.zones ?? null;
  void hrZones; // reservado por si en el futuro afinamos verdict con zonas custom

  return (assignmentsRes.data as unknown as RawAssignment[]).map<AthleteAssignment>(
    (a) => {
      const discipline =
        asDiscipline(a.workouts?.workout_blocks?.disciplines?.code) ??
        asDiscipline(a.workout_sessions?.disciplines?.code);

      const title =
        a.workout_sessions?.name ??
        (discipline
          ? discipline.charAt(0).toUpperCase() + discipline.slice(1)
          : "Entreno");

      const description = a.workouts
        ? renderWorkout(a.workouts.structure, a.workouts.description, discipline)
        : (a.custom_description?.trim() ?? "");

      const structure = isValidStructure(a.workouts?.structure)
        ? (a.workouts!.structure as WorkoutStructure)
        : null;

      // Emparejar por fecha; si hay disciplina, preferir las que encajan.
      const dateActivities = activitiesByDate.get(a.scheduled_date) ?? [];
      let matches: StravaActivityLite[] = dateActivities;
      if (discipline) {
        const byDisc = dateActivities.filter(
          (x) => sportToDiscipline(x.sport_type) === discipline,
        );
        if (byDisc.length > 0) matches = byDisc;
      }

      const strava_matches = matches.map((m) => ({
        activity: m,
        verdict: computeVerdict({
          expectedStructure: structure,
          expectedDiscipline: discipline,
          actualDiscipline: sportToDiscipline(m.sport_type),
          hrZoneBuckets: m.hr_zone_buckets ?? null,
          actualMovingTime: m.moving_time_s ?? null,
        }),
      }));

      return {
        id: a.id,
        scheduled_date: a.scheduled_date,
        scheduled_time: a.scheduled_time,
        status: (a.status as AssignmentStatus) ?? "planned",
        athlete_feedback: a.athlete_feedback,
        title,
        discipline_code: discipline,
        description,
        strava_matches,
      };
    },
  );
}

export async function fetchMyActivitiesForSummary(): Promise<
  Array<{
    start_date_local: string;
    sport_type: string | null;
    distance_m: number | null;
    moving_time_s: number | null;
    total_elevation_gain: number | null;
  }>
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select("start_date_local, sport_type, distance_m, moving_time_s, total_elevation_gain")
    .order("start_date_local", { ascending: false })
    .limit(100);
  if (error || !data) return [];
  return data;
}

export async function logAssignment(
  assignmentId: string,
  status: AssignmentStatus,
  feedback: string | null,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("athlete_log_assignment", {
    p_assignment_id: assignmentId,
    p_status: status,
    p_feedback: feedback,
  });
  if (error) {
    console.error("[logAssignment]", error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
