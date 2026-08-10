import "server-only";

import { currentAthleteIdOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import {
  stringifyStructure,
  type DisciplineCode,
} from "@/lib/workouts/stringify";
import {
  computePlannedTotals,
  type PlannedTotals,
} from "@/lib/workouts/totals";
import { sportToDiscipline } from "@/lib/strava/discipline";
import {
  toStrengthItems,
  type RawStrengthItem,
  type StrengthItem,
} from "@/lib/athlete/strength";
import { computeVerdict, type Verdict } from "@/lib/strava/match";

export type AssignmentStatus = "planned" | "completed" | "skipped";
export type AthleteFeeling =
  | "very_bad"
  | "bad"
  | "normal"
  | "good"
  | "very_good";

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
  /** TSS (training stress score) calculado en pipeline Strava — null si no aplicable. */
  tss: number | null;
}

export type ComplianceKind =
  | "ok"
  | "partial"
  | "off"
  | "missed"
  | "pending"
  | "unplanned";

export interface ComplianceState {
  kind: ComplianceKind;
  /** % sobre la métrica primaria (distancia si hay; si no tiempo). */
  pct: number | null;
  /** Métrica usada como base ("distancia" o "tiempo"). */
  basis: "distance" | "duration" | null;
}

export interface AthleteAssignment {
  id: string;
  scheduled_date: string;
  scheduled_time: string | null;
  status: AssignmentStatus;
  athlete_feedback: string | null;
  athlete_rpe: number | null;
  athlete_feeling: AthleteFeeling | null;
  title: string;
  discipline_code: DisciplineCode | null;
  description: string;
  /** Estructura cruda — para pintar el workout profile. */
  structure: WorkoutStructure | null;
  /**
   * Los ejercicios, si es una sesión de FUERZA. Vacío en las de resistencia.
   * La fuerza no tiene `structure` (ese modelo es de zonas y distancias), así
   * que es la única forma de que el atleta vea qué hace en el gimnasio.
   */
  strength: StrengthItem[];
  planned: PlannedTotals | null;
  strava_matches: Array<{
    activity: StravaActivityLite;
    verdict: Verdict;
  }>;
  compliance: ComplianceState;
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
  athlete_rpe: number | null;
  athlete_feeling: string | null;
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
  strength_session_items: RawStrengthItem[] | null;
}

/**
 * Columnas de `strava_activities` que pide la agenda.
 *
 * SIN el embed `strava_activity_details ( hr_zone_buckets )` que había aquí, y
 * conviene saber por qué antes de volver a ponerlo:
 *
 *   · Su ÚNICO consumidor era `computeVerdict` → `strava_matches[].verdict`.
 *   · `verdict` solo lo pinta `components/strava/verdict-badge.tsx`, y ese
 *     componente NO lo importa NINGUNA página ni componente del repo
 *     (comprobado por búsqueda de `VerdictBadge` en `app/` y `components/`).
 *     Ni «Hoy» (`components/hoy/view-model.ts` no lo toca), ni la tarjeta de
 *     `components/assignment-card.tsx`, que solo lee `moving_time_s`,
 *     `distance_m` y `average_heartrate` del match.
 *   · O sea: se pagaba un JOIN contra una tabla con RLS propia —cuya policy es
 *     un `exists` sobre `strava_activities` + `athletes`, las dos también con
 *     RLS, o sea expansión de políticas en cascada— por un dato que no llega a
 *     ningún píxel.
 *
 * `computeVerdict` SIGUE llamándose y sigue detectando el caso que sí importa
 * sin buckets (disciplina distinta, vía `sport_type`); sin ellos cae en su rama
 * ya existente y honesta: «Registrado — falta detalle de zonas para juzgar».
 *
 * SI ALGÚN DÍA SE PINTA EL VEREDICTO, que sea en el DETALLE de la actividad
 * (`/strava/actividad/[id]`, que ya carga `hr_zone_buckets` por su cuenta), no
 * en la lista: la lista multiplica el join por cada entreno de la ventana.
 */
const ACTIVITY_FIELDS =
  "id, name, sport_type, start_date_local, distance_m, moving_time_s, " +
  "total_elevation_gain, average_speed_ms, average_heartrate, max_heartrate, " +
  "average_watts, max_watts, calories, has_heartrate, tss, matched_assignment_id";

/**
 * Calcula compliance comparando la actividad principal con los totales planeados.
 * Tolerancia ±20% verde, ±50% amarillo, fuera de ±50% naranja.
 */
function computeCompliance(args: {
  status: AssignmentStatus;
  scheduled_date: string;
  planned: PlannedTotals | null;
  match: StravaActivityLite | null;
}): ComplianceState {
  const { status, planned, match } = args;

  if (status === "skipped") {
    return { kind: "missed", pct: null, basis: null };
  }
  if (status === "planned" && !match) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(args.scheduled_date);
    if (due < today) return { kind: "missed", pct: null, basis: null };
    return { kind: "pending", pct: null, basis: null };
  }
  if (!planned) {
    // Sin plan estructurado: si hay actividad la marcamos como ok genérico
    if (match) return { kind: "unplanned", pct: null, basis: null };
    return { kind: "pending", pct: null, basis: null };
  }

  const basis: "distance" | "duration" =
    planned.distance_m > 0 ? "distance" : "duration";
  const plannedVal =
    basis === "distance" ? planned.distance_m : planned.duration_s;
  const actualVal =
    basis === "distance"
      ? (match?.distance_m ?? null)
      : (match?.moving_time_s ?? null);

  if (actualVal == null || plannedVal <= 0) {
    return {
      kind: status === "completed" ? "unplanned" : "pending",
      pct: null,
      basis,
    };
  }

  const pct = (actualVal / plannedVal) * 100;
  let kind: ComplianceKind;
  if (pct >= 80 && pct <= 120) kind = "ok";
  else if ((pct >= 50 && pct < 80) || (pct > 120 && pct <= 150)) kind = "partial";
  else kind = "off";
  return { kind, pct, basis };
}

/**
 * Implementación ÚNICA de la lectura de asignaciones del atleta.
 *
 * Las dos variantes públicas (`fetchMyAssignments` y `fetchMyAssignmentsOrThrow`)
 * se apoyan aquí para que exista UNA sola copia del `.select()` con sus embeds
 * de PostgREST. El bug más caro de este proyecto fue justamente un embed
 * ambiguo (PGRST201) que tumbaba la consulta entera: con dos copias, arreglar
 * una y olvidar la gemela deja rota precisamente la variante que existe para
 * detectar errores.
 *
 * `strictActivities` es el ÚNICO punto donde las dos variantes difieren, y es
 * deliberado: la segunda query (actividades de Strava) no es crítica para
 * `fetchMyAssignments` — si falla, el atleta ve sus entrenos sin los
 * emparejamientos, que es mucho mejor que ver la agenda vacía. La variante
 * `OrThrow` sí lanza ahí, porque su contrato es "cualquier fallo de BD es
 * visible".
 */
async function loadAssignments(
  range: { from?: string; to?: string } | undefined,
  opts: { strictActivities: boolean },
): Promise<AthleteAssignment[]> {
  const supabase = await createClient();

  // Pairing is now persistent via strava_activities.matched_assignment_id (set
  // by the auto_match_activity_to_assignment trigger on INSERT/UPDATE). We
  // fetch assignments first and then only the activities linked to them — no
  // more date+discipline groupBy on the client side.
  let assignmentsQuery = supabase
    .from("workout_assignments")
    .select(
      `
        id, scheduled_date, scheduled_time, status, athlete_feedback,
        athlete_rpe, athlete_feeling, custom_description,
        workouts (
          description, structure,
          workout_blocks ( disciplines ( code ) )
        ),
        workout_sessions!workout_assignments_session_id_fkey (
          name,
          disciplines ( code )
        ),
        strength_session_items (
          ord, sets, reps, duration_s, pct_1rm, rest_s, principal, note,
          strength_exercises ( name, regimen, note )
        )
      `,
    )
    .order("scheduled_date", { ascending: true });

  if (range?.from) {
    assignmentsQuery = assignmentsQuery.gte("scheduled_date", range.from);
  }
  if (range?.to) {
    assignmentsQuery = assignmentsQuery.lte("scheduled_date", range.to);
  }

  const assignmentsRes = await assignmentsQuery;

  if (assignmentsRes.error) {
    throw new Error(assignmentsRes.error.message);
  }

  const rawAssignments = (assignmentsRes.data ?? []) as unknown as RawAssignment[];
  const assignmentIds = rawAssignments.map((a) => a.id);

  type Joined = StravaActivityLite & {
    matched_assignment_id: string | null;
  };

  let rawActivities: Joined[] = [];
  if (assignmentIds.length > 0) {
    // `athlete_id` es ESTRECHAMIENTO DE ÍNDICE, no guarda: RLS ya devuelve solo
    // las actividades del atleta. Sin él, `matched_assignment_id` (que no tiene
    // índice) obliga a recorrer la tabla entera; nombrando `athlete_id` entra
    // el índice `(athlete_id, start_date_local desc)` por su columna guía y el
    // `in(...)` se resuelve sobre las filas de este atleta y nada más.
    const athleteId = await currentAthleteIdOrNull();
    let activitiesQuery = supabase
      .from("strava_activities")
      .select(ACTIVITY_FIELDS)
      .in("matched_assignment_id", assignmentIds);
    if (athleteId) activitiesQuery = activitiesQuery.eq("athlete_id", athleteId);
    const activitiesRes = await activitiesQuery;
    if (activitiesRes.error) {
      // Ver la nota de `strictActivities` arriba: para la variante tolerante
      // este fallo NO aborta — se pierden los emparejamientos, no la agenda.
      if (opts.strictActivities) throw new Error(activitiesRes.error.message);
      console.error("[fetchMyAssignments] activities", activitiesRes.error);
    } else {
      rawActivities = (activitiesRes.data ?? []) as unknown as Joined[];
    }
  }

  // Bucket activities by their persistent FK to the assignment.
  const activitiesByAssignment = new Map<string, StravaActivityLite[]>();
  for (const r of rawActivities) {
    const assignmentId = r.matched_assignment_id;
    if (!assignmentId) continue;
    const lite: StravaActivityLite = {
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
      tss: r.tss ?? null,
    };
    const list = activitiesByAssignment.get(assignmentId) ?? [];
    list.push(lite);
    activitiesByAssignment.set(assignmentId, list);
  }

  return rawAssignments.map<AthleteAssignment>(
    (a) => {
      const discipline =
        asDiscipline(a.workouts?.workout_blocks?.disciplines?.code) ??
        asDiscipline(a.workout_sessions?.disciplines?.code);

      const strength = toStrengthItems(a.strength_session_items);

      // Una sesión con ejercicios de fuerza SÍ sabe lo que es. Antes caía al
      // fallback "Entreno" porque el gimnasio no tiene fila en `disciplines`
      // dentro de esta query (no viene por `workouts` ni por
      // `workout_sessions`), y el atleta veía una tarjeta anónima.
      const title =
        a.workout_sessions?.name ??
        (discipline
          ? discipline.charAt(0).toUpperCase() + discipline.slice(1)
          : strength.length > 0
            ? "Fuerza"
            : "Entreno");

      const description = a.workouts
        ? renderWorkout(a.workouts.structure, a.workouts.description, discipline)
        : (a.custom_description?.trim() ?? "");

      const structure = isValidStructure(a.workouts?.structure)
        ? (a.workouts!.structure as WorkoutStructure)
        : null;
      const planned = computePlannedTotals(structure);

      const matches = activitiesByAssignment.get(a.id) ?? [];

      const strava_matches = matches.map((m) => ({
        activity: m,
        verdict: computeVerdict({
          expectedStructure: structure,
          expectedDiscipline: discipline,
          actualDiscipline: sportToDiscipline(m.sport_type),
          // La agenda NO carga los buckets de zona (ver `ACTIVITY_FIELDS`): el
          // veredicto fino no se pinta en ninguna pantalla y el join que hacía
          // falta para calcularlo se pagaba por cada entreno de la ventana.
          // Sin ellos el veredicto sigue detectando la disciplina cruzada y,
          // si no, cae en «Registrado», que es la rama honesta que ya existía.
          hrZoneBuckets: null,
          actualMovingTime: m.moving_time_s ?? null,
        }),
      }));

      const primaryMatch = strava_matches[0]?.activity ?? null;
      const status =
        (a.status as AssignmentStatus | undefined) ?? "planned";
      const compliance = computeCompliance({
        status,
        scheduled_date: a.scheduled_date,
        planned,
        match: primaryMatch,
      });

      return {
        id: a.id,
        scheduled_date: a.scheduled_date,
        scheduled_time: a.scheduled_time,
        status,
        athlete_feedback: a.athlete_feedback,
        athlete_rpe: a.athlete_rpe,
        athlete_feeling: (a.athlete_feeling as AthleteFeeling | null) ?? null,
        title,
        discipline_code: discipline,
        description,
        structure,
        strength,
        planned,
        strava_matches,
        compliance,
      };
    },
  );
}

/**
 * Las asignaciones del atleta, tolerante a fallos: cualquier error de BD se
 * registra y se devuelve `[]`. Es lo que consumen las páginas, que prefieren
 * una agenda vacía a una pantalla de error.
 */
export async function fetchMyAssignments(
  range?: { from?: string; to?: string },
): Promise<AthleteAssignment[]> {
  try {
    return await loadAssignments(range, { strictActivities: false });
  } catch (e) {
    console.error("[fetchMyAssignments]", e);
    return [];
  }
}

/**
 * Igual que `fetchMyAssignments` pero LANZA ante cualquier fallo de BD, para
 * que un error deje de ser indistinguible de "no hay datos".
 */
export async function fetchMyAssignmentsOrThrow(
  range?: { from?: string; to?: string },
): Promise<AthleteAssignment[]> {
  return loadAssignments(range, { strictActivities: true });
}

/** Fila mínima de actividad que consume el resumen semanal. */
export interface ActivitySummaryRow {
  start_date_local: string;
  sport_type: string | null;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
}

/**
 * Las últimas 100 actividades del atleta. Implementación única: lanza si la
 * consulta falla, para que el error no se confunda con "no hay actividades".
 */
export async function fetchMyActivitiesForSummaryOrThrow(): Promise<
  ActivitySummaryRow[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "start_date_local, sport_type, distance_m, moving_time_s, total_elevation_gain",
    )
    .order("start_date_local", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data ?? [];
}

/**
 * Variante tolerante: cualquier fallo devuelve `[]`. No loguea — el silencio
 * es el comportamiento histórico de esta función y no se cambia aquí.
 */
export async function fetchMyActivitiesForSummary(): Promise<
  ActivitySummaryRow[]
> {
  try {
    return await fetchMyActivitiesForSummaryOrThrow();
  } catch {
    return [];
  }
}

export interface LogAssignmentParams {
  status?: AssignmentStatus | null;
  feedback?: string | null;
  rpe?: number | null;
  feeling?: AthleteFeeling | null;
}

/**
 * Fecha del PRIMER entreno programado a partir de `fromIso` (excluido), o
 * `null` si no hay ninguno por delante.
 *
 * Existe para que la pantalla vacía pueda decir la verdad. La agenda solo mira
 * ±7 días alrededor de hoy, así que un atleta cuyo plan arranca dentro de un
 * mes veía «Aún no tienes entrenos — cuando tu coach te asigne entrenos
 * aparecerán aquí»: le estábamos diciendo que su entrenador no había hecho
 * nada, cuando en realidad tenía el plan entero montado y solo faltaba que
 * llegara la fecha. Con esto se distingue «no hay plan» de «el plan empieza
 * el día X», que son dos situaciones muy distintas para quien lo lee.
 *
 * `null` tambien cuando la consulta falla — el llamador no puede distinguirlo
 * de «no hay nada», así que el error se registra aquí para que al menos quede
 * rastro en el servidor.
 */
export async function fetchNextScheduledDate(
  fromIso: string,
): Promise<string | null> {
  try {
    return await fetchNextScheduledDateOrThrow(fromIso);
  } catch (e) {
    console.error("[fetchNextScheduledDate]", e);
    return null;
  }
}

/**
 * Implementación única de lo anterior: lanza en vez de devolver `null` en caso
 * de error. `null` sigue siendo un resultado válido cuando no hay ningún
 * entreno programado por delante.
 */
export async function fetchNextScheduledDateOrThrow(
  fromIso: string,
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_assignments")
    .select("scheduled_date")
    .gt("scheduled_date", fromIso)
    .order("scheduled_date", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return data?.scheduled_date ?? null;
}

/**
 * Resultado de `logAssignment`. Unión discriminada como el resto de escrituras
 * del atleta (`SaveResult` en zonas, `GoalEventActionResult` en objetivos).
 *
 * `code` es el SQLSTATE que devuelve PostgREST — se propaga porque es lo que
 * permite distinguir "la RPC no existe" (PGRST202) de "esta asignación no es
 * tuya" (P0001, el `raise exception` de la propia función). El llamador lo
 * traduce a un mensaje para el atleta; aquí no se decide copy.
 */
export type LogAssignmentResult =
  | { ok: true }
  | { ok: false; error: string; code: string | null };

/**
 * Escribe estado/RPE/sensación/nota de una asignación vía la RPC
 * `athlete_log_assignment` (SECURITY DEFINER, única superficie de escritura
 * del atleta sobre `workout_assignments`).
 *
 * EL 0-FILAS SÍ SE DETECTA. La RPC (`supabase/migrations/
 * 20260530193219_athlete_rpe_feeling.sql`) no se limita a hacer el UPDATE:
 * termina con `if not found then raise exception 'asignacion no encontrada o
 * sin permiso'`. Es decir, si el `where ... and exists (…a.user_id =
 * auth.uid())` no casa ninguna fila, la función LANZA, PostgREST responde 400
 * y `error` llega no nulo aquí. Sin ese `if not found` el `returns void` sería
 * indistinguible del éxito y este resultado sería una mentira tipada — es la
 * misma trampa que ya nos costó un bug en el repo del coach (un UPDATE que RLS
 * reduce a 0 filas devuelve 204 y se contaba como escrito).
 */
export async function logAssignment(
  assignmentId: string,
  params: LogAssignmentParams,
): Promise<LogAssignmentResult> {
  if (!assignmentId) {
    return {
      ok: false,
      error: "falta el identificador de la asignación",
      code: null,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("athlete_log_assignment", {
    p_assignment_id: assignmentId,
    p_status: params.status ?? null,
    p_feedback: params.feedback ?? null,
    p_rpe: params.rpe ?? null,
    p_feeling: params.feeling ?? null,
  });
  if (error) {
    console.error("[logAssignment]", error);
    return {
      ok: false,
      error: error.message,
      code: error.code ?? null,
    };
  }
  return { ok: true };
}
