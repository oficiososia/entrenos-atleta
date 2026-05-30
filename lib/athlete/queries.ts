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
  strava_matches: StravaActivityLite[];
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
  "average_watts, max_watts, calories, has_heartrate";

export async function fetchMyAssignments(): Promise<AthleteAssignment[]> {
  const supabase = await createClient();

  const [assignmentsRes, activitiesRes] = await Promise.all([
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
  ]);

  if (assignmentsRes.error || !assignmentsRes.data) {
    if (assignmentsRes.error) console.error("[fetchMyAssignments]", assignmentsRes.error);
    return [];
  }

  const activities = (activitiesRes.data ?? []) as unknown as StravaActivityLite[];

  // Indexa actividades por fecha local (YYYY-MM-DD)
  const activitiesByDate = new Map<string, StravaActivityLite[]>();
  for (const a of activities) {
    const date = isoDate(a.start_date_local);
    const list = activitiesByDate.get(date) ?? [];
    list.push(a);
    activitiesByDate.set(date, list);
  }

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

      // Emparejar por fecha; si hay disciplina, preferir las que encajan.
      const dateActivities = activitiesByDate.get(a.scheduled_date) ?? [];
      let matches: StravaActivityLite[] = dateActivities;
      if (discipline) {
        const byDisc = dateActivities.filter(
          (x) => sportToDiscipline(x.sport_type) === discipline,
        );
        if (byDisc.length > 0) matches = byDisc;
      }

      return {
        id: a.id,
        scheduled_date: a.scheduled_date,
        scheduled_time: a.scheduled_time,
        status: (a.status as AssignmentStatus) ?? "planned",
        athlete_feedback: a.athlete_feedback,
        title,
        discipline_code: discipline,
        description,
        strava_matches: matches,
      };
    },
  );
}

/** Para el resumen semanal de Mis entrenos. */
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
