import "server-only";

import { cache } from "react";
import { after } from "next/server";

import { todayIso } from "@/lib/athlete/agenda";
import { createClient } from "@/lib/supabase/server";
import { totalesDesdeActividades, type AthleteTotals } from "@/lib/actividades/totales";
import { getAthletePmcForecast, type PmcConPrevision } from "@/lib/actividades/metrics-sql";
import type { ActivityForCard } from "@/components/actividades/activity-card";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import {
  aggregateZones,
  type AggregatedZones,
  type AggregateZoneRow,
  type ZoneMetric,
} from "@/lib/actividades/zones-aggregate";
import {
  computeMmp,
  type MmpPoint,
  STANDARD_WINDOWS_S,
} from "@/lib/actividades/mmp";
import {
  curvaDelRango,
  toMmpInputs,
  type CurvaDePotencia,
} from "@/lib/actividades/curva-de-potencia";
import { VENTANAS_DE_PICOS_S } from "@/lib/actividades/mmp-guardada";
import { curvaDeRitmoDelRango, type CurvaDeRitmo } from "@/lib/carga/picos-de-carrera";
import { leerDatosDeTrainingPeaks, leerParaPicos } from "@/lib/carga/lectura-de-picos";
import { cubosDeTp } from "@/lib/carga/zonas-de-tp";
import { PERIODOS_DE_PICOS, rangoDePicos, type PeriodoDePicos } from "@/lib/actividades/periodos-de-picos";
import {
  fitPowerDurationModel,
  type PdcModel,
} from "@/lib/actividades/power-duration";
import {
  buildPowerZoneBuckets,
  type ZoneBucket,
} from "@/lib/actividades/zones";
import {
  computeActivitySparkline,
  type SparklineStreams,
} from "@/lib/actividades/sparkline";
import { sportToDiscipline } from "@/lib/actividades/discipline";
import type { Actividad } from "@/lib/actividades/fusion";
import { leerActividades } from "@/lib/actividades/leer";
import { picosPersistidos } from "@/lib/actividades/picos-persistidos";
import { leerParaPicosPorTrozos } from "@/lib/actividades/lectura-ligera-de-picos";
import { miniaturasDeActividades } from "@/lib/actividades/sparklines-persistidos";

/**
 * Helpers para el feed de ACTIVIDADES del atleta — de cualquier fuente
 * (intervals.icu o TrainingPeaks, ya fundidas por `lib/actividades/leer.ts`):
 * lista, totales, zonas, curva de potencia y potencia de carrera.
 *
 * Diseño:
 * - Cada función recibe `athleteId` como argumento para filtrar explícitamente.
 * - Usan `createClient()` (cliente anon con la sesión del atleta), nunca un
 *   cliente con service role: RLS filtra por `auth.uid()` y el filtro
 *   `.eq("athlete_id", athleteId)` es una defensa adicional en profundidad.
 * - `React.cache()` deduplica llamadas dentro del mismo render tree (mismo request).
 *   No hay caché cross-request — las Suspense boundaries proveen la UX progresiva.
 */

/**
 * La actividad fundida → la tarjeta del feed. El sparkline sale de sus streams
 * (si se pidieron) y se reduce aquí: el array crudo no sale de esta función.
 */
export function aTarjetaDeActividad(a: Actividad): ActivityForCard {
  return {
    id: a.id,
    name: a.name,
    sport_type: a.sport_type,
    start_date_local: a.start_date_local,
    distance_m: a.distance_m,
    moving_time_s: a.moving_time_s,
    elapsed_time_s: a.elapsed_time_s,
    total_elevation_gain: a.total_elevation_gain,
    average_speed_ms: a.average_speed_ms,
    average_heartrate: a.average_heartrate,
    max_heartrate: a.max_heartrate,
    average_watts: a.average_watts,
    max_watts: a.max_watts,
    calories: a.calories,
    has_heartrate: a.has_heartrate,
    matched_assignment_id: a.matched_assignment_id,
    manual_pair: a.manual_pair,
    fuentes: a.fuentes,
    origen: a.origen,
    sin_hora: a.sin_hora,
    sparkline: a.detalle
      ? computeActivitySparkline((a.detalle.streams as SparklineStreams | null) ?? null)
      : undefined,
  };
}

/**
 * Lista las últimas 30 actividades del atleta (de cualquier fuente) para el
 * feed. Deduplicada dentro del mismo request con React.cache().
 *
 * NOTA sparkline: la línea (~24 puntos) está GUARDADA por actividad
 * (`sparklines-persistidos.ts`, tabla `activity_sparklines`): leer los streams
 * completos de 30 salidas en cada visita (~690 bloques, ~490 ms) era la segunda
 * lectura más cara de la app. Solo se leen los streams de las actividades sin
 * línea guardada. Sin la migración se pide el detalle `streams` COMPLETO y se
 * reduce con `computeActivitySparkline` en `aTarjetaDeActividad` (nunca llega
 * al cliente). Acotado por el límite de 30.
 */
export const getActivitiesForAthlete = cache(async (
  athleteId: string,
): Promise<ActivityForCard[]> => {
  const supabase = await createClient();
  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    limite: 30,
  });
  if (!lectura.ok) return [];

  // La línea de cada tarjeta sale de la tabla de miniaturas (24 números), no de
  // los streams: solo se leen los de las actividades que aún no la tienen.
  // Lo nuevo se guarda DESPUÉS de responder (`after`): pintar solo lee.
  const miniaturas = await miniaturasDeActividades(supabase, athleteId, lectura.actividades, after);
  if (miniaturas) {
    return lectura.actividades.map((a) => ({
      ...aTarjetaDeActividad(a),
      sparkline: a.intervals_id ? (miniaturas.get(a.intervals_id) ?? null) : undefined,
    }));
  }

  // Sin la tabla (migración sin aplicar): el camino de siempre, con los streams de las 30.
  const conStreams = await leerActividades(supabase, {
    athleteIds: [athleteId],
    limite: 30,
    detalle: ["streams"],
  });
  return (conStreams.ok ? conStreams.actividades : lectura.actividades).map(aTarjetaDeActividad);
});

/* --------------------------------------------------------------------------
 * Totales del atleta por disciplina (4 semanas / año / siempre), sumados de
 * TODAS sus actividades (`totalesDesdeActividades`, lib/actividades/totales.ts).
 * «Siempre» es desde la primera actividad que tiene la app.
 * -------------------------------------------------------------------------- */

export type AthleteTotalsResult =
  /** No hay ni una actividad de nado, bici o carrera: vacío explicado. */
  | { state: "empty" }
  /** La lectura falló: se dice, no se pintan ceros. */
  | { state: "unavailable" }
  | { state: "ok"; totals: AthleteTotals };

/** Totales por disciplina. Deduplicada dentro del mismo request con React.cache(). */
export const getAthleteTotalsForAthlete = cache(async (
  athleteId: string,
): Promise<AthleteTotalsResult> => {
  const supabase = await createClient();
  const lectura = await leerActividades(supabase, { athleteIds: [athleteId] });
  if (!lectura.ok) {
    console.error("[getAthleteTotalsForAthlete]", lectura.error);
    return { state: "unavailable" };
  }
  const hoy = todayIso();
  const totals = totalesDesdeActividades(lectura.actividades, hoy);
  return totals ? { state: "ok", totals } : { state: "empty" };
});

/**
 * PMC histórico + forecast a partir de assignments planificados, con su
 * `estado` (`error` = no se pudo leer la carga o lo puesto: quien la pinta lo
 * dice, no dibuja una previsión vacía).
 * Deduplicada dentro del mismo request con React.cache().
 *
 * NOTA: el forecast también depende de cambios en planificación (assignments).
 */
export const getPmcForecastForAthlete = cache(async (
  athleteId: string,
  historicalDays = 30,
  futureDays = 60,
): Promise<PmcConPrevision> => {
  const supabase = await createClient();
  return getAthletePmcForecast(supabase, athleteId, historicalDays, futureDays);
});

/** Un fallo de lectura es `ok: false`, nunca «sin datos». */
export type LecturaDeZonas = { ok: true; zonas: AggregatedZones } | { ok: false; error: string };

/**
 * Tiempo-en-zonas agregado para un atleta sobre los últimos `days` días
 * (use `9999` para "All"). Filtra por disciplina y métrica.
 *
 * Lee el detalle de zonas de las actividades de cualquier fuente
 * (`leerActividades`); RLS filtra por `auth.uid()` adicionalmente.
 */
export const getZonesAggregateForAthlete = cache(async (
  athleteId: string,
  days: number,
  metric: ZoneMetric,
  discipline: DisciplineCode | "all",
): Promise<LecturaDeZonas> => {
  const supabase = await createClient();

  let desde: string | undefined;
  if (days < 9999) {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - days);
    desde = since.toISOString();
  }

  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    desde,
    detalle: ["hr_zone_buckets", "power_zone_buckets"],
  });
  if (!lectura.ok) {
    console.error("[getZonesAggregateForAthlete]", lectura.error);
    return { ok: false, error: lectura.error };
  }

  // Las sesiones que solo están en TrainingPeaks no traen cubos de detalle,
  // pero sí sus minutos por zona en la fila del CSV (`cubosDeTp`): la misma
  // cuenta que el «Tiempo en zonas» del entrenador (`fetchAthleteZonas`).
  const vacio = (b: unknown) => !Array.isArray(b) || b.length === 0;
  const idsTp = lectura.actividades.flatMap((a) =>
    a.trainingpeaks_id && (vacio(a.detalle?.hr_zone_buckets) || vacio(a.detalle?.power_zone_buckets)) ? [a.trainingpeaks_id] : [],
  );
  const tp = idsTp.length > 0 ? await leerDatosDeTrainingPeaks(supabase, idsTp) : { ok: true as const, datos: new Map<string, unknown>() };
  if (!tp.ok) {
    console.error("[getZonesAggregateForAthlete] trainingpeaks_activities", tp.error);
    return { ok: false, error: tp.error };
  }

  const rows: AggregateZoneRow[] = lectura.actividades.map((a) => {
    const hr = a.detalle?.hr_zone_buckets as AggregateZoneRow["hr_zone_buckets"] | undefined;
    const pw = a.detalle?.power_zone_buckets as AggregateZoneRow["power_zone_buckets"] | undefined;
    const datos = a.trainingpeaks_id ? tp.datos.get(a.trainingpeaks_id) : undefined;
    return {
      sport_type: a.sport_type,
      start_date_local: a.start_date_local,
      hr_zone_buckets: !vacio(hr) ? hr! : cubosDeTp(datos, "hr"),
      power_zone_buckets: !vacio(pw) ? pw! : cubosDeTp(datos, "power"),
    };
  });

  // Tantas zonas como traiga la sesión que más trae (TrainingPeaks da hasta 7).
  const filtradas = rows.filter((r) => discipline === "all" || sportToDiscipline(r.sport_type) === discipline);
  const largo = Math.max(0, ...filtradas.map((r) => (metric === "power" ? r.power_zone_buckets : r.hr_zone_buckets)?.length ?? 0));
  return { ok: true, zonas: aggregateZones(rows, metric, discipline, largo > 0 ? Math.min(largo, 10) : undefined) };
});

/* --------------------------------------------------------------------------
 * Phase C2 — Mean Maximal Power curve.
 *
 * NOTA performance: cargamos `streams` (jsonb) de cada actividad ciclista
 * en los últimos `days` × 2 (actual + anterior). El campo es voluminoso —
 * típicamente ~120 buckets de 30s para una salida de 1h (~480 bytes serializados
 * por stream). 90 days × ~1-2 activities/day = ~120 streams → ~50KB total.
 * Manejable para Postgres; el bottleneck real sería deserialización en Node.
 * -------------------------------------------------------------------------- */

/** El día (`AAAA-MM-DD`) `n` días antes de `dia`. */
function diasAntes(dia: string, n: number): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** Las actividades con streams de una disciplina desde una fecha (o `null` si la lectura falla). */
async function actividadesConStreams(
  athleteId: string,
  desde: string,
  disciplina: "ciclismo" | "carrera",
): Promise<Actividad[] | null> {
  const supabase = await createClient();
  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    desde,
    detalle: ["streams"],
  });
  if (!lectura.ok) return null;
  return lectura.actividades.filter((a) => sportToDiscipline(a.sport_type) === disciplina);
}

/**
 * Curva MMP del atleta: los últimos `days` días con hoy incluido (`actual`) y
 * los `days` de justo antes (`anterior`), de una sola lectura. Solo ciclismo.
 * El contrato es el de la curva del entrenador (`fetchAthleteMmp`, en
 * entrenos-online/lib/strava/coach-queries.ts) y la cuenta, la misma
 * (`curva-de-potencia.ts`, ESPEJO): cada periodo dice cuántas salidas de
 * ciclismo hubo y cuántas traían potencia, que es lo que separa «no saliste en
 * bici» de «saliste sin potenciómetro».
 *
 * Un fallo de lectura es `ok: false` (y se registra), NUNCA una curva vacía:
 * la pantalla tiene que poder decir «no se pudo leer» y no «aún no hay datos».
 *
 * Las salidas que solo existen en TrainingPeaks entran con la MMP de su
 * fichero (`trainingpeaks_mmp`, `leerParaPicos`), como en la del entrenador.
 */
export const getMmpForAthlete = cache(async (
  athleteId: string,
  days = 90,
): Promise<LecturaCurvaDePotencia> => {
  const hoy = todayIso();
  const actual = { desde: diasAntes(hoy, days - 1), hasta: hoy };
  const anterior = { desde: diasAntes(hoy, 2 * days - 1), hasta: diasAntes(hoy, days) };

  const supabase = await createClient();
  const l = await leerParaPicos(supabase, athleteId, anterior.desde, undefined);
  if (!l.ok) {
    console.error("[getMmpForAthlete]", l.error);
    return { ok: false, error: l.error };
  }

  return {
    ok: true,
    actual: curvaDelRango(l.acts, actual.desde, actual.hasta, l.mmpTp),
    anterior: curvaDelRango(l.acts, anterior.desde, anterior.hasta, l.mmpTp),
  };
});

/**
 * Lo que devuelve la lectura de la curva (`getMmpForAthlete`): un fallo de
 * lectura es `ok: false`, nunca una curva vacía.
 */
export type LecturaCurvaDePotencia =
  | { ok: true; actual: CurvaDePotencia; anterior: CurvaDePotencia | null }
  | { ok: false; error: string };

/* --------------------------------------------------------------------------
 * LOS PICOS: la curva de potencia de bici (5 s a 3 h) y la de ritmo de
 * carrera (400 m a maratón) del atleta, en cada periodo de /analitica
 * (`periodos-de-picos.ts`: mejor histórico, temporada, 90 días), y la curva
 * de 90 días del modelo de potencia. Se calculan en segundo plano, del
 * histórico leído en trozos (`lectura-ligera-de-picos.ts`), y se guardan
 * (`picos-persistidos.ts`); la petición solo lee lo guardado. Las curvas de
 * cada periodo van juntas: cambiar de periodo no vuelve al servidor.
 * -------------------------------------------------------------------------- */

export interface PicosDeUnPeriodo {
  potencia: CurvaDePotencia;
  ritmo: CurvaDeRitmo;
}

export type LecturaDePicos =
  | {
      ok: true;
      hoy: string;
      porPeriodo: Record<PeriodoDePicos, PicosDeUnPeriodo>;
      modelo: CurvaDePotencia;
      /** Día (`AAAA-MM-DD`) de lo guardado si es de antes y se está poniendo al día; `null` = al día. */
      actualizadoEl: string | null;
    }
  /** La primera vez: aún no hay nada guardado y se calcula en segundo plano. */
  | { ok: false; calculando: true }
  | { ok: false; calculando?: false; error: string };

/**
 * CACHÉ CORTA de los picos, por atleta, en la memoria de la instancia. La
 * lectura es la más pesada de la app (todo el histórico con sus streams: ~17 MB
 * para un atleta con 130 salidas) y `React.cache()` solo la comparte dentro de
 * UNA petición: diez pestañas a la vez eran diez lecturas simultáneas y
 * `statement_timeout` (57014; QA masivo 9-nov, MAS-03). Aquí las peticiones
 * concurrentes comparten UNA promesa y las siguientes, durante `TTL_PICOS_MS`,
 * el resultado. El `athleteId` sale siempre de la sesión del servidor y la
 * lectura va con su RLS: nadie ve la caché de otro. Un fallo NO se guarda.
 */
const TTL_PICOS_MS = 60_000;
const MAX_PICOS_EN_CACHE = 50;
const picosEnCache = new Map<string, { hasta: number; lectura: Promise<LecturaDePicos> }>();

export function getPicosForAthlete(athleteId: string): Promise<LecturaDePicos> {
  const ahora = Date.now();
  const previa = picosEnCache.get(athleteId);
  if (previa && previa.hasta > ahora) return previa.lectura;
  if (picosEnCache.size >= MAX_PICOS_EN_CACHE) {
    for (const [k, v] of picosEnCache) if (v.hasta <= ahora) picosEnCache.delete(k);
    if (picosEnCache.size >= MAX_PICOS_EN_CACHE) picosEnCache.delete(picosEnCache.keys().next().value as string);
  }
  const lectura = leerPicos(athleteId);
  picosEnCache.set(athleteId, { hasta: ahora + TTL_PICOS_MS, lectura });
  void lectura.then(
    // Solo se guarda lo que está AL DÍA: «calculando», lo viejo y los fallos se vuelven a preguntar.
    (l) => { if ((!l.ok || l.actualizadoEl != null) && picosEnCache.get(athleteId)?.lectura === lectura) picosEnCache.delete(athleteId); },
    () => { if (picosEnCache.get(athleteId)?.lectura === lectura) picosEnCache.delete(athleteId); },
  );
  return lectura;
}

/** Vacía la caché de picos (los tests). */
export function vaciarCacheDePicos(): void {
  picosEnCache.clear();
}

/** Lo que se guarda por atleta en `athlete_picos` (migración 20261108170000): los picos y la potencia de carrera de 90 días. */
interface PicosCalculados {
  /** Versión del formato: si cambia, lo guardado se descarta y se recalcula. */
  v: number;
  hoy: string;
  porPeriodo: Record<PeriodoDePicos, PicosDeUnPeriodo>;
  modelo: CurvaDePotencia;
  potenciaCarrera: RunPowerAnalytics;
}

/** Sube con cada cambio del cálculo o de la forma de `PicosCalculados`: invalida lo guardado. */
const VERSION_DE_PICOS = 1;
const DIAS_DE_POTENCIA_DE_CARRERA = 90;

function esPicosCalculados(x: unknown): x is PicosCalculados {
  if (!x || typeof x !== "object") return false;
  const p = x as Partial<PicosCalculados>;
  return (
    p.v === VERSION_DE_PICOS &&
    typeof p.hoy === "string" &&
    !!p.porPeriodo &&
    PERIODOS_DE_PICOS.every((k) => !!p.porPeriodo?.[k]?.potencia && !!p.porPeriodo?.[k]?.ritmo) &&
    !!p.modelo &&
    !!p.potenciaCarrera &&
    typeof p.potenciaCarrera.hasPower === "boolean"
  );
}

/**
 * El cálculo: el histórico con las series de las curvas, en trozos pequeños
 * (`lectura-ligera-de-picos.ts`: con 499 actividades, la lectura de una vez se
 * cancelaba por `statement_timeout`), y todo lo que de ahí sale. Recibe el
 * cliente: se llama desde `after`, donde ya no se pueden leer las cookies.
 */
async function calcularPicos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  athleteId: string,
  hoy: string,
): Promise<PicosCalculados | { error: string }> {
  const l = await leerParaPicosPorTrozos(supabase, athleteId);
  if (!l.ok) {
    console.error("[getPicosForAthlete]", l.error);
    return { error: l.error };
  }
  const porPeriodo = Object.fromEntries(
    PERIODOS_DE_PICOS.map((p) => {
      const r = rangoDePicos(p, hoy);
      return [
        p,
        {
          potencia: curvaDelRango(l.acts, r.desde, r.hasta, l.mmpTp, VENTANAS_DE_PICOS_S),
          ritmo: curvaDeRitmoDelRango(l.acts, r.desde, r.hasta, l.ritmoTp),
        },
      ];
    }),
  ) as Record<PeriodoDePicos, PicosDeUnPeriodo>;
  const modelo = rangoDePicos("90d", hoy);
  // La potencia de carrera sale de las MISMAS actividades (las de carrera de los últimos 90 días): no es otra lectura.
  const desdeCarrera = new Date(`${hoy}T00:00:00Z`);
  desdeCarrera.setUTCDate(desdeCarrera.getUTCDate() - DIAS_DE_POTENCIA_DE_CARRERA);
  const carreras = l.acts.filter(
    (a) => a.start_date_local >= desdeCarrera.toISOString() && sportToDiscipline(a.sport_type) === "carrera",
  );
  return {
    v: VERSION_DE_PICOS,
    hoy,
    porPeriodo,
    modelo: curvaDelRango(l.acts, modelo.desde, modelo.hasta, l.mmpTp),
    potenciaCarrera: potenciaDeCarreraDe(carreras),
  };
}

/** Lo que da la fila guardada (o el cálculo, sin la migración) a las dos secciones de /analitica. */
type PicosDelAtletaLeidos =
  | { ok: true; picos: PicosCalculados; vigente: boolean }
  | { ok: false; calculando: true }
  | { ok: false; calculando?: false; error: string };

/**
 * Los picos y la potencia de carrera, de la fila guardada (`picos-persistidos.ts`):
 * la petición NUNCA lee el histórico (23-dic). Si lo guardado está caducado se
 * sirve igual y se recalcula en segundo plano (`after`); sin nada guardado,
 * «calculando». Deduplicada dentro del mismo request con React.cache():
 * `getPicosForAthlete` y `getRunPowerForAthlete` comparten una sola lectura.
 */
const leerPicosCalculados = cache(async (athleteId: string): Promise<PicosDelAtletaLeidos> => {
  const hoy = todayIso();
  // El cliente se crea AQUÍ, durante el render: dentro de `after` ya no se pueden leer las cookies.
  const supabase = await createClient();
  // El motivo de un cálculo fallido, cuando se calcula aquí (sin la migración).
  let fallo: string | null = null;
  const r = await picosPersistidos<PicosCalculados>(supabase, athleteId, {
    extra: `v${VERSION_DE_PICOS}|${hoy}`,
    calcular: async () => {
      const c = await calcularPicos(supabase, athleteId, hoy);
      if ("error" in c) {
        fallo = c.error;
        return null;
      }
      return c;
    },
    esValido: esPicosCalculados,
    // El recálculo, DESPUÉS de responder: pintar Analítica solo lee.
    diferir: after,
  });
  if (r.estado === "listo") return { ok: true, picos: r.valor, vigente: r.vigente };
  if (r.estado === "calculando") return { ok: false, calculando: true };
  return { ok: false, error: fallo ?? r.error };
});

/**
 * Cómo van los picos del atleta, sin las curvas: lo que pregunta la pantalla
 * mientras dice «Calculando tus curvas…» (`/api/picos/estado`). Si hace falta
 * (nada en marcha y lo guardado caducado), relanza el recálculo.
 */
export async function estadoDePicos(athleteId: string): Promise<"listo" | "calculando" | "error"> {
  const r = await leerPicosCalculados(athleteId);
  if (r.ok) return r.vigente ? "listo" : "calculando";
  return r.calculando ? "calculando" : "error";
}

const leerPicos = async (athleteId: string): Promise<LecturaDePicos> => {
  const r = await leerPicosCalculados(athleteId);
  if (!r.ok) return r.calculando ? { ok: false, calculando: true } : { ok: false, error: r.error };
  const { hoy, porPeriodo, modelo } = r.picos;
  return { ok: true, hoy, porPeriodo, modelo, actualizadoEl: r.vigente ? null : hoy };
};

/* --------------------------------------------------------------------------
 * Potencia de CARRERA (Stryd u otro potenciómetro de footpod).
 *
 * Las fuentes traen el stream de `watts` de carrera pero no sus zonas de
 * potencia (solo las de bici). Aquí reconstruimos la analítica de potencia de carrera del atleta:
 *   1. MMP (curva potencia-duración) sobre las carreras con vatios.
 *   2. Modelo crítico (CP, W', mFTP) con el mismo ajuste que en bici.
 *   3. Zonas de potencia ESTIMADAS anclando el modelo Coggan al mFTP medido y
 *      contando el tiempo-en-zona real desde los streams.
 *
 * Si el atleta no corre con potencia, `hasPower=false` y la UI oculta la
 * sección entera (nada de zonas a 0 ni curvas vacías).
 * -------------------------------------------------------------------------- */

export interface RunPowerAnalytics {
  /** ¿Hay al menos una carrera con datos de potencia en la ventana? */
  hasPower: boolean;
  /** Nº de carreras con stream de vatios usadas en el cálculo. */
  activitiesWithPower: number;
  /** Curva MMP (mean maximal power) de carrera. */
  mmp: MmpPoint[];
  /** Modelo crítico ajustado, o null si no hay esfuerzos suficientes. */
  model: PdcModel | null;
  /** Tiempo-en-zona de potencia (7 zonas) estimado desde mFTP, o null. */
  powerZoneBuckets: ZoneBucket[] | null;
}

function emptyRunPower(): RunPowerAnalytics {
  return {
    hasPower: false,
    activitiesWithPower: 0,
    mmp: STANDARD_WINDOWS_S.map((w) => ({
      duration_s: w,
      max_watts: 0,
      achieved_in_activity_id: null,
      achieved_at: null,
      degraded: false,
    })),
    model: null,
    powerZoneBuckets: null,
  };
}

/**
 * Analítica de potencia de carrera del atleta en los últimos `days` días.
 * Deduplicada dentro del mismo request con React.cache().
 */
export const getRunPowerForAthlete = cache(async (
  athleteId: string,
  days = DIAS_DE_POTENCIA_DE_CARRERA,
): Promise<RunPowerAnalytics> => {
  // Los 90 días de siempre salen de la fila guardada de los picos (cero lecturas de streams).
  if (days === DIAS_DE_POTENCIA_DE_CARRERA) {
    const r = await leerPicosCalculados(athleteId);
    if (!r.ok) {
      // «Calculando» o un fallo: lo dice la tarjeta de los picos; esta no se pinta.
      if (!r.calculando) console.error("[getRunPowerForAthlete] lectura de picos", r.error);
      return emptyRunPower();
    }
    return r.picos.potenciaCarrera;
  }

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);

  const rows = await actividadesConStreams(athleteId, since.toISOString(), "carrera");
  if (!rows) {
    console.error("[getRunPowerForAthlete] lectura de actividades");
    return emptyRunPower();
  }
  return potenciaDeCarreraDe(rows);
});

/** La analítica de potencia de carrera de unas actividades de carrera con sus streams. */
function potenciaDeCarreraDe(rows: Actividad[]): RunPowerAnalytics {
  const inputs = toMmpInputs(rows);
  if (inputs.length === 0) return emptyRunPower();

  const mmp = computeMmp(inputs);
  const hasPower = mmp.some((p) => p.max_watts > 0);
  if (!hasPower) return emptyRunPower();

  const model = fitPowerDurationModel(mmp);
  const buckets =
    model && model.mFtp > 0
      ? buildPowerZoneBuckets(
          inputs.map((i) => ({ watts: i.watts, bucket_s: i.bucket_s, sampled_at_s: i.sampled_at_s })),
          model.mFtp,
        )
      : [];

  return {
    hasPower,
    activitiesWithPower: inputs.length,
    mmp,
    model,
    powerZoneBuckets: buckets.length > 0 ? buckets : null,
  };
}
