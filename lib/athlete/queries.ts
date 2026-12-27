import "server-only";

import { cache } from "react";

import { todayIso } from "@/lib/athlete/agenda";
import { sensacionValida, type AthleteFeeling } from "@/lib/athlete/sensacion";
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
import type { PlannedTotals } from "@/lib/workouts/totals";
import { esDeporteDeFuerza, sportToDiscipline } from "@/lib/actividades/discipline";
import { casarSueltasDelDia, estadoDelHecho, hayDatoDelDia, type TramoConDatos } from "@/lib/actividades/hecho-del-dia";
import { tramoConDatosDeLaPeticion } from "@/lib/athlete/calendar";
import { tramoDeLaVentana } from "@/lib/athlete/lo-hecho";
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
import {
  bloquesDeEstructura,
  entrenoPorBloques,
  type EntrenoPorBloques,
} from "@/lib/workouts/entreno-por-bloques";
import {
  toStrengthItems,
  type RawStrengthItem,
  type StrengthItem,
} from "@/lib/athlete/strength";
import { computeVerdict, type Verdict } from "@/lib/actividades/match";
import type { Actividad } from "@/lib/actividades/fusion";
import type { Fuente } from "@/lib/actividades/reglas";
import { leerActividades } from "@/lib/actividades/leer";

export type AssignmentStatus = "planned" | "completed" | "skipped";
export type { AthleteFeeling } from "@/lib/athlete/sensacion";

/**
 * Una actividad (de intervals.icu o de TrainingPeaks, ya fundidas: `lib/actividades`)
 * reducida a lo que pinta la agenda.
 */
export interface ActividadLite {
  /** Id canónico: el de intervals.icu (`i…`) o el de TrainingPeaks (`tp-…`). */
  id: string;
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
  /**
   * Tiene día pero no hora (solo TrainingPeaks): `start_date_local` es la
   * medianoche del día y quien pinte horas no debe pintarla.
   */
  sin_hora: boolean;
  /** TSS de la actividad (lib/actividades): el NUESTRO; nunca la carga de intervals.icu (28-oct-2026). */
  tss: number | null;
  /** De qué fuentes llega (indicador discreto de origen). */
  fuentes: Fuente[];
  /** Plataforma de origen según intervals.icu (GARMIN_CONNECT…), o TRAININGPEAKS. */
  origen: string | null;
}

/** La actividad fundida, reducida a lo que pinta la agenda. */
export function aActividadLite(a: Actividad): ActividadLite {
  return {
    id: a.id,
    name: a.name,
    sport_type: a.sport_type,
    start_date_local: a.start_date_local,
    distance_m: a.distance_m,
    moving_time_s: a.moving_time_s,
    total_elevation_gain: a.total_elevation_gain,
    average_speed_ms: a.average_speed_ms,
    average_heartrate: a.average_heartrate,
    max_heartrate: a.max_heartrate,
    average_watts: a.average_watts,
    max_watts: a.max_watts,
    calories: a.calories,
    has_heartrate: a.has_heartrate,
    sin_hora: a.sin_hora,
    tss: a.tss,
    fuentes: a.fuentes,
    origen: a.origen,
  };
}

export type ComplianceKind =
  | "ok"
  | "partial"
  | "off"
  | "missed"
  /** Pasó, no hay actividad y tampoco tenemos datos suyos de ese día: no se sabe (`hecho-del-dia.ts`). */
  | "sin-dato"
  | "pending"
  /** Planificada y hecha, pero sin nada con lo que medirla (marcada a mano o sin cifras del reloj). */
  | "hecho"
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
  /** «Series», «Rodaje»… (`lib/workouts/tipo-de-entreno.ts`); `null` = no se puede decir. */
  tipo: TipoDeEntreno | null;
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
  /**
   * El entreno POR BLOQUES (una fila por serie, `lib/workouts/entreno-por-bloques.ts`):
   * el del catálogo desde su estructura, el «Libre» leyendo su texto. null =
   * nada que maquetar (fuerza, sesión, texto sin leer): se enseña `description`.
   */
  bloques: EntrenoPorBloques | null;
  planned: PlannedTotals | null;
  /** `workout_assignments.planned_tss`; `null` = sin TSS planificado. */
  planned_tss: number | null;
  /**
   * Marcada hecha y SIN actividad (ni emparejada ni casada por día y deporte):
   * el caso (b) de `estadoDelHecho` (`lib/actividades/hecho-del-dia.ts`). Cuenta
   * como hecha con lo planificado, y la sesión dice «Sin datos del reloj».
   */
  sin_datos_del_reloj: boolean;
  actividades_emparejadas: Array<{
    activity: ActividadLite;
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
  planned_duration_s: number | null;
  planned_distance_m: number | string | null;
  planned_tss: number | string | null;
  is_manual_override?: boolean | null;
  group_plan_slots?: { tipo_sesion: string | null } | null;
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

/*
 * La agenda NO pide el detalle de zonas de las actividades (antes era un embed
 * del detalle con `hr_zone_buckets`): su único consumidor era
 * `computeVerdict` → `actividades_emparejadas[].verdict`, y ese veredicto no lo
 * pinta ninguna pantalla de la lista (`VerdictBadge` no lo importa nadie en
 * `app/` ni `components/`). `computeVerdict` sigue detectando sin buckets el
 * caso que sí importa (disciplina distinta) y cae en su rama honesta,
 * «Registrado — falta detalle de zonas para juzgar». Si algún día se pinta el
 * veredicto, que sea en el DETALLE de la actividad, que ya carga sus zonas.
 */

/**
 * Calcula compliance comparando la actividad principal con los totales planeados.
 * Tolerancia ±20% verde, ±50% amarillo, fuera de ±50% naranja.
 */
function computeCompliance(args: {
  status: AssignmentStatus;
  scheduled_date: string;
  planned: PlannedTotals | null;
  match: ActividadLite | null;
  /** ¿Tenemos datos de ese día? Sin ellos, una sesión pasada sin actividad es «sin dato», no «no realizado». */
  hayDato?: boolean;
}): ComplianceState {
  const { status, planned, match } = args;

  if (status === "skipped") {
    return { kind: "missed", pct: null, basis: null };
  }
  if (status === "planned" && !match) {
    if (args.scheduled_date < todayIso()) {
      return { kind: args.hayDato === false ? "sin-dato" : "missed", pct: null, basis: null };
    }
    return { kind: "pending", pct: null, basis: null };
  }
  if (!planned) {
    // Sin plan estructurado con el que medirla: si hay actividad, está hecha.
    if (match) return { kind: "hecho", pct: null, basis: null };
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
      kind: status === "completed" ? "hecho" : "pending",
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
 * deliberado: la segunda query (actividades) no es crítica para
 * `fetchMyAssignments` — si falla, el atleta ve sus entrenos sin los
 * emparejamientos, que es mucho mejor que ver la agenda vacía. La variante
 * `OrThrow` sí lanza ahí, porque su contrato es "cualquier fallo de BD es
 * visible".
 *
 * `sinActividades` se salta esa segunda lectura (7 consultas): el veredicto, el
 * cumplimiento y «sin datos del reloj» salen entonces SIN saber qué se hizo, así
 * que solo lo usa quien no los devuelve (`fetchMyAssignmentsSinActividades`).
 */
async function loadAssignments(
  range: { from?: string; to?: string } | undefined,
  opts: { strictActivities: boolean; sinActividades?: boolean },
): Promise<AthleteAssignment[]> {
  const { deLaSemanaEntera, rawAssignments } = await asignacionesDelRango(range);
  const assignmentIds = rawAssignments.map((a) => a.id);

  // Las ACTIVIDADES emparejadas con esas asignaciones, de cualquier fuente
  // (intervals.icu y TrainingPeaks, fundidas: la misma sesión sale una vez).
  const activitiesByAssignment = new Map<string, ActividadLite[]>();
  /** Actividades del rango SIN emparejar en la base (TrainingPeaks no se empareja): `hecho-del-dia.ts`. */
  let sueltas: ActividadLite[] = [];
  /** De qué días tenemos datos suyos (primera y última actividad); `undefined` = no se ha podido leer. */
  let tramo: TramoConDatos | null | undefined;
  if (assignmentIds.length > 0 && !opts.sinActividades) {
    const athleteId = await currentAthleteIdOrNull();
    if (athleteId) {
      const supabase = await createClient();
      // Las tres lecturas a la vez (14-nov-2026, carga): lo emparejado no
      // depende de las sueltas ni del tramo, y antes iba DESPUÉS, en serie.
      const delRangoYTramo =
        range?.from && range?.to
          ? Promise.all([
              leerActividades(supabase, { athleteIds: [athleteId], desde: range.from, hasta: range.to }),
              tramoConDatosDeLaPeticion(athleteId),
            ])
          : null;
      const [lectura, rangoYTramo] = await Promise.all([
        leerActividades(supabase, {
          athleteIds: [athleteId],
          asignaciones: assignmentIds,
        }),
        delRangoYTramo,
      ]);
      if (rangoYTramo) {
        const [delRango, t] = rangoYTramo;
        tramo = t;
        // No crítico: sin esto se ve lo emparejado en la base, como antes.
        // Una descasada a mano (`manual_pair` sin sesión) no se casa sola.
        if (delRango.ok)
          sueltas = delRango.actividades.filter((x) => !x.matched_assignment_id && !x.manual_pair).map(aActividadLite);
        else console.error("[fetchMyAssignments] sueltas", delRango.error);
      }
      if (!lectura.ok) {
        // Ver la nota de `strictActivities` arriba: para la variante tolerante
        // este fallo NO aborta — se pierden los emparejamientos, no la agenda.
        if (opts.strictActivities) throw new Error(lectura.error);
        console.error("[fetchMyAssignments] activities", lectura.error);
      } else {
        for (const a of [...lectura.actividades].reverse()) {
          const assignmentId = a.matched_assignment_id;
          if (!assignmentId) continue;
          const list = activitiesByAssignment.get(assignmentId) ?? [];
          list.push(aActividadLite(a));
          activitiesByAssignment.set(assignmentId, list);
        }
      }
    }
  }

  return montarAsignaciones({ deLaSemanaEntera, rawAssignments, activitiesByAssignment, sueltas, tramo }).asignaciones;
}

/**
 * LA LECTURA de las asignaciones, con sus semanas ENTERAS: el «Rodaje largo»
 * es el más largo de su semana (`rodajesLargosDeLaSemana`), y el día suelto o
 * Hoy tienen que verla entera para decirlo. Lo de fuera del rango solo sirve
 * para eso.
 *
 * UNA vez por petición y ventana (`React.cache`, 27-dic-2026): «Hoy» y la
 * barra lateral piden las mismas dos semanas en la misma carga, y antes iban
 * dos veces a la base. Las claves son textos, que es como compara `cache`.
 */
const leerFilasDeAsignaciones = cache(async (lunes: string | null, domingo: string | null) => {
  const supabase = await createClient();

  // El emparejado es persistente: `matched_assignment_id` de cada fuente, que
  // pone la base (auto_match_activity_to_assignment / auto_match_intervals_activity).
  let assignmentsQuery = supabase
    .from("workout_assignments")
    .select(
      `
        id, scheduled_date, scheduled_time, status, athlete_feedback,
        athlete_rpe, athlete_feeling, custom_description,
        planned_duration_s, planned_distance_m, planned_tss,
        ${SELECT_DEL_TIPO_DEL_HUECO},
        workouts (
          description, structure,
          workout_blocks ( disciplines ( code ) )
        ),
        workout_sessions!workout_assignments_session_id_fkey (
          name,
          disciplines ( code )
        ),
        strength_session_items (
          id, exercise_id, ord, sets, reps, duration_s, pct_1rm, rest_s, principal, note,
          strength_exercises ( name, regimen, note, code, media_url )
        )
      `,
    )
    .order("scheduled_date", { ascending: true });

  if (lunes) assignmentsQuery = assignmentsQuery.gte("scheduled_date", lunes);
  if (domingo) assignmentsQuery = assignmentsQuery.lte("scheduled_date", domingo);

  const { data, error } = await assignmentsQuery;
  // El fallo se devuelve, no se lanza: lo guarda la caché de la petición y cada
  // quien decide qué hace con él.
  return error ? { ok: false as const, error: error.message } : { ok: true as const, filas: (data ?? []) as unknown as RawAssignment[] };
});

async function asignacionesDelRango(range: { from?: string; to?: string } | undefined) {
  const lectura = await leerFilasDeAsignaciones(
    range?.from ? lunesDeLaSemana(range.from) : null,
    range?.to ? domingoDeLaSemana(range.to) : null,
  );
  if (!lectura.ok) throw new Error(lectura.error);
  const deLaSemanaEntera = lectura.filas;
  const rawAssignments = deLaSemanaEntera.filter(
    (a) => (!range?.from || a.scheduled_date >= range.from) && (!range?.to || a.scheduled_date <= range.to),
  );
  return { deLaSemanaEntera, rawAssignments };
}

/**
 * De las filas y las actividades, las asignaciones de la app. PURA: cada
 * lector (`loadAssignments`, `fetchVentanaOrThrow`) trae lo suyo a su manera y
 * el emparejado, el título, el tipo y el cumplimiento se deciden aquí, una vez.
 * `sinCasar`: las sueltas que tampoco son de ninguna sesión de ese día.
 */
function montarAsignaciones({
  deLaSemanaEntera,
  rawAssignments,
  activitiesByAssignment,
  sueltas,
  tramo,
}: {
  deLaSemanaEntera: RawAssignment[];
  rawAssignments: RawAssignment[];
  activitiesByAssignment: Map<string, ActividadLite[]>;
  sueltas: ActividadLite[];
  tramo: TramoConDatos | null | undefined;
}): { asignaciones: AthleteAssignment[]; sinCasar: ActividadLite[] } {
  // Lo hecho por una fuente que la base no empareja: misma fecha y deporte.
  const deporteDe = (a: RawAssignment) => {
    const libre = !a.workouts && !a.workout_sessions ? leerLibre(a) : null;
    const discipline =
      asDiscipline(a.workouts?.workout_blocks?.disciplines?.code) ??
      asDiscipline(a.workout_sessions?.disciplines?.code) ??
      libre?.discipline ??
      null;
    const esFuerza = libre?.esFuerza === true || (a.strength_session_items?.length ?? 0) > 0;
    return { libre, discipline, esFuerza };
  };
  const casadas = casarSueltasDelDia(
    rawAssignments
      .filter((a) => a.status !== "skipped" && !activitiesByAssignment.has(a.id))
      .map((a) => ({
        id: a.id,
        fecha: a.scheduled_date,
        disciplina: deporteDe(a).discipline,
        esFuerza: deporteDe(a).esFuerza,
        duracionS: a.planned_duration_s,
      })),
    sueltas.map((x) => ({
      id: x.id,
      fecha: x.start_date_local.slice(0, 10),
      disciplina: sportToDiscipline(x.sport_type),
      esFuerza: esDeporteDeFuerza(x.sport_type),
      duracionS: x.moving_time_s,
      inicio: x.start_date_local,
    })),
  );
  const deUnaSesion = new Set<string>();
  for (const [asignacion, actividad] of casadas) {
    const lite = sueltas.find((x) => x.id === actividad);
    if (!lite) continue;
    activitiesByAssignment.set(asignacion, [lite]);
    deUnaSesion.add(actividad);
  }

  // El tipo de cada sesión de las semanas enteras, y cuál es el rodaje largo
  // de cada semana: el más largo de su disciplina, que solo se ve así.
  const estructuraDe = (a: RawAssignment) =>
    isValidStructure(a.workouts?.structure) ? (a.workouts!.structure as WorkoutStructure) : null;
  const tipos = new Map<string, TipoDeEntreno | null>();
  const paraElLargo = deLaSemanaEntera.map((a) => {
    const { libre, discipline, esFuerza } = deporteDe(a);
    const structure = estructuraDe(a);
    const tipo = tipoDeEntreno({
      disciplina: discipline,
      esFuerza,
      tipoSesion: tipoSesionDeLaFila(a),
      structure,
      texto: libre ? libre.description : (a.workouts?.description ?? null),
      cabecera: libre?.title ?? null,
      duracionPlanS: a.planned_duration_s,
    });
    tipos.set(a.id, tipo);
    const planned = plannedConFila(structure, a);
    return { fecha: a.scheduled_date, disciplina: discipline, tipo, duracionS: planned?.duration_s ?? a.planned_duration_s };
  });
  for (const i of rodajesLargosDeLaSemana(paraElLargo)) tipos.set(deLaSemanaEntera[i]!.id, "Rodaje largo");

  const asignaciones = rawAssignments.map<AthleteAssignment>(
    (a) => {
      // Un «Libre» (sin entreno ni sesión): su deporte, su título y su
      // duración/distancia salen de su texto y de su fila (`lib/workouts/libre.ts`).
      const { libre, discipline, esFuerza } = deporteDe(a);

      const strength = toStrengthItems(a.strength_session_items);

      // Una sesión con ejercicios de fuerza SÍ sabe lo que es. Antes caía al
      // fallback "Entreno" porque el gimnasio no tiene fila en `disciplines`
      // dentro de esta query (no viene por `workouts` ni por
      // `workout_sessions`), y el atleta veía una tarjeta anónima.
      const title =
        a.workout_sessions?.name ??
        libre?.title ??
        tituloPorDeporte(discipline, strength.length > 0);

      const description = a.workouts
        ? renderWorkout(a.workouts.structure, a.workouts.description, discipline)
        : libre
          ? libre.description
          : (a.custom_description?.trim() ?? "");

      const structure = isValidStructure(a.workouts?.structure)
        ? (a.workouts!.structure as WorkoutStructure)
        : null;
      const planned = plannedConFila(structure, a);
      const bloques = !discipline
        ? null
        : structure
          ? bloquesDeEstructura(structure, discipline)
          : libre
            ? entrenoPorBloques(libre.description, discipline)
            : null;

      const tipo = tipos.get(a.id) ?? null;

      const matches = activitiesByAssignment.get(a.id) ?? [];

      const actividades_emparejadas = matches.map((m) => ({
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

      const primaryMatch = actividades_emparejadas[0]?.activity ?? null;
      const status =
        (a.status as AssignmentStatus | undefined) ?? "planned";
      const compliance = computeCompliance({
        status,
        scheduled_date: a.scheduled_date,
        planned,
        match: primaryMatch,
        hayDato: tramo === undefined ? undefined : hayDatoDelDia(a.scheduled_date, tramo),
      });

      return {
        id: a.id,
        scheduled_date: a.scheduled_date,
        scheduled_time: a.scheduled_time,
        status,
        athlete_feedback: a.athlete_feedback,
        athlete_rpe: a.athlete_rpe,
        athlete_feeling: sensacionValida(a.athlete_feeling),
        title,
        tipo,
        discipline_code: discipline,
        description,
        structure,
        strength,
        bloques,
        planned,
        planned_tss: a.planned_tss == null || !Number.isFinite(Number(a.planned_tss)) ? null : Number(a.planned_tss),
        sin_datos_del_reloj: estadoDelHecho(status, matches.length > 0) === "marcado-sin-datos",
        actividades_emparejadas,
        compliance,
      };
    },
  );
  return { asignaciones, sinCasar: sueltas.filter((x) => !deUnaSesion.has(x.id)) };
}

/* ------------------------------------------------------------------ */
/* La ventana de «Hoy» y de la semana                                  */
/* ------------------------------------------------------------------ */

export interface VentanaDelAtleta {
  asignaciones: AthleteAssignment[];
  /** Todas las actividades leídas (desde `actividadesDesde`), por hora; `null` = no se pudieron leer. */
  actividades: ActividadLite[] | null;
  /** Las que no son de ninguna sesión, ni en la base ni por día y deporte. */
  sueltas: ActividadLite[];
  /** De qué días hay datos suyos; `undefined` = no se ha podido leer. */
  tramo: TramoConDatos | null | undefined;
}

/**
 * Las sesiones de `from` a `to` y las actividades desde `actividadesDesde`, a
 * la vez y con las menos lecturas posibles (27-dic-2026): una de asignaciones
 * y las dos del rango de actividades (intervals.icu y TrainingPeaks). Lo que
 * `loadAssignments` pide aparte sale de ese mismo rango:
 *   · las emparejadas en la base (`matched_assignment_id`). Emparejar a mano
 *     llega a tres días de la sesión: el rango tiene que pasarse esos tres por
 *     detrás (`actividadesHasta`) si `to` ya ha pasado;
 *   · el tramo con datos (`tramoDeLaVentana`). Solo si el rango no basta para
 *     saberlo van las cuatro lecturas de `tramoConDatosDeLaPeticion`.
 *
 * LANZA solo si fallan las ASIGNACIONES. Si fallan las actividades, el plan
 * llega sin lo hecho y `actividades` es `null`: quien pinta lo dice, porque «no
 * se ha podido leer» no es «no has entrenado».
 */
export async function fetchVentanaOrThrow({
  athleteId,
  from,
  to,
  actividadesDesde,
  actividadesHasta = to,
}: {
  athleteId: string;
  from: string;
  to: string;
  actividadesDesde: string;
  actividadesHasta?: string;
}): Promise<VentanaDelAtleta> {
  const supabase = await createClient();
  const [{ deLaSemanaEntera, rawAssignments }, lectura] = await Promise.all([
    asignacionesDelRango({ from, to }),
    leerActividades(supabase, { athleteIds: [athleteId], desde: actividadesDesde, hasta: actividadesHasta }).catch((e: unknown) => ({
      ok: false as const,
      error: e instanceof Error ? e.message : String(e),
    })),
  ]);
  if (!lectura.ok) {
    console.error("[fetchVentana] actividades", lectura.error);
    const { asignaciones } = montarAsignaciones({
      deLaSemanaEntera,
      rawAssignments,
      activitiesByAssignment: new Map(),
      sueltas: [],
      tramo: undefined,
    });
    return { asignaciones, actividades: null, sueltas: [], tramo: undefined };
  }

  // Llegan de la más reciente a la más antigua.
  const leidas = [...lectura.actividades].reverse();
  const actividades = leidas.map(aActividadLite);
  const suyas = new Set(rawAssignments.map((a) => a.id));
  const activitiesByAssignment = new Map<string, ActividadLite[]>();
  const sueltas: ActividadLite[] = [];
  leidas.forEach((a, i) => {
    const lite = actividades[i]!;
    const sesion = a.matched_assignment_id;
    if (sesion) {
      if (suyas.has(sesion)) activitiesByAssignment.set(sesion, [...(activitiesByAssignment.get(sesion) ?? []), lite]);
      return;
    }
    // Una descasada a mano (`manual_pair` sin sesión) no se casa sola, pero está suelta.
    sueltas.push(lite);
  });
  const descasadas = new Set(leidas.filter((a) => a.manual_pair && !a.matched_assignment_id).map((a) => a.id));

  // Los días que hay que juzgar: de la primera sesión pasada al último día de
  // la ventana que ya ha llegado.
  const hoy = todayIso();
  const hasta = to < hoy ? to : hoy;
  const primeraSesion = rawAssignments.reduce((m, a) => (a.scheduled_date < m ? a.scheduled_date : m), hasta);
  const deLaVentana = tramoDeLaVentana(actividades, { desde: primeraSesion, hasta, llegaHastaHoy: actividadesHasta >= hoy });
  const tramo =
    deLaVentana !== "no-se-sabe"
      ? deLaVentana
      : await tramoConDatosDeLaPeticion(athleteId).catch((e: unknown) => {
          console.error("[fetchVentana] tramo", e);
          return undefined;
        });

  const { asignaciones, sinCasar } = montarAsignaciones({
    deLaSemanaEntera,
    rawAssignments,
    activitiesByAssignment,
    sueltas: sueltas.filter((x) => !descasadas.has(x.id)),
    tramo,
  });
  const libres = new Set(sinCasar.map((x) => x.id));
  return { asignaciones, actividades, sueltas: sueltas.filter((x) => libres.has(x.id) || descasadas.has(x.id)), tramo };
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

/** Lo de una asignación que NO depende de lo que se hizo: sale igual con las actividades o sin ellas. */
export type AsignacionSinActividades = Pick<
  AthleteAssignment,
  "id" | "scheduled_date" | "status" | "title" | "description" | "discipline_code" | "strength"
>;

/**
 * Igual de tolerante que `fetchMyAssignments`, sin leer las actividades: para
 * quien solo pinta lo planificado (la barra lateral de escritorio). El tipo que
 * devuelve deja fuera el cumplimiento y lo emparejado, que sin esa lectura
 * serían mentira.
 */
export async function fetchMyAssignmentsSinActividades(
  range?: { from?: string; to?: string },
): Promise<AsignacionSinActividades[]> {
  try {
    const filas = await loadAssignments(range, { strictActivities: false, sinActividades: true });
    return filas.map(({ id, scheduled_date, status, title, description, discipline_code, strength }) => ({
      id,
      scheduled_date,
      status,
      title,
      description,
      discipline_code,
      strength,
    }));
  } catch (e) {
    console.error("[fetchMyAssignmentsSinActividades]", e);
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
 * Las últimas 100 actividades del atleta, de cualquier fuente. Implementación
 * única: lanza si la lectura falla, para que el error no se confunda con "no
 * hay actividades".
 */
export async function fetchMyActivitiesForSummaryOrThrow(): Promise<
  ActivitySummaryRow[]
> {
  const supabase = await createClient();
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return [];
  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    limite: 100,
  });
  if (!lectura.ok) throw new Error(lectura.error);
  return lectura.actividades.map((a) => ({
    start_date_local: a.start_date_local,
    sport_type: a.sport_type,
    distance_m: a.distance_m,
    moving_time_s: a.moving_time_s,
    total_elevation_gain: a.total_elevation_gain,
  }));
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
 * `ok: false` cuando la consulta FALLA. Antes volvía `null` también ahí, y el
 * llamador pintaba «aún no tienes entrenos — cuando tu coach te asigne…»: el
 * mismo error que esta función existe para evitar, solo que por otra puerta.
 */
export async function fetchNextScheduledDate(
  fromIso: string,
): Promise<{ ok: true; iso: string | null } | { ok: false }> {
  try {
    return { ok: true, iso: await fetchNextScheduledDateOrThrow(fromIso) };
  } catch (e) {
    console.error("[fetchNextScheduledDate]", e);
    return { ok: false };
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

/**
 * El estado de UNA asignación suya (la RLS no deja ver las de otro). `null` si
 * no se pudo leer. Lo usa «Marcar hecho» para saber si su actividad recién
 * traída ya la dejó hecha (`app/(app)/actions.ts`).
 */
export async function estadoDeLaAsignacion(assignmentId: string): Promise<AssignmentStatus | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_assignments")
    .select("status")
    .eq("id", assignmentId)
    .maybeSingle();
  if (error) {
    console.error("[estadoDeLaAsignacion]", error.code ?? "");
    return null;
  }
  return (data?.status as AssignmentStatus | undefined) ?? null;
}
