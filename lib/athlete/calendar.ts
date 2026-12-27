import "server-only";

import { cache } from "react";

import { todayIso } from "@/lib/athlete/agenda";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import { type DisciplineCode } from "@/lib/workouts/stringify";
import type { PlannedTotals } from "@/lib/workouts/totals";
import { cumplimientoDelPorcentaje } from "./cumplimiento";
import { esDeporteDeFuerza, sportToDiscipline } from "@/lib/actividades/discipline";
import { casarSueltasDelDia, hayDatoDelDia } from "@/lib/actividades/hecho-del-dia";
import { tramoConDatos } from "@/lib/actividades/hecho-del-dia-queries";
import { leerLibre, plannedConFila, tituloPorDeporte } from "@/lib/workouts/libre";
import {
  SELECT_DEL_TIPO_DEL_HUECO,
  domingoDeLaSemana,
  lunesDeLaSemana,
  rodajesLargosDeLaSemana,
  tipoSesionDeLaFila,
  type TipoDeEntreno,
} from "@/lib/workouts/tipo-de-entreno";
import { tipoDeEntreno } from "@/lib/workouts/tipo-leido";
import { leerActividades } from "@/lib/actividades/leer";
import { toStrengthItems, type RawStrengthItem, type StrengthItem } from "@/lib/athlete/strength";
import {
  estimatePlannedTss,
  type PhysiologyThresholds,
} from "@/lib/actividades/metrics";

export type CalendarAssignmentStatus = "planned" | "completed" | "skipped";
export type CalendarComplianceKind =
  | "ok"
  | "partial"
  | "off"
  | "missed"
  | "sin-dato"
  | "pending"
  /** Planificada y hecha, pero sin nada con lo que medirla (marcada a mano o sin cifras del reloj). */
  | "hecho"
  | "unplanned";

export interface CalendarActivity {
  /** Id canónico de la actividad (lib/actividades): de intervals.icu (`i…`) o de TrainingPeaks (`tp-…`). */
  id: string;
  name: string | null;
  sport_type: string | null;
  discipline_code: DisciplineCode | null;
  moving_time_s: number | null;
  distance_m: number | null;
}

export interface CalendarAssignment {
  id: string;
  status: CalendarAssignmentStatus;
  discipline_code: DisciplineCode | null;
  title: string;
  /** «Series», «Rodaje»… (`lib/workouts/tipo-de-entreno.ts`); `null` = no se puede decir. */
  tipo: TipoDeEntreno | null;
  structure: WorkoutStructure | null;
  planned: PlannedTotals | null;
  /** TSS estimado de lo prescrito (`estimatePlannedTss`); `null` = no se puede estimar. */
  planned_tss: number | null;
  primary_match: CalendarActivity | null;
  compliance: CalendarComplianceKind;
  compliance_pct: number | null;
  /** Hora prevista (`workout_assignments.scheduled_time`); ordena un encadenado bici → carrera. */
  scheduled_time?: string | null;
  /**
   * Los ejercicios de una sesión de fuerza (`strength_session_items`), para su
   * previsualización compacta en la fila (21-dic-2026). Vacío si no es fuerza.
   * Opcional: quien construye la ficha a mano (tests) no tiene por qué darlos.
   */
  strength?: StrengthItem[];
}

export interface CalendarDay {
  date: string;
  assignments: CalendarAssignment[];
  /** Actividades del día que no se emparejaron con ninguna asignación. */
  loose_activities: CalendarActivity[];
}

export interface CalendarMonth {
  year: number;
  month: number;
  firstDay: string;
  lastDay: string;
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

export function monthRange(
  year: number,
  month: number,
): { first: string; last: string } {
  const first = `${year}-${pad2(month)}-01`;
  const lastDate = new Date(Date.UTC(year, month, 0));
  const last = isoDay(lastDate);
  return { first, last };
}

export function buildMonthGrid(year: number, month: number): {
  rows: string[][];
  monthFirst: string;
  monthLast: string;
} {
  const { first, last } = monthRange(year, month);
  const firstDate = new Date(`${first}T00:00:00Z`);
  const dow = (firstDate.getUTCDay() + 6) % 7;
  const start = new Date(firstDate);
  start.setUTCDate(start.getUTCDate() - dow);

  const rows: string[][] = [];
  const cursor = new Date(start);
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
  scheduled_time?: string | null;
  status: string;
  custom_description: string | null;
  planned_duration_s: number | null;
  planned_distance_m: number | string | null;
  is_manual_override?: boolean | null;
  group_plan_slots?: { tipo_sesion: string | null } | null;
  workouts: {
    structure: unknown;
    description: string;
    workout_blocks: { disciplines: { code: string } | null } | null;
  } | null;
  workout_sessions: {
    name: string;
    disciplines: { code: string } | null;
  } | null;
  strength_session_items?: RawStrengthItem[] | null;
}


/**
 * `estimatePlannedTss` pide umbrales por compatibilidad pero no los usa (su
 * fórmula es relativa, IF^e por zona): no hace falta leerlos para el calendario.
 */
const SIN_UMBRALES: PhysiologyThresholds = {
  ftpWatts: null,
  thresholdHr: null,
  maxHr: null,
  thresholdPaceSPerKm: null,
  cssSwimSPer100m: null,
};

/** Exportada solo para su test. */
export function computeCompliance(
  status: CalendarAssignmentStatus,
  scheduled_date: string,
  planned: PlannedTotals | null,
  match: CalendarActivity | null,
  /** ¿Tenemos datos suyos de ese día? Sin ellos, pasado y sin actividad es «sin dato» (`hecho-del-dia.ts`). */
  hayDato?: boolean,
): { kind: CalendarComplianceKind; pct: number | null } {
  if (status === "skipped") return { kind: "missed", pct: null };
  if (status === "planned" && !match) {
    if (scheduled_date >= todayIso()) return { kind: "pending", pct: null };
    return { kind: hayDato === false ? "sin-dato" : "missed", pct: null };
  }
  if (!planned) {
    return { kind: match ? "hecho" : "pending", pct: null };
  }
  const basis = planned.distance_m > 0 ? "distance" : "duration";
  const plannedVal = basis === "distance" ? planned.distance_m : planned.duration_s;
  const actualVal =
    basis === "distance"
      ? (match?.distance_m ?? null)
      : (match?.moving_time_s ?? null);
  if (actualVal == null || plannedVal <= 0) {
    return {
      kind: status === "completed" ? "hecho" : "pending",
      pct: null,
    };
  }
  const pct = (actualVal / plannedVal) * 100;
  return { kind: cumplimientoDelPorcentaje(pct), pct };
}

/**
 * El mes del calendario, tolerante a fallos.
 *
 * Envuelve `fetchCalendarMonthOrThrow` — que es la implementación ÚNICA, con
 * una sola copia de cada `.select()` con sus embeds de PostgREST. Ante un fallo
 * devuelve un `CalendarMonth` VÁLIDO pero vacío: `weekTotals` y la página
 * iteran `days` sin comprobar nada, así que la estructura tiene que estar bien
 * formada aunque no haya datos.
 */
export async function fetchCalendarMonth(
  year: number,
  month: number,
): Promise<CalendarMonth> {
  const { first, last } = monthRange(year, month);
  try {
    return await fetchCalendarMonthOrThrow(year, month);
  } catch (e) {
    console.error("[fetchCalendarMonth]", e);
    return {
      year,
      month,
      firstDay: first,
      lastDay: last,
      days: new Map<string, CalendarDay>(),
    };
  }
}

/**
 * El tramo con datos del atleta (`tramoConDatos`: cuatro lecturas de una fila),
 * UNA vez por petición. «Hoy» lo necesitaba tres veces —sus dos semanas, la
 * semana del panel y los próximos días— y Día y Tiempo otra más (14-nov-2026,
 * carga). Lo usan esta lectura y `lib/athlete/queries.ts`.
 */
export const tramoConDatosDeLaPeticion = cache(async (athleteId: string) =>
  tramoConDatos(await createClient(), athleteId),
);

/**
 * Implementación ÚNICA del mes del calendario: lanza si alguna de las dos
 * queries de BD falla, en vez de continuar silenciosamente con datos vacíos.
 * `fetchCalendarMonth` la envuelve para la variante tolerante.
 */
export async function fetchCalendarMonthOrThrow(
  year: number,
  month: number,
  /**
   * Rango que se lee, si no es el mes a secas. La vista de semanas pasa el de
   * sus semanas ENTERAS (del lunes de la primera al domingo de la última): sin
   * él, una semana a caballo entre dos meses sumaría solo la mitad.
   */
  rango?: { first: string; last: string },
): Promise<CalendarMonth> {
  const supabase = await createClient();
  const { first, last } = rango ?? monthRange(year, month);

  // ESTRECHAMIENTO DE ÍNDICE, NO GUARDA DE SEGURIDAD. El aislamiento ya lo pone
  // RLS, y sin este filtro la consulta devuelve exactamente las mismas filas.
  // Lo que cambia es el PLAN: las tablas de actividades se indexan por
  // `(athlete_id, start_date_local desc)` y un rango sobre `start_date_local` a secas no
  // puede usarlo — se queda en recorrido completo, con la policy evaluándose
  // fila a fila sobre TODAS las actividades de TODOS los atletas del mes.
  // Nombrando `athlete_id` el índice compuesto entra por su columna guía.
  //
  // `getCurrentAthlete()` va memoizado con `React.cache`: el layout del grupo
  // (app) ya lo ha resuelto en este mismo request, así que no añade viaje. Y es
  // OPCIONAL a propósito: si no se puede resolver (sin sesión, cliente sin
  // `auth`), se omite el filtro y la consulta queda EXACTAMENTE como estaba —
  // RLS sigue siendo quien decide qué filas se ven.
  const athleteId = await currentAthleteIdOrNull();

  const assignmentsQuery = supabase
    .from("workout_assignments")
    .select(
      `id, scheduled_date, scheduled_time, status, custom_description, planned_duration_s, planned_distance_m,
         ${SELECT_DEL_TIPO_DEL_HUECO},
         workouts ( structure, description, workout_blocks ( disciplines ( code ) ) ),
         workout_sessions!workout_assignments_session_id_fkey ( name, disciplines ( code ) ),
         strength_session_items (
           id, exercise_id, ord, sets, reps, duration_s, pct_1rm, rest_s, principal, note,
           strength_exercises ( name, regimen, note )
         )`,
    )
    // Semanas ENTERAS, aunque el rango sea un mes: el «Rodaje largo» es el más
    // largo de su semana (`rodajesLargosDeLaSemana`) y una semana a caballo
    // entre dos meses tiene que verse entera. Lo de fuera del rango solo sirve
    // para eso: no se pinta ni se suma.
    .gte("scheduled_date", lunesDeLaSemana(first))
    .lte("scheduled_date", domingoDeLaSemana(last));

  // Las ACTIVIDADES del mes, de cualquier fuente (intervals.icu o TrainingPeaks), ya
  // fundidas: la misma sesión por las dos vías sale una vez. Sin atleta
  // resuelto no hay a quién leer: mes sin actividades (RLS tampoco daría nada).
  const actividadesPromise = athleteId
    ? leerActividades(supabase, {
        athleteIds: [athleteId],
        desde: first,
        hasta: last,
      })
    : Promise.resolve({ ok: true as const, actividades: [] });

  // De qué días tenemos datos suyos (primera y última actividad, cualquier fuente).
  const tramoPromise = athleteId ? tramoConDatosDeLaPeticion(athleteId) : Promise.resolve(null);

  const [aRes, sRes, tramo] = await Promise.all([assignmentsQuery, actividadesPromise, tramoPromise]);

  if (aRes.error) throw new Error(aRes.error.message);
  if (!sRes.ok) throw new Error(sRes.error);

  const activitiesByAssignment = new Map<string, CalendarActivity[]>();
  const looseByDate = new Map<string, CalendarActivity[]>();
  const descasadas = new Set<string>();
  const inicioDe = new Map<string, string>();
  for (const a of [...sRes.actividades].reverse()) {
    inicioDe.set(a.id, a.start_date_local);
    const lite: CalendarActivity = {
      id: a.id,
      name: a.name,
      sport_type: a.sport_type,
      discipline_code: sportToDiscipline(a.sport_type),
      moving_time_s: a.moving_time_s,
      distance_m: a.distance_m,
    };
    if (a.matched_assignment_id) {
      const list = activitiesByAssignment.get(a.matched_assignment_id) ?? [];
      list.push(lite);
      activitiesByAssignment.set(a.matched_assignment_id, list);
    } else {
      // Una descasada a mano (`manual_pair` sin sesión) se pinta suelta y no se casa sola.
      if (a.manual_pair) descasadas.add(a.id);
      const date = a.start_date_local.slice(0, 10);
      const list = looseByDate.get(date) ?? [];
      list.push(lite);
      looseByDate.set(date, list);
    }
  }

  const days = new Map<string, CalendarDay>();
  function dayOf(date: string): CalendarDay {
    let cell = days.get(date);
    if (!cell) {
      cell = { date, assignments: [], loose_activities: [] };
      days.set(date, cell);
    }
    return cell;
  }

  // Lo hecho que la base no empareja (TrainingPeaks): mismo día y deporte, como en Hoy.
  const deLaSemanaEntera = (aRes.data ?? []) as unknown as RawAssignment[];
  const crudas = deLaSemanaEntera.filter((r) => r.scheduled_date >= first && r.scheduled_date <= last);
  const deporteDe = (raw: RawAssignment) => {
    const libre = !raw.workouts && !raw.workout_sessions ? leerLibre(raw) : null;
    return {
      libre,
      discipline:
        asDiscipline(raw.workouts?.workout_blocks?.disciplines?.code) ??
        asDiscipline(raw.workout_sessions?.disciplines?.code) ??
        libre?.discipline ??
        null,
      // Con ejercicios también es fuerza, como en Hoy (`queries.ts`): si no, su
      // actividad salía suelta aquí y casada allí.
      esFuerza: libre?.esFuerza === true || (raw.strength_session_items?.length ?? 0) > 0,
    };
  };
  const sueltas = [...looseByDate.entries()].flatMap(([fecha, lista]) => lista.map((x) => ({ fecha, x })));
  const casadas = casarSueltasDelDia(
    crudas
      .filter((r) => r.status !== "skipped" && !activitiesByAssignment.has(r.id))
      .map((r) => ({
        id: r.id,
        fecha: r.scheduled_date,
        disciplina: deporteDe(r).discipline,
        esFuerza: deporteDe(r).esFuerza,
        duracionS: r.planned_duration_s,
      })),
    sueltas.map(({ fecha, x }) => ({
      id: x.id,
      fecha,
      disciplina: x.discipline_code,
      esFuerza: esDeporteDeFuerza(x.sport_type),
      duracionS: x.moving_time_s,
      inicio: inicioDe.get(x.id) ?? null,
      manual: descasadas.has(x.id),
    })),
  );
  for (const [asignacion, actividadId] of casadas) {
    const s = sueltas.find(({ x }) => x.id === actividadId);
    if (!s) continue;
    activitiesByAssignment.set(asignacion, [s.x]);
    looseByDate.set(s.fecha, (looseByDate.get(s.fecha) ?? []).filter((x) => x.id !== actividadId));
  }

  // El tipo de cada sesión de las semanas enteras, y luego cuál es el rodaje
  // largo de cada semana (el más largo de su disciplina), que solo se ve así.
  const estructuraDe = (raw: RawAssignment) =>
    isValidStructure(raw.workouts?.structure) ? (raw.workouts!.structure as WorkoutStructure) : null;
  const tipos = new Map<string, TipoDeEntreno | null>();
  const paraElLargo = deLaSemanaEntera.map((raw) => {
    const { libre, discipline, esFuerza } = deporteDe(raw);
    const structure = estructuraDe(raw);
    const tipo = tipoDeEntreno({
      disciplina: discipline,
      esFuerza,
      tipoSesion: tipoSesionDeLaFila(raw),
      structure,
      texto: libre ? libre.description : (raw.workouts?.description ?? null),
      cabecera: libre?.title ?? null,
      duracionPlanS: raw.planned_duration_s,
    });
    tipos.set(raw.id, tipo);
    const planned = plannedConFila(structure, raw);
    return { fecha: raw.scheduled_date, disciplina: discipline, tipo, duracionS: planned?.duration_s ?? raw.planned_duration_s };
  });
  for (const i of rodajesLargosDeLaSemana(paraElLargo)) tipos.set(deLaSemanaEntera[i]!.id, "Rodaje largo");

  for (const raw of crudas) {
    // Un «Libre» (sin entreno ni sesión): como en Hoy, `lib/workouts/libre.ts`.
    const { libre, discipline } = deporteDe(raw);
    const title =
      raw.workout_sessions?.name ?? libre?.title ?? tituloPorDeporte(discipline);
    const status =
      (raw.status as CalendarAssignmentStatus | undefined) ?? "planned";
    const structure = estructuraDe(raw);
    const planned = plannedConFila(structure, raw);
    const planned_tss = estimatePlannedTss(structure, discipline, SIN_UMBRALES);
    const tipo = tipos.get(raw.id) ?? null;

    const matched = activitiesByAssignment.get(raw.id) ?? [];
    const primary_match = matched[0] ?? null;

    const compl = computeCompliance(
      status,
      raw.scheduled_date,
      planned,
      primary_match,
      tramo === undefined ? undefined : hayDatoDelDia(raw.scheduled_date, tramo),
    );

    dayOf(raw.scheduled_date).assignments.push({
      id: raw.id,
      status,
      discipline_code: discipline,
      title,
      tipo,
      structure,
      planned,
      planned_tss,
      primary_match,
      compliance: compl.kind,
      compliance_pct: compl.pct,
      scheduled_time: raw.scheduled_time ?? null,
      // Los ejercicios vienen en la MISMA lectura (embed de PostgREST), no uno
      // por sesión: la fila de fuerza enseña su previsualización compacta.
      strength: toStrengthItems(raw.strength_session_items),
    });
  }

  for (const [date, list] of looseByDate) {
    for (const a of list) dayOf(date).loose_activities.push(a);
  }

  return { year, month, firstDay: first, lastDay: last, days };
}

/* -------------------------------------------------------------------------- */
/* Totales agregados por semana / dia                                          */
/* -------------------------------------------------------------------------- */

export interface WeekTotals {
  planned_count: number;
  completed_count: number;
  planned_duration_s: number;
  done_duration_s: number;
  planned_distance_m: number;
  done_distance_m: number;
}

export function weekTotals(
  dates: string[],
  data: CalendarMonth,
): WeekTotals {
  const t: WeekTotals = {
    planned_count: 0,
    completed_count: 0,
    planned_duration_s: 0,
    done_duration_s: 0,
    planned_distance_m: 0,
    done_distance_m: 0,
  };
  for (const date of dates) {
    const cell = data.days.get(date);
    if (!cell) continue;
    for (const a of cell.assignments) {
      t.planned_count++;
      if (a.status === "completed") t.completed_count++;
      if (a.planned?.duration_s) t.planned_duration_s += a.planned.duration_s;
      if (a.planned?.distance_m) t.planned_distance_m += a.planned.distance_m;
      if (a.primary_match?.moving_time_s)
        t.done_duration_s += a.primary_match.moving_time_s;
      if (a.primary_match?.distance_m)
        t.done_distance_m += a.primary_match.distance_m;
      // Marcada como hecha sin datos del reloj: cuenta lo planificado (N-01), como en
      // `resumenDeLaSemana` (`semana-del-calendario.ts`).
      if (!a.primary_match && a.status === "completed") {
        if (a.planned?.duration_s) t.done_duration_s += a.planned.duration_s;
        if (a.planned?.distance_m) t.done_distance_m += a.planned.distance_m;
      }
    }
    for (const act of cell.loose_activities) {
      if (act.moving_time_s) t.done_duration_s += act.moving_time_s;
      if (act.distance_m) t.done_distance_m += act.distance_m;
    }
  }
  return t;
}
