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

export type AssignmentStatus = "planned" | "completed" | "skipped";

export interface StravaActivityLite {
  id: number;
  name: string | null;
  sport_type: string | null;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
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
  /** Actividades de Strava que coinciden por fecha (y disciplina si encaja). */
  strava_matches: StravaActivityLite[];
}

const DISCIPLINES: DisciplineCode[] = ["natacion", "ciclismo", "carrera"];

function asDiscipline(code: string | null | undefined): DisciplineCode | null {
  return code && (DISCIPLINES as string[]).includes(code)
    ? (code as DisciplineCode)
    : null;
}

/** Mapea el sport_type de Strava a la disciplina interna. */
function sportToDiscipline(sport: string | null): DisciplineCode | null {
  if (!sport) return null;
  switch (sport) {
    case "Run":
    case "TrailRun":
    case "VirtualRun":
      return "carrera";
    case "Ride":
    case "VirtualRide":
    case "GravelRide":
    case "MountainBikeRide":
    case "EBikeRide":
    case "EMountainBikeRide":
      return "ciclismo";
    case "Swim":
      return "natacion";
    default:
      return null;
  }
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

interface RawStravaActivity {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
}

/** Devuelve "YYYY-MM-DD" en UTC del timestamp dado. */
function isoDate(ts: string): string {
  return ts.slice(0, 10);
}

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
    supabase
      .from("strava_activities")
      .select(
        "id, name, sport_type, start_date_local, distance_m, moving_time_s, total_elevation_gain",
      ),
  ]);

  if (assignmentsRes.error || !assignmentsRes.data) {
    if (assignmentsRes.error) console.error("[fetchMyAssignments]", assignmentsRes.error);
    return [];
  }

  // Indexa actividades por fecha local (YYYY-MM-DD)
  const activitiesByDate = new Map<string, RawStravaActivity[]>();
  for (const a of (activitiesRes.data ?? []) as RawStravaActivity[]) {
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
      let matches: RawStravaActivity[] = dateActivities;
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
        strava_matches: matches.map<StravaActivityLite>((m) => ({
          id: m.id,
          name: m.name,
          sport_type: m.sport_type,
          distance_m: m.distance_m,
          moving_time_s: m.moving_time_s,
          total_elevation_gain: m.total_elevation_gain,
        })),
      };
    },
  );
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
