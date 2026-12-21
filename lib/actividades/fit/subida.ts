/**
 * SUBIR UNA ACTIVIDAD A MANO (.FIT), en la base (21-dic-2026).
 *
 * La actividad subida cae EN EL MISMO SITIO Y CON LA MISMA FORMA que una de
 * intervals.icu, para que todo lo de después funcione sin tocarlo:
 *
 *   · una fila en `intervals_activities` con `source = 'NEXO_FIT'` (el campo
 *     que dice de dónde vino; intervals.icu escribe ahí STRAVA, GARMIN_CONNECT,
 *     UPLOAD…) y la carga NUESTRA ya calculada (`cargaDeActividad`, con los
 *     umbrales de su día): el PMC la lee de `tss`;
 *   · sus streams en `intervals_activity_details.streams`: curva de potencia,
 *     miniatura, gráfica, mapa y el recálculo del TSS;
 *   · el emparejado con la sesión planificada lo hace LA BASE al insertar
 *     (trigger `intervals_activities_auto_match` → `asignacion_para_actividad`:
 *     mismo día, mismo deporte, duración más parecida) y el «hecho» con su
 *     TSS, `intervals_activities_sincronizar_hecho`. Como con intervals.icu.
 *
 * SIN MIGRACIÓN: la política `intervals_activities_athlete_all` (y la de su
 * detalle) ya deja al atleta escribir sus filas, y la sesión casada tiene que
 * ser suya (20261206200000). El entrenador las lee con la suya.
 *
 * EL ID: `i` + 16 cifras desde 8·10¹⁵ (`idDeSubida`). Los ids de intervals.icu
 * son `i` + un entero que hoy ronda las 9 cifras: no se cruzan nunca, y el id
 * pasa por `esIdIntervals` (fusion.ts, espejo en las dos apps), así que el
 * detalle, el emparejado a mano y la ficha del entrenador la tratan como una
 * más sin tocar nada. Sigue siendo un entero seguro de JavaScript.
 *
 * DUPLICADOS: se rechaza la que ya está (de cualquier fuente de esta tabla)
 * con la misma hora de inicio (±2 min) y la misma duración (±2 %, mínimo 60 s),
 * y el mismo fichero subido dos veces (`external_id` = su huella SHA-256).
 */
import "server-only";

import { createHash, randomInt } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/lib/database.types";
import { sportToDiscipline } from "../discipline";
import { cargaDeActividad, type CargaDeActividad } from "../eco-de-actividad";
import { getUmbralesPorFecha } from "../metrics-sql";
import { bytesDelFit } from "./desempaquetar";
import { leerFit, type ActividadDeFit } from "./leer-fit";

type SC = SupabaseClient<Database>;

/** El valor de `intervals_activities.source` de lo subido a mano en Nexo. */
export const FUENTE_SUBIDA = "NEXO_FIT";

/** Primer id de lo subido: muy por encima de los de intervals.icu, por debajo de `Number.MAX_SAFE_INTEGER`. */
const BASE_ID_SUBIDA = 8_000_000_000_000_000;

/** Un id nuevo para una actividad subida: `i` + 16 cifras (ms × 100 + azar). */
export function idDeSubida(ahoraMs = Date.now(), azar = randomInt(0, 100)): string {
  return `i${BASE_ID_SUBIDA + ahoraMs * 100 + azar}`;
}

/** ¿Es el id de una actividad subida a mano? */
export function esIdDeSubida(id: string): boolean {
  if (!/^i\d{16}$/.test(id)) return false;
  return Number(id.slice(1)) >= BASE_ID_SUBIDA;
}

/** La huella del fichero: el mismo .FIT dos veces es la misma huella. */
export function huellaDelFit(bytes: Uint8Array): string {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

/** ¿Es la misma salida? Inicio a ±2 min y duración a ±2 % (mínimo 60 s). */
export function esLaMismaSalida(
  a: { inicioLocal: string; duracionS: number },
  b: { inicioLocal: string; duracionS: number | null },
): boolean {
  const ta = Date.parse(`${a.inicioLocal.slice(0, 19)}Z`);
  const tb = Date.parse(`${b.inicioLocal.slice(0, 19)}Z`);
  if (!Number.isFinite(ta) || !Number.isFinite(tb) || Math.abs(ta - tb) > 120_000) return false;
  if (b.duracionS == null || b.duracionS <= 0) return true; // misma hora y sin duración: no arriesgar
  return Math.abs(a.duracionS - b.duracionS) <= Math.max(60, a.duracionS * 0.02);
}

/** La sesión planificada con la que se casará (la que elegiría la base), para la vista previa. */
export interface SesionDelDia {
  id: string;
  titulo: string;
  disciplina: string | null;
  ocupada: boolean;
}

export interface VistaPrevia {
  actividad: Omit<ActividadDeFit, "streams">;
  carga: Pick<CargaDeActividad, "tss" | "ifFactor" | "basis" | "motivo">;
  /** La que ya está guardada y es la misma salida; `null` si no hay. */
  duplicada: { id: string; mismoFichero: boolean } | null;
  /** Las sesiones planificadas de ese día con el mismo deporte. */
  sesiones: SesionDelDia[];
}

export type ResultadoDeSubida =
  | { ok: true; id: string; emparejadaCon: SesionDelDia | null; carga: VistaPrevia["carga"] }
  | { ok: false; motivo: "duplicada"; id: string }
  | { ok: false; motivo: "error"; mensaje: string };

async function buscarDuplicada(
  supabase: SC,
  athleteId: string,
  a: ActividadDeFit,
  huella: string,
): Promise<VistaPrevia["duplicada"]> {
  const t = Date.parse(`${a.startDateLocal}Z`);
  const desde = new Date(t - 120_000).toISOString();
  const hasta = new Date(t + 120_000).toISOString();
  const [mismaHora, mismoFichero] = await Promise.all([
    supabase
      .from("intervals_activities")
      .select("id, start_date_local, moving_time_s, elapsed_time_s")
      .eq("athlete_id", athleteId)
      .gte("start_date_local", desde)
      .lte("start_date_local", hasta),
    supabase
      .from("intervals_activities")
      .select("id")
      .eq("athlete_id", athleteId)
      .eq("source", FUENTE_SUBIDA)
      .eq("external_id", huella)
      .limit(1),
  ]);
  if (mismaHora.error) throw new Error(mismaHora.error.message);
  if (mismoFichero.error) throw new Error(mismoFichero.error.message);
  const igual = mismoFichero.data?.[0];
  if (igual) return { id: igual.id, mismoFichero: true };
  const misma = (mismaHora.data ?? []).find((r) =>
    esLaMismaSalida(
      { inicioLocal: a.startDateLocal, duracionS: a.movingTimeS },
      { inicioLocal: new Date(r.start_date_local).toISOString(), duracionS: r.moving_time_s ?? r.elapsed_time_s },
    ),
  );
  return misma ? { id: misma.id, mismoFichero: false } : null;
}

/** Las sesiones planificadas del día con el deporte de la actividad (como `fetchPairingCandidates`). */
async function sesionesDelDia(supabase: SC, athleteId: string, dia: string, sportType: string): Promise<SesionDelDia[]> {
  const disciplina = sportToDiscipline(sportType);
  const { data, error } = await supabase
    .from("workout_assignments")
    .select(
      `id, status,
       workouts ( workout_blocks ( disciplines ( code ) ) ),
       workout_sessions!workout_assignments_session_id_fkey ( name, disciplines ( code ) ),
       microcycles!inner ( mesocycles!inner ( periodizations!inner ( athlete_id ) ) )`,
    )
    .eq("microcycles.mesocycles.periodizations.athlete_id", athleteId)
    .eq("scheduled_date", dia);
  if (error || !data) return [];
  const ids = data.map((r) => r.id);
  const ocupadas = new Set<string>();
  if (ids.length > 0) {
    const { data: casadas } = await supabase
      .from("intervals_activities")
      .select("matched_assignment_id")
      .in("matched_assignment_id", ids);
    for (const c of casadas ?? []) if (c.matched_assignment_id) ocupadas.add(c.matched_assignment_id);
  }
  interface Raw {
    id: string;
    status: string | null;
    workouts: { workout_blocks: { disciplines: { code: string } | null } | null } | null;
    workout_sessions: { name: string; disciplines: { code: string } | null } | null;
  }
  return (data as unknown as Raw[])
    .filter((r) => r.status !== "skipped")
    .map((r) => {
      const d = r.workouts?.workout_blocks?.disciplines?.code ?? r.workout_sessions?.disciplines?.code ?? null;
      return {
        id: r.id,
        titulo: r.workout_sessions?.name ?? (d ? d.charAt(0).toUpperCase() + d.slice(1) : "Entreno"),
        disciplina: d,
        ocupada: ocupadas.has(r.id),
      };
    })
    .filter((s) => disciplina != null && s.disciplina === disciplina);
}

async function cargaCon(supabase: SC, athleteId: string, a: ActividadDeFit): Promise<CargaDeActividad> {
  const umbrales = await getUmbralesPorFecha(supabase, athleteId);
  const vacios = { ftpWatts: null, thresholdHr: null, maxHr: null, thresholdPaceSPerKm: null, cssSwimSPer100m: null };
  return cargaDeActividad(
    {
      sportType: a.sportType,
      movingTimeS: a.movingTimeS,
      distanceM: a.distanceM,
      averageHeartrate: a.averageHeartrate,
      weightedAverageWatts: a.weightedAverageWatts,
      averageWatts: a.averageWatts,
    },
    umbrales ? umbrales(a.startDateLocal.slice(0, 10)) : vacios,
    a.streams,
  );
}

function sinStreams(a: ActividadDeFit): Omit<ActividadDeFit, "streams"> {
  const { streams: _streams, ...resto } = a;
  void _streams;
  return resto;
}

/** Lee el fichero y dice qué se guardaría, sin escribir nada. Lanza `FitNoValido`. */
export async function prepararSubida(supabase: SC, athleteId: string, subido: Uint8Array): Promise<VistaPrevia> {
  const bytes = bytesDelFit(subido);
  const a = await leerFit(bytes);
  const [carga, duplicada, sesiones] = await Promise.all([
    cargaCon(supabase, athleteId, a),
    buscarDuplicada(supabase, athleteId, a, huellaDelFit(bytes)),
    sesionesDelDia(supabase, athleteId, a.startDateLocal.slice(0, 10), a.sportType),
  ]);
  return {
    actividad: sinStreams(a),
    carga: { tss: carga.tss, ifFactor: carga.ifFactor, basis: carga.basis, motivo: carga.motivo },
    duplicada,
    sesiones,
  };
}

/** Un nombre como el de intervals.icu («Carrera · 19 dic»), si el reloj no trae uno. */
function nombrePorDefecto(a: ActividadDeFit): string {
  const etiquetas: Record<string, string> = { carrera: "Carrera", ciclismo: "Bici", natacion: "Natación" };
  const d = sportToDiscipline(a.sportType);
  const dia = new Date(`${a.startDateLocal}Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
  return `${(d && etiquetas[d]) || "Entreno"} · ${dia}`;
}

/**
 * Guarda la actividad. `asignacionId`: si se subió desde una sesión
 * planificada del MISMO día, se casa con ella a mano (`manual_pair`) aunque la
 * base hubiera elegido otra; si no, la casa la base.
 */
export async function guardarSubida(
  supabase: SC,
  athleteId: string,
  subido: Uint8Array,
  { asignacionId }: { asignacionId?: string | null } = {},
): Promise<ResultadoDeSubida> {
  const bytes = bytesDelFit(subido);
  const a = await leerFit(bytes);
  const huella = huellaDelFit(bytes);
  const [carga, duplicada] = await Promise.all([
    cargaCon(supabase, athleteId, a),
    buscarDuplicada(supabase, athleteId, a, huella),
  ]);
  if (duplicada) return { ok: false, motivo: "duplicada", id: duplicada.id };

  const dia = a.startDateLocal.slice(0, 10);
  const sesiones = asignacionId ? await sesionesDelDia(supabase, athleteId, dia, a.sportType) : [];
  // La sesión desde la que se subió, si es de ese día (mismo deporte o no: la eligió el atleta).
  let aMano: string | null = null;
  if (asignacionId) {
    const { data } = await supabase
      .from("workout_assignments")
      .select("id, scheduled_date")
      .eq("id", asignacionId)
      .maybeSingle();
    if (data?.scheduled_date === dia) aMano = data.id;
  }

  const id = idDeSubida();
  const fila: Database["public"]["Tables"]["intervals_activities"]["Insert"] = {
    id,
    athlete_id: athleteId,
    source: FUENTE_SUBIDA,
    external_id: huella,
    name: nombrePorDefecto(a),
    type: a.sportType,
    start_date: a.startDateUtc,
    // La hora «de pared» guardada como UTC: igual que la traída de intervals.icu.
    start_date_local: a.startDateLocal,
    moving_time_s: a.movingTimeS,
    elapsed_time_s: a.elapsedTimeS,
    distance_m: a.distanceM,
    total_elevation_gain: a.totalElevationGain,
    average_speed: a.averageSpeed,
    max_speed: a.maxSpeed,
    average_heartrate: a.averageHeartrate,
    max_heartrate: a.maxHeartrate,
    has_heartrate: a.series.pulso,
    average_watts: a.averageWatts,
    weighted_average_watts: a.weightedAverageWatts,
    max_watts: a.maxWatts,
    device_watts: a.series.potencia,
    kilojoules: a.averageWatts != null ? Math.round((a.averageWatts * a.movingTimeS) / 1000) : null,
    average_cadence: a.averageCadence,
    calories: a.calories,
    trainer: a.sportType.startsWith("Virtual"),
    device_name: a.dispositivo,
    tss: carga.tss,
    if_factor: carga.ifFactor,
    eco: carga.eco,
    carga_base: carga.etiquetaBase,
    carga_motivo: carga.motivo,
    ...(aMano ? { matched_assignment_id: aMano, manual_pair: true } : {}),
  };
  const { error } = await supabase.from("intervals_activities").insert(fila);
  if (error) {
    console.error("[actividades.subida] insert", error);
    return { ok: false, motivo: "error", mensaje: error.message };
  }

  if (a.streams) {
    const { error: e2 } = await supabase.from("intervals_activity_details").upsert(
      { activity_id: id, streams: a.streams as unknown as Json, updated_at: new Date().toISOString() },
      { onConflict: "activity_id" },
    );
    // Sin detalle la actividad sigue valiendo (TSS ya guardado): se dice en el log.
    if (e2) console.error("[actividades.subida] detalle", e2);
  }

  // Con quién la casó la base (o el atleta).
  const { data: guardada } = await supabase
    .from("intervals_activities")
    .select("matched_assignment_id")
    .eq("id", id)
    .maybeSingle();
  const casada = guardada?.matched_assignment_id ?? null;
  let emparejadaCon: SesionDelDia | null = null;
  if (casada) {
    const lista = sesiones.length > 0 ? sesiones : await sesionesDelDia(supabase, athleteId, dia, a.sportType);
    emparejadaCon = lista.find((s) => s.id === casada) ?? { id: casada, titulo: "tu sesión", disciplina: null, ocupada: true };
  }
  return {
    ok: true,
    id,
    emparejadaCon,
    carga: { tss: carga.tss, ifFactor: carga.ifFactor, basis: carga.basis, motivo: carga.motivo },
  };
}
