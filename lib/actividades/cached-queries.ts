import "server-only";

import { cache } from "react";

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
  type LecturaCurvaDePotencia,
} from "@/lib/actividades/curva-de-potencia";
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
 * NOTA sparkline (payload): se pide el detalle `streams` COMPLETO (hasta ~7856
 * muestras/h a 1 s en salidas largas) y se reduce a ~24 puntos con
 * `computeActivitySparkline` en `aTarjetaDeActividad`, antes de construir el
 * `ActivityForCard`: nunca llega al árbol de componentes ni al cliente.
 * Acotado por el límite de 30.
 */
export const getActivitiesForAthlete = cache(async (
  athleteId: string,
): Promise<ActivityForCard[]> => {
  const supabase = await createClient();
  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    limite: 30,
    detalle: ["streams"],
  });
  if (!lectura.ok) return [];
  return lectura.actividades.map(aTarjetaDeActividad);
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
  const hoy = new Date().toISOString().slice(0, 10);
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
): Promise<AggregatedZones> => {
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
    return aggregateZones([], metric, discipline);
  }

  const rows: AggregateZoneRow[] = lectura.actividades.map((a) => ({
    sport_type: a.sport_type,
    start_date_local: a.start_date_local,
    hr_zone_buckets: (a.detalle?.hr_zone_buckets as AggregateZoneRow["hr_zone_buckets"]) ?? null,
    power_zone_buckets: (a.detalle?.power_zone_buckets as AggregateZoneRow["power_zone_buckets"]) ?? null,
  }));

  return aggregateZones(rows, metric, discipline);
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
 * Las salidas que solo existen en TrainingPeaks entran sin la MMP de su
 * fichero: esta app no lee `trainingpeaks_mmp` (cuentan como salida sin potencia).
 */
export const getMmpForAthlete = cache(async (
  athleteId: string,
  days = 90,
): Promise<LecturaCurvaDePotencia> => {
  const hoy = new Date().toISOString().slice(0, 10);
  const actual = { desde: diasAntes(hoy, days - 1), hasta: hoy };
  const anterior = { desde: diasAntes(hoy, 2 * days - 1), hasta: diasAntes(hoy, days) };

  const supabase = await createClient();
  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    desde: anterior.desde,
    detalle: ["streams"],
  });
  if (!lectura.ok) {
    console.error("[getMmpForAthlete]", lectura.error);
    return { ok: false, error: lectura.error };
  }

  return {
    ok: true,
    actual: curvaDelRango(lectura.actividades, actual.desde, actual.hasta),
    anterior: curvaDelRango(lectura.actividades, anterior.desde, anterior.hasta),
  };
});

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
  days = 90,
): Promise<RunPowerAnalytics> => {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);

  const rows = await actividadesConStreams(athleteId, since.toISOString(), "carrera");
  if (!rows) {
    console.error("[getRunPowerForAthlete] lectura de actividades");
    return emptyRunPower();
  }

  const inputs = toMmpInputs(rows);
  if (inputs.length === 0) return emptyRunPower();

  const mmp = computeMmp(inputs);
  const hasPower = mmp.some((p) => p.max_watts > 0);
  if (!hasPower) return emptyRunPower();

  const model = fitPowerDurationModel(mmp);
  const buckets =
    model && model.mFtp > 0
      ? buildPowerZoneBuckets(
          inputs.map((i) => ({ watts: i.watts, bucket_s: i.bucket_s })),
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
});
