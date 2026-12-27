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
 *   · su detalle en `intervals_activity_details`: los streams (curva de
 *     potencia, miniatura, gráfica, mapa, recálculo del TSS), las vueltas (con
 *     sus largos si es piscina) y el tiempo en zonas de pulso y de potencia;
 *   · su RECORRIDO en `actividad_trazas` (27-dic-2026), con la misma función
 *     que el de intervals.icu, y con él sus pasos por «Mis segmentos». Esa
 *     tabla solo la leen el atleta y su entrenador; al grupo no llega nunca
 *     ningún recorrido (`lib/grupo-social/privacidad.ts`);
 *   · el emparejado con la sesión planificada lo hace LA BASE al insertar
 *     (trigger `intervals_activities_auto_match` → `asignacion_para_actividad`:
 *     mismo día, mismo deporte, duración más parecida) y el «hecho» con su
 *     TSS, `intervals_activities_sincronizar_hecho`. Como con intervals.icu.
 *
 * UN MULTIDEPORTE (triatlón en un fichero) son varias actividades, una por
 * deporte; cada una casa con lo suyo del plan.
 *
 * SIN MIGRACIÓN: la política `intervals_activities_athlete_all` (y las de su
 * detalle y su traza) ya deja al atleta escribir sus filas, y la sesión casada
 * tiene que ser suya (20261206200000). El entrenador las lee con la suya.
 *
 * EL ID: `i` + 16 cifras desde 8·10¹⁵ (`idDeSubida`). Los ids de intervals.icu
 * son `i` + un entero que hoy ronda las 9 cifras: no se cruzan nunca, y el id
 * pasa por `esIdIntervals` (fusion.ts, espejo en las dos apps), así que el
 * detalle, el emparejado a mano y la ficha del entrenador la tratan como una
 * más sin tocar nada. Sigue siendo un entero seguro de JavaScript. Sale del
 * atleta y del fichero, no del reloj ni del azar: si la petición se repite (un
 * reintento, dos toques) el segundo intento choca con el primero y no crea otra.
 *
 * SIN DUPLICADOS (`gemelas.ts`: deporte, comienzo y duración): si la salida ya
 * está, de cualquier fuente, no se crea otra; se le AÑADE a la que hay lo que
 * le falte y el fichero traiga (`completar.ts`). Si intervals.icu la trae más
 * tarde, las funde `reconciliar.ts`.
 */
import "server-only";

import { createHash } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { normalizarSexo } from "@/lib/athlete/threshold-hr";
import { sportToDiscipline } from "../discipline";
import { cargaDeActividad, type CargaDeActividad } from "../eco-de-actividad";
import { FUENTE_SUBIDA, laMisma } from "../gemelas";
import { getUmbralesPorFecha } from "../metrics-sql";
import { buildPowerZoneBuckets } from "../zones";
import { zonasDePulsoDeLaSerie } from "../zonas-de-pulso";
import { completarActividad, escribirDetalle, loQueLeFalta, tieneRecorrido, type Anadido, type OrigenDeDatos } from "./completar";
import { bytesDelFit } from "./desempaquetar";
import { leerTramosDelFit, type ActividadDeFit } from "./leer-fit";

type SC = SupabaseClient<Database>;

export { FUENTE_SUBIDA };

/** Primer id de lo subido: muy por encima de los de intervals.icu, por debajo de `Number.MAX_SAFE_INTEGER`. */
const BASE_ID_SUBIDA = 8_000_000_000_000_000;

/** El id de lo subido: `i` + 16 cifras, siempre el mismo para el mismo atleta, fichero y tramo. */
export function idDeSubida(athleteId: string, huella: string): string {
  const n = createHash("sha256").update(`${athleteId}|${huella}`).digest().readBigUInt64BE(0) % BigInt(1_000_000_000_000_000);
  return `i${BASE_ID_SUBIDA + Number(n)}`;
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

/** La sesión planificada con la que se casará (la que elegiría la base), para la vista previa. */
export interface SesionDelDia {
  id: string;
  titulo: string;
  disciplina: string | null;
  ocupada: boolean;
}

/** Una actividad del fichero, antes de guardar. */
export interface TramoPrevio {
  actividad: Omit<ActividadDeFit, "streams" | "vueltas">;
  /** Largos de piscina que trae el fichero (0 si no es piscina o no los trae). */
  largos: number;
  carga: Pick<CargaDeActividad, "tss" | "ifFactor" | "basis" | "motivo">;
  /** La que ya está guardada y es la misma salida, con lo que se le añadiría; `null` si no hay. */
  duplicada: { id: string; mismoFichero: boolean; falta: Anadido[] } | null;
  /** Las sesiones planificadas de ese día con el mismo deporte. */
  sesiones: SesionDelDia[];
}

/** Lo que trae el fichero: una actividad, o una por deporte si es un multideporte. */
export interface VistaPrevia {
  tramos: TramoPrevio[];
}

export interface TramoGuardado {
  id: string;
  sportType: string;
  /** `completada` = ya estaba y se le ha añadido lo que le faltaba. */
  estado: "guardada" | "completada" | "ya_estaba";
  anadido: Anadido[];
  /** Está guardada, pero sus gráficas o su recorrido no: repetir la subida lo arregla. */
  incompleta: boolean;
  emparejadaCon: SesionDelDia | null;
  carga: TramoPrevio["carga"];
}

export type ResultadoDeSubida = { ok: true; tramos: TramoGuardado[] } | { ok: false; mensaje: string };

/** La huella de cada actividad del fichero (`external_id`): la del fichero y, si trae varias, cuál. */
const huellaDelTramo = (huella: string, i: number, cuantos: number) => (cuantos > 1 ? `${huella}#${i + 1}` : huella);

/** La actividad del atleta que ya es esta misma salida, de cualquier fuente. */
async function buscarExistente(
  supabase: SC,
  athleteId: string,
  a: ActividadDeFit,
  externalId: string,
): Promise<{ id: string; mismoFichero: boolean } | null> {
  // ±14 h de hora local: de viaje, la hora local de cada fuente puede no ser la
  // misma; lo que decide es el instante (`laMisma`). Son un puñado de filas.
  const t = Date.parse(`${a.startDateLocal}Z`);
  const margen = 14 * 3600 * 1000;
  const { data, error } = await supabase
    .from("intervals_activities")
    .select("id, source, external_id, start_date, start_date_local, type, moving_time_s, elapsed_time_s")
    .eq("athlete_id", athleteId)
    .gte("start_date_local", new Date(t - margen).toISOString())
    .lte("start_date_local", new Date(t + margen).toISOString());
  if (error) throw new Error(error.message);
  const filas = data ?? [];
  const igual = filas.find((f) => f.source === FUENTE_SUBIDA && f.external_id === externalId);
  if (igual) return { id: igual.id, mismoFichero: true };
  const misma = laMisma(
    { start_date: a.startDateUtc, start_date_local: a.startDateLocal, type: a.sportType, moving_time_s: a.movingTimeS, elapsed_time_s: a.elapsedTimeS },
    filas,
  );
  return misma ? { id: misma.id, mismoFichero: false } : null;
}

/** Las sesiones planificadas del atleta ese día (como `fetchPairingCandidates`). SOLO las suyas. */
async function sesionesDelDia(supabase: SC, athleteId: string, dia: string): Promise<SesionDelDia[]> {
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
    });
}

/** Un tramo del fichero con todo lo que se guardaría de él. */
interface Preparado {
  a: ActividadDeFit;
  externalId: string;
  carga: CargaDeActividad;
  origen: OrigenDeDatos;
}

const SIN_UMBRALES = { ftpWatts: null, thresholdHr: null, maxHr: null, thresholdPaceSPerKm: null, cssSwimSPer100m: null };

/** Lee el fichero y calcula de cada tramo su carga y sus zonas, con los umbrales de SU día. */
async function preparar(supabase: SC, athleteId: string, bytes: Uint8Array): Promise<Preparado[]> {
  const tramos = await leerTramosDelFit(bytes);
  const huella = huellaDelFit(bytes);
  const umbrales = await getUmbralesPorFecha(supabase, athleteId);
  const deSuDia = tramos.map((a) => (umbrales ? umbrales(a.startDateLocal.slice(0, 10)) : SIN_UMBRALES));
  // El sexo solo cuenta para estimar el umbral de pulso desde el máximo.
  let sexo = normalizarSexo(null);
  if (tramos.some((a, i) => a.series.pulso && deSuDia[i].thresholdHr == null && deSuDia[i].maxHr != null)) {
    const { data } = await supabase.from("athletes").select("gender").eq("id", athleteId).maybeSingle();
    sexo = normalizarSexo((data as { gender?: unknown } | null)?.gender);
  }
  return tramos.map((a, i) => {
    const u = deSuDia[i];
    const disciplina = sportToDiscipline(a.sportType);
    const carga = cargaDeActividad(
      {
        sportType: a.sportType,
        movingTimeS: a.movingTimeS,
        distanceM: a.distanceM,
        averageHeartrate: a.averageHeartrate,
        weightedAverageWatts: a.weightedAverageWatts,
        averageWatts: a.averageWatts,
      },
      u,
      a.streams,
    );
    const { watts, bucket_s, sampled_at_s } = a.streams ?? {};
    const dePotencia =
      disciplina === "ciclismo" && a.series.potencia && watts && bucket_s ? buildPowerZoneBuckets([{ watts, bucket_s, sampled_at_s }], u.ftpWatts ?? 0) : [];
    // Una sola vuelta no es una tabla (como con intervals.icu), salvo que lleve los largos dentro.
    const conVueltas = a.vueltas.length > 1 || a.vueltas.some((v) => v.lengths?.length);
    return {
      a,
      externalId: huellaDelTramo(huella, i, tramos.length),
      carga,
      origen: {
        fila: columnasDe(a, carga),
        detalle: {
          streams: a.streams,
          laps: conVueltas ? a.vueltas : null,
          hr_zone_buckets: zonasDePulsoDeLaSerie(a.streams, { thresholdHr: u.thresholdHr, maxHr: u.maxHr, sexo }, disciplina),
          power_zone_buckets: dePotencia.length > 0 ? dePotencia : null,
        },
      },
    };
  });
}

type FilaNueva = Database["public"]["Tables"]["intervals_activities"]["Insert"];

/** Las columnas de `intervals_activities` que salen del fichero y de la carga. */
function columnasDe(a: ActividadDeFit, carga: CargaDeActividad) {
  return {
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
    pool_length: a.piscinaM,
    trainer: a.sportType.startsWith("Virtual"),
    device_name: a.dispositivo,
    tss: carga.tss,
    if_factor: carga.ifFactor,
    eco: carga.eco,
    carga_base: carga.etiquetaBase,
    carga_motivo: carga.motivo,
  } satisfies Partial<FilaNueva>;
}

const cargaBreve = (c: CargaDeActividad): TramoPrevio["carga"] => ({ tss: c.tss, ifFactor: c.ifFactor, basis: c.basis, motivo: c.motivo });

const delMismoDeporte = (sesiones: SesionDelDia[], sportType: string) => {
  const disciplina = sportToDiscipline(sportType);
  return sesiones.filter((s) => disciplina != null && s.disciplina === disciplina);
};

/** Las sesiones de cada día del fichero (un multideporte es de un día), una lectura por día. */
function lectorDeSesiones(supabase: SC, athleteId: string) {
  const dias = new Map<string, Promise<SesionDelDia[]>>();
  return (dia: string) => {
    if (!dias.has(dia)) dias.set(dia, sesionesDelDia(supabase, athleteId, dia));
    return dias.get(dia)!;
  };
}

/** Lee el fichero y dice qué se guardaría, sin escribir nada. Lanza `FitNoValido`. */
export async function prepararSubida(supabase: SC, athleteId: string, subido: Uint8Array): Promise<VistaPrevia> {
  const preparados = await preparar(supabase, athleteId, bytesDelFit(subido));
  const sesiones = lectorDeSesiones(supabase, athleteId);
  const tramos = await Promise.all(
    preparados.map(async ({ a, externalId, carga, origen }): Promise<TramoPrevio> => {
      const [existente, delDia] = await Promise.all([
        buscarExistente(supabase, athleteId, a, externalId),
        sesiones(a.startDateLocal.slice(0, 10)),
      ]);
      const falta = existente ? (await loQueLeFalta(supabase, existente.id, origen)).anadido : [];
      const { streams: _s, vueltas, ...actividad } = a;
      void _s;
      return {
        actividad,
        largos: vueltas.reduce((n, v) => n + (v.lengths?.filter((l) => l.length_type === "active").length ?? 0), 0),
        carga: cargaBreve(carga),
        duplicada: existente ? { ...existente, falta } : null,
        sesiones: delMismoDeporte(delDia, a.sportType),
      };
    }),
  );
  return { tramos };
}

/** Un nombre como el de intervals.icu («Carrera · 19 dic»), si el reloj no trae uno. */
function nombrePorDefecto(a: ActividadDeFit): string {
  const etiquetas: Record<string, string> = { carrera: "Carrera", ciclismo: "Bici", natacion: "Natación" };
  const d = sportToDiscipline(a.sportType);
  const dia = new Date(`${a.startDateLocal}Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
  return `${(d && etiquetas[d]) || "Entreno"} · ${dia}`;
}

/** Con qué tramo casa la sesión desde la que se subió: el único, o el más largo de su deporte. */
function tramoDeLaSesion(preparados: Preparado[], sesion: SesionDelDia | null): Preparado | null {
  if (!sesion) return null;
  if (preparados.length === 1) return preparados[0]; // mismo deporte o no: la eligió el atleta
  const suyos = preparados.filter((p) => sportToDiscipline(p.a.sportType) === sesion.disciplina);
  return suyos.reduce<Preparado | null>((m, p) => (!m || p.a.movingTimeS > m.a.movingTimeS ? p : m), null);
}

/**
 * Guarda lo del fichero. `asignacionId`: si se subió desde una sesión
 * planificada SUYA del MISMO día, se casa con ella a mano (`manual_pair`)
 * aunque la base hubiera elegido otra; si no, la casa la base.
 *
 * Se puede repetir sin miedo: lo que ya se guardó «ya estaba», y lo que quedó
 * a medias se completa.
 */
export async function guardarSubida(
  supabase: SC,
  athleteId: string,
  subido: Uint8Array,
  { asignacionId }: { asignacionId?: string | null } = {},
): Promise<ResultadoDeSubida> {
  const preparados = await preparar(supabase, athleteId, bytesDelFit(subido));
  const sesiones = lectorDeSesiones(supabase, athleteId);
  const dia = preparados[0].a.startDateLocal.slice(0, 10);
  const elegida = asignacionId ? ((await sesiones(dia)).find((s) => s.id === asignacionId) ?? null) : null;
  const suTramo = tramoDeLaSesion(preparados, elegida);

  const tramos: TramoGuardado[] = [];
  for (const p of preparados) {
    const r = await guardarTramo(supabase, athleteId, p, p === suTramo ? elegida : null);
    if (!r) return { ok: false, mensaje: `no se guardó el tramo ${tramos.length + 1} de ${preparados.length}` };
    let emparejadaCon: SesionDelDia | null = null;
    if (r.casada) {
      // El «ocupada» de antes de guardar ya no dice nada: la ocupa esta.
      const s = (await sesiones(p.a.startDateLocal.slice(0, 10))).find((x) => x.id === r.casada);
      emparejadaCon = { id: r.casada, titulo: s?.titulo ?? "tu sesión", disciplina: s?.disciplina ?? null, ocupada: true };
    }
    tramos.push({ id: r.id, sportType: p.a.sportType, estado: r.estado, anadido: r.anadido, incompleta: r.incompleta, emparejadaCon, carga: cargaBreve(p.carga) });
  }
  return { ok: true, tramos };
}

/** Guarda un tramo, o completa el que ya está. `null` = no se pudo guardar. */
async function guardarTramo(
  supabase: SC,
  athleteId: string,
  { a, externalId, origen }: Preparado,
  elegida: SesionDelDia | null,
): Promise<(Pick<TramoGuardado, "id" | "estado" | "anadido" | "incompleta"> & { casada: string | null }) | null> {
  let existente = (await buscarExistente(supabase, athleteId, a, externalId))?.id ?? null;
  if (!existente) {
    const id = idDeSubida(athleteId, externalId);
    const { error } = await supabase.from("intervals_activities").insert({
      id,
      athlete_id: athleteId,
      source: FUENTE_SUBIDA,
      external_id: externalId,
      name: nombrePorDefecto(a),
      type: a.sportType,
      start_date: a.startDateUtc,
      // La hora «de pared» guardada como UTC: igual que la traída de intervals.icu.
      start_date_local: a.startDateLocal,
      ...origen.fila,
      ...(elegida ? { matched_assignment_id: elegida.id, manual_pair: true } : {}),
    });
    if (!error) {
      const bien = await escribirDetalle(supabase, id, origen.detalle, tieneRecorrido(a.streams, a.sportType, origen.fila.trainer));
      // Sin el detalle la actividad ya vale (su carga está guardada), pero se dice: se puede repetir.
      return { id, estado: "guardada", anadido: [], incompleta: !bien, casada: (await emparejado(supabase, id))?.matched_assignment_id ?? null };
    }
    // 23505: otra petición con el mismo fichero llegó antes. Es la misma actividad.
    if (error.code !== "23505") {
      console.error("[actividades.subida] insert", error.message);
      return null;
    }
    existente = id;
  }

  const { ok, anadido } = await completarActividad(supabase, existente, origen);
  const suya = await emparejado(supabase, existente);
  let casada = suya?.matched_assignment_id ?? null;
  // Se subió desde una sesión y la que ya estaba no tiene ninguna: es esa.
  if (elegida && suya && !casada && !suya.manual_pair) {
    const { error } = await supabase
      .from("intervals_activities")
      .update({ matched_assignment_id: elegida.id, manual_pair: true })
      .eq("id", existente);
    if (!error) {
      casada = elegida.id;
      anadido.push("sesion");
    }
  }
  return { id: existente, estado: anadido.length > 0 ? "completada" : "ya_estaba", anadido, incompleta: !ok, casada };
}

/** Con quién la casó la base (o el atleta). */
async function emparejado(supabase: SC, id: string) {
  const { data } = await supabase.from("intervals_activities").select("matched_assignment_id, manual_pair").eq("id", id).maybeSingle();
  return data;
}
