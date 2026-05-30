import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import { type DisciplineCode } from "@/lib/workouts/stringify";
import { sportToDiscipline } from "@/lib/strava/discipline";

export interface CalendarAssignment {
  id: string;
  status: "planned" | "completed" | "skipped";
  discipline_code: DisciplineCode | null;
  title: string;
}

export interface CalendarActivity {
  id: number;
  name: string | null;
  sport_type: string | null;
  discipline_code: DisciplineCode | null;
  moving_time_s: number | null;
  distance_m: number | null;
}

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  assignments: CalendarAssignment[];
  activities: CalendarActivity[];
}

export interface CalendarMonth {
  year: number;
  month: number; // 1..12
  firstDay: string; // YYYY-MM-01
  lastDay: string; // YYYY-MM-DD del último día
  /** Map por fecha. */
  days: Map<string, CalendarDay>;
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

function isoDay(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

const DISCIPLINES: DisciplineCode[] = ["natacion", "ciclismo", "carrera"];
function asDiscipline(code: string | null | undefined): DisciplineCode | null {
  return code && (DISCIPLINES as string[]).includes(code)
    ? (code as DisciplineCode)
    : null;
}

/**
 * Resuelve el rango ISO del mes [first, lastInclusive].
 */
export function monthRange(
  year: number,
  month: number,
): { first: string; last: string } {
  const first = `${year}-${pad2(month)}-01`;
  const lastDate = new Date(Date.UTC(year, month, 0)); // día 0 del mes siguiente
  const last = isoDay(lastDate);
  return { first, last };
}

/**
 * Devuelve las celdas necesarias para pintar el mes con semanas lunes→domingo.
 * Incluye días "ghost" de meses adyacentes.
 */
export function buildMonthGrid(year: number, month: number): {
  rows: string[][]; // cada fila 7 fechas YYYY-MM-DD
  monthFirst: string;
  monthLast: string;
} {
  const { first, last } = monthRange(year, month);
  const firstDate = new Date(`${first}T00:00:00Z`);
  // dayOfWeek con lunes=0 .. domingo=6
  const dow = (firstDate.getUTCDay() + 6) % 7;
  const start = new Date(firstDate);
  start.setUTCDate(start.getUTCDate() - dow);

  const rows: string[][] = [];
  let cursor = new Date(start);
  // Pinta 6 semanas siempre (42 días) para evitar saltos de altura entre meses.
  for (let r = 0; r < 6; r++) {
    const row: string[] = [];
    for (let d = 0; d < 7; d++) {
      row.push(isoDay(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    rows.push(row);
  }
  return { rows, monthFirst: first, monthLast: last };
}

interface RawAssignment {
  id: string;
  scheduled_date: string;
  status: string;
  custom_description: string | null;
  workouts: {
    structure: unknown;
    description: string;
    workout_blocks: { disciplines: { code: string } | null } | null;
  } | null;
  workout_sessions: {
    name: string;
    disciplines: { code: string } | null;
  } | null;
}

/**
 * Carga el mes completo (assignments + actividades) en una sola pasada.
 */
export async function fetchCalendarMonth(
  year: number,
  month: number,
): Promise<CalendarMonth> {
  const supabase = await createClient();
  const { first, last } = monthRange(year, month);

  const [aRes, sRes] = await Promise.all([
    supabase
      .from("workout_assignments")
      .select(
        `id, scheduled_date, status, custom_description,
         workouts ( structure, description, workout_blocks ( disciplines ( code ) ) ),
         workout_sessions ( name, disciplines ( code ) )`,
      )
      .gte("scheduled_date", first)
      .lte("scheduled_date", last),
    supabase
      .from("strava_activities")
      .select(
        "id, name, sport_type, start_date_local, moving_time_s, distance_m",
      )
      .gte("start_date_local", `${first}T00:00:00`)
      .lte("start_date_local", `${last}T23:59:59`),
  ]);

  const days = new Map<string, CalendarDay>();
  function dayOf(date: string): CalendarDay {
    let cell = days.get(date);
    if (!cell) {
      cell = { date, assignments: [], activities: [] };
      days.set(date, cell);
    }
    return cell;
  }

  for (const raw of (aRes.data ?? []) as unknown as RawAssignment[]) {
    const discipline =
      asDiscipline(raw.workouts?.workout_blocks?.disciplines?.code) ??
      asDiscipline(raw.workout_sessions?.disciplines?.code);
    const title =
      raw.workout_sessions?.name ??
      (discipline
        ? discipline.charAt(0).toUpperCase() + discipline.slice(1)
        : "Entreno");
    dayOf(raw.scheduled_date).assignments.push({
      id: raw.id,
      status:
        (raw.status as "planned" | "completed" | "skipped") ?? "planned",
      discipline_code: discipline,
      title,
    });
  }

  for (const a of (sRes.data ?? []) as Array<{
    id: number;
    name: string | null;
    sport_type: string | null;
    start_date_local: string;
    moving_time_s: number | null;
    distance_m: number | null;
  }>) {
    const date = a.start_date_local.slice(0, 10);
    dayOf(date).activities.push({
      id: a.id,
      name: a.name,
      sport_type: a.sport_type,
      discipline_code: sportToDiscipline(a.sport_type),
      moving_time_s: a.moving_time_s,
      distance_m: a.distance_m,
    });
  }

  return { year, month, firstDay: first, lastDay: last, days };
}
