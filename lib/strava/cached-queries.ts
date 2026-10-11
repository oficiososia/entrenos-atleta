import "server-only";

import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getAccessToken } from "@/lib/strava/client";
import {
  fetchAthleteStats,
  parseAthleteTotals,
  type AthleteTotals,
} from "@/lib/strava/stats";
import { getAthletePmcForecast } from "@/lib/strava/metrics-sql";
import type { PmcPoint } from "@/lib/strava/metrics";
import type { ActivityForCard } from "@/components/strava/activity-card";
import type { AthleteStats } from "@/components/strava/athlete-stats-header";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import {
  aggregateZones,
  type AggregatedZones,
  type AggregateZoneRow,
  type ZoneMetric,
} from "@/lib/strava/zones-aggregate";
import {
  computeMmp,
  type MmpPoint,
  type MmpStreamInput,
  STANDARD_WINDOWS_S,
} from "@/lib/strava/mmp";
import {
  fitPowerDurationModel,
  type PdcModel,
} from "@/lib/strava/power-duration";
import {
  buildPowerZoneBuckets,
  type ZoneBucket,
} from "@/lib/strava/zones";
import {
  computeBestEffortsAggregated,
  type AggregatedBestEffort,
  type BestEffortRow,
} from "@/lib/strava/best-efforts-aggregate";
import {
  computeActivitySparkline,
  type SparklineStreams,
} from "@/lib/strava/sparkline";

/**
 * Helpers para el feed Strava del atleta.
 *
 * Diseño:
 * - Cada función recibe `athleteId` como argumento para filtrar explícitamente.
 * - Usan `createClient()` (cliente anon con la sesión del atleta), nunca un
 *   cliente con service role: RLS filtra por `auth.uid()` y el filtro
 *   `.eq("athlete_id", athleteId)` es una defensa adicional en profundidad.
 * - `React.cache()` deduplica llamadas dentro del mismo render tree (mismo request).
 *   No hay caché cross-request — las Suspense boundaries proveen la UX progresiva.
 */

const ACTIVITY_FIELDS =
  "id, name, sport_type, start_date_local, distance_m, moving_time_s, " +
  "total_elevation_gain, average_speed_ms, average_heartrate, max_heartrate, " +
  "average_watts, max_watts, calories, has_heartrate, " +
  "matched_assignment_id, manual_pair";

export function stravaAthleteTag(athleteId: string): string {
  return `strava:athlete:${athleteId}`;
}

type ActivitySparklineDetailsRow = { streams: SparklineStreams | null };

/**
 * Fila cruda de `strava_activities` con el embed de detalle usado SOLO para
 * calcular el sparkline — nunca se devuelve tal cual (ver el `.map` de abajo).
 */
type ActivityRowWithDetails = ActivityForCard & {
  strava_activity_details:
    | ActivitySparklineDetailsRow
    | ActivitySparklineDetailsRow[]
    | null;
};

/**
 * Lista las últimas 30 actividades del atleta para el feed.
 * Deduplicada dentro del mismo request con React.cache().
 *
 * NOTA sparkline (payload): el embed trae el `streams` COMPLETO de
 * `strava_activity_details` (mismo patrón que `getMmpForAthlete` /
 * `getRunPowerForAthlete` más abajo, ya en uso en este fichero) en vez de
 * proyectar solo heartrate/watts/velocity_smooth en la propia query: no hay
 * forma verificable de expresar "coalesce entre 3 claves jsonb" en la
 * sintaxis `select` de PostgREST sin poder probarlo contra el endpoint real
 * (un alias mal formado tumbaría TODA la lista, no solo el sparkline — ver
 * `if (error || !data) return []`). El array crudo (hasta ~7856 muestras/h a
 * 1s de resolución en salidas largas) vive solo dentro de esta función: se
 * reduce a ~24 puntos con `computeActivitySparkline` y se descarta el resto
 * antes de construir el `ActivityForCard` que sale de aquí — nunca llega al
 * árbol de componentes ni al cliente. Acotado además por el `.limit(30)` y
 * por cuántas de esas 30 tengan siquiera fila de detalle (12/54 hoy).
 */
export const getActivitiesForAthlete = cache(async (
  athleteId: string,
): Promise<ActivityForCard[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select(`${ACTIVITY_FIELDS}, strava_activity_details ( streams )`)
    .eq("athlete_id", athleteId)
    .order("start_date_local", { ascending: false })
    .limit(30);
  if (error || !data) return [];

  return (data as ActivityRowWithDetails[]).map((row) => {
    const { strava_activity_details, ...activity } = row;
    const det = Array.isArray(strava_activity_details)
      ? strava_activity_details[0]
      : strava_activity_details;
    return {
      ...activity,
      sparkline: computeActivitySparkline(det?.streams ?? null),
    };
  });
});

/**
 * Stats agregados del atleta (recent/ytd/all-time totals) que vienen del meta.
 * Deduplicada dentro del mismo request con React.cache().
 */
export const getAthleteStatsForAthlete = cache(async (
  athleteId: string,
): Promise<AthleteStats | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_athlete_meta")
    .select("stats")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  // `null` solo oculta la cabecera de totales (no afirma nada), pero el fallo
  // tiene que quedar registrado.
  if (error) {
    console.error("[getAthleteStatsForAthlete]", error);
    return null;
  }
  return (data?.stats as AthleteStats | null) ?? null;
});

/* --------------------------------------------------------------------------
 * Totales del atleta — `GET /athletes/{id}/stats`.
 *
 * Es la única fuente del "de siempre": nosotros solo sincronizamos una ventana
 * de actividades, así que el histórico completo lo tiene Strava y nadie más.
 *
 * CACHÉ (generosa a propósito): estos totales se mueven poco y los límites de
 * Strava son 200 req/15min y 2000/día para TODA la app, no por atleta. Por eso:
 *   - `'use cache'` con `cacheLife` largo (revalida a las 6 h, expira al día).
 *   - `cacheTag(stravaAthleteTag(athleteId))`: el webhook ya llama a
 *     `revalidateTag(tag, "max")` cuando entra/cambia una actividad, así que los
 *     totales se refrescan solos tras entrenar sin que preguntemos más veces.
 *   - Un fallo (429/red) se cachea con perfil corto: reintentamos pronto, pero
 *     no en cada request.
 *
 * El token y el `strava_athlete_id` se resuelven FUERA del scope cacheado: un
 * `'use cache'` no puede invocar `cookies()` (ni vía el cliente Supabase SSR).
 * El token va como argumento y por tanto forma parte de la cache key: cuando
 * Strava lo rota (cada ~6 h) se paga UNA llamada extra. Asumido.
 *
 * NOTA de despliegue: en serverless la caché de `'use cache'` es memoria del
 * proceso y puede no sobrevivir entre requests. Si algún día apretaran los
 * rate limits, el salto es `'use cache: remote'` (mismo código, cache handler
 * de la plataforma) — ver docs de Next, "When remote caching makes sense".
 * -------------------------------------------------------------------------- */

/** Perfil largo: 1 h fresco en cliente, revalida a las 6 h, expira al día. */
const TOTALS_CACHE_PROFILE = {
  stale: 60 * 60,
  revalidate: 60 * 60 * 6,
  expire: 60 * 60 * 24,
};

export type AthleteTotalsResult =
  /** El atleta no tiene Strava conectado: la sección ni aparece. */
  | { state: "disconnected" }
  /** Conectado, pero ahora mismo no hay totales que enseñar sin inventar. */
  | { state: "unavailable" }
  | {
      state: "ok";
      totals: AthleteTotals;
      /** `strava` = recién leído de la API; `stored` = foto del último sync. */
      source: "strava" | "stored";
      /** ISO del momento al que corresponden los datos (null si no consta). */
      asOf: string | null;
    };

/**
 * Llamada cacheada a Strava. Devuelve `null` si la API falló — el llamante
 * degrada a la foto guardada.
 */
async function fetchAthleteTotalsCached(
  athleteId: string,
  stravaAthleteId: number,
  accessToken: string,
): Promise<{ totals: AthleteTotals | null; fetchedAt: string } | null> {
  "use cache";
  cacheTag(stravaAthleteTag(athleteId));

  try {
    const raw = await fetchAthleteStats(stravaAthleteId, accessToken);
    cacheLife(TOTALS_CACHE_PROFILE);
    // Guardamos ya parseado: la entrada de caché ocupa lo mínimo.
    return { totals: parseAthleteTotals(raw), fetchedAt: new Date().toISOString() };
  } catch (err) {
    console.error("[getAthleteTotalsForAthlete] GET /athletes/{id}/stats", err);
    cacheLife("minutes");
    return null;
  }
}

/** Última foto de totales que dejó el sync en `strava_athlete_meta.stats`. */
async function readStoredTotals(
  athleteId: string,
): Promise<AthleteTotalsResult | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_athlete_meta")
    .select("stats, updated_at")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  // Último recurso tras fallar Strava: `null` acaba en `unavailable`, que es
  // exactamente lo que es. Se registra para que no sea un fallo mudo.
  if (error) {
    console.error("[readStoredTotals]", error);
    return null;
  }

  const totals = parseAthleteTotals(data?.stats ?? null);
  if (!totals) return null;
  return {
    state: "ok",
    totals,
    source: "stored",
    asOf: data?.updated_at ?? null,
  };
}

/**
 * Totales por disciplina del atleta (4 semanas / año / siempre).
 *
 * Degradación honesta, en este orden:
 *   1. Sin conexión Strava → `disconnected` (la sección no se pinta).
 *   2. Strava responde → esos totales.
 *   3. Strava falla (429, red, token) → la foto guardada por el último sync,
 *      etiquetada como tal con su fecha.
 *   4. Ni una cosa ni otra → `unavailable`, con vacío explicado. Nunca ceros.
 */
export const getAthleteTotalsForAthlete = cache(async (
  athleteId: string,
): Promise<AthleteTotalsResult> => {
  const supabase = await createClient();

  const { data: statusRows, error } = await supabase.rpc("strava_status");
  if (error) console.error("[getAthleteTotalsForAthlete] strava_status", error);
  const status = (statusRows ?? [])[0];
  if (!status?.connected || !status.strava_athlete_id) {
    return { state: "disconnected" };
  }

  // Fuera del scope cacheado: puede refrescar el token contra Strava y
  // persistirlo (RPC `strava_update_tokens`).
  let token: string | null = null;
  try {
    token = await getAccessToken();
  } catch (err) {
    console.error("[getAthleteTotalsForAthlete] getAccessToken", err);
  }

  if (token) {
    const live = await fetchAthleteTotalsCached(
      athleteId,
      status.strava_athlete_id,
      token,
    );
    if (live?.totals) {
      return {
        state: "ok",
        totals: live.totals,
        source: "strava",
        asOf: live.fetchedAt,
      };
    }
    // `live` no-null con `totals` null = Strava contestó y el atleta no tiene
    // NADA registrado. No hay foto mejor que buscar.
    if (live) return { state: "unavailable" };
  }

  return (await readStoredTotals(athleteId)) ?? { state: "unavailable" };
});

/**
 * PMC histórico + forecast a partir de assignments planificados.
 * Deduplicada dentro del mismo request con React.cache().
 *
 * NOTA: el forecast también depende de cambios en planificación (assignments).
 */
export const getPmcForecastForAthlete = cache(async (
  athleteId: string,
  historicalDays = 30,
  futureDays = 60,
): Promise<{ historical: PmcPoint[]; forecast: PmcPoint[] }> => {
  const supabase = await createClient();
  return getAthletePmcForecast(supabase, athleteId, historicalDays, futureDays);
});

/**
 * Tiempo-en-zonas agregado para un atleta sobre los últimos `days` días
 * (use `9999` para "All"). Filtra por disciplina y métrica.
 *
 * NOTA: lee `strava_activity_details` (PK `activity_id`) join lógico con
 * `strava_activities` para filtrar por `athlete_id` y rango temporal.
 * RLS filtra por `auth.uid()` adicionalmente.
 */
export const getZonesAggregateForAthlete = cache(async (
  athleteId: string,
  days: number,
  metric: ZoneMetric,
  discipline: DisciplineCode | "all",
): Promise<AggregatedZones> => {
  const supabase = await createClient();

  // Query: las filas necesarias vienen de strava_activities (athlete_id +
  // sport_type + start_date_local) y de strava_activity_details (buckets).
  // Hacemos el embed inverso desde activities → details para poder filtrar
  // por athlete_id y start_date_local en una sola RPC.
  let query = supabase
    .from("strava_activities")
    .select(
      "sport_type, start_date_local, strava_activity_details ( hr_zone_buckets, power_zone_buckets )",
    )
    .eq("athlete_id", athleteId)
    .order("start_date_local", { ascending: false });

  if (days < 9999) {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - days);
    query = query.gte("start_date_local", since.toISOString());
  }

  const { data, error } = await query;
  if (error || !data) {
    if (error) console.error("[getZonesAggregateForAthlete]", error);
    return aggregateZones([], metric, discipline);
  }

  type Joined = {
    sport_type: string | null;
    start_date_local: string;
    strava_activity_details:
      | { hr_zone_buckets: unknown; power_zone_buckets: unknown }
      | { hr_zone_buckets: unknown; power_zone_buckets: unknown }[]
      | null;
  };

  const rows: AggregateZoneRow[] = (data as Joined[]).map((r) => {
    // El embed puede venir como objeto o array (depende de cardinalidad
    // inferida). Normalizamos a un único registro de details o null.
    const detRaw = Array.isArray(r.strava_activity_details)
      ? r.strava_activity_details[0]
      : r.strava_activity_details;
    return {
      sport_type: r.sport_type,
      start_date_local: r.start_date_local,
      hr_zone_buckets:
        (detRaw?.hr_zone_buckets as AggregateZoneRow["hr_zone_buckets"]) ??
        null,
      power_zone_buckets:
        (detRaw?.power_zone_buckets as AggregateZoneRow["power_zone_buckets"]) ??
        null,
    };
  });

  return aggregateZones(rows, metric, discipline);
});

/* --------------------------------------------------------------------------
 * Phase C2 — Mean Maximal Power curve & aggregated Best Efforts.
 *
 * NOTA performance: cargamos `streams` (jsonb) de cada actividad ciclista
 * en los últimos `days` × 2 (current + previous). El campo es voluminoso —
 * típicamente ~120 buckets de 30s para una salida de 1h (~480 bytes serializados
 * por stream). 90 days × ~1-2 activities/day = ~120 streams → ~50KB total.
 * Manejable para Postgres; el bottleneck real sería deserialización en Node.
 * -------------------------------------------------------------------------- */

interface CompactStreamsShape {
  bucket_s: number;
  sampled_at_s: number[];
  watts?: number[];
  heartrate?: number[];
  velocity_smooth?: number[];
}

interface MmpRowRaw {
  id: number;
  sport_type: string | null;
  start_date_local: string;
  strava_activity_details:
    | { streams: CompactStreamsShape | null }
    | { streams: CompactStreamsShape | null }[]
    | null;
}

function extractStreams(
  row: MmpRowRaw,
): CompactStreamsShape | null {
  const det = Array.isArray(row.strava_activity_details)
    ? row.strava_activity_details[0]
    : row.strava_activity_details;
  return det?.streams ?? null;
}

function toMmpInputs(rows: MmpRowRaw[]): MmpStreamInput[] {
  const out: MmpStreamInput[] = [];
  for (const r of rows) {
    const s = extractStreams(r);
    if (!s || !Array.isArray(s.watts) || s.watts.length === 0) continue;
    if (!Number.isFinite(s.bucket_s) || s.bucket_s <= 0) continue;
    out.push({
      activity_id: r.id,
      start_date_local: r.start_date_local,
      bucket_s: s.bucket_s,
      watts: s.watts,
    });
  }
  return out;
}

const CYCLING_SPORTS = [
  "Ride",
  "VirtualRide",
  "GravelRide",
  "MountainBikeRide",
  "EBikeRide",
  "EMountainBikeRide",
];

const RUNNING_SPORTS = ["Run", "TrailRun", "VirtualRun"];

/**
 * Curva MMP del atleta para los últimos `days` días (current) y los `days`
 * anteriores (previous) para comparación.
 *
 * Solo actividades de ciclismo (las únicas con watts confiable). Si no hay
 * actividades con potencia, devuelve listas con `max_watts=0` en todos los
 * windows — el componente trata eso como empty state.
 */
export const getMmpForAthlete = cache(async (
  athleteId: string,
  days = 90,
): Promise<{ current: MmpPoint[]; previous: MmpPoint[] }> => {
  const supabase = await createClient();

  const now = new Date();
  const currentSince = new Date(now);
  currentSince.setUTCDate(currentSince.getUTCDate() - days);
  const previousSince = new Date(now);
  previousSince.setUTCDate(previousSince.getUTCDate() - days * 2);

  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "id, sport_type, start_date_local, strava_activity_details ( streams )",
    )
    .eq("athlete_id", athleteId)
    .in("sport_type", CYCLING_SPORTS)
    .gte("start_date_local", previousSince.toISOString())
    .order("start_date_local", { ascending: false });

  if (error || !data) {
    if (error) console.error("[getMmpForAthlete]", error);
    return {
      current: STANDARD_WINDOWS_S.map((w) => ({
        duration_s: w,
        max_watts: 0,
        achieved_in_activity_id: null,
        achieved_at: null,
        degraded: false,
      })),
      previous: STANDARD_WINDOWS_S.map((w) => ({
        duration_s: w,
        max_watts: 0,
        achieved_in_activity_id: null,
        achieved_at: null,
        degraded: false,
      })),
    };
  }

  const rows = data as MmpRowRaw[];
  const currentIso = currentSince.toISOString();
  const currentRows = rows.filter((r) => r.start_date_local >= currentIso);
  const previousRows = rows.filter((r) => r.start_date_local < currentIso);

  const current = computeMmp(toMmpInputs(currentRows));
  const previous = computeMmp(toMmpInputs(previousRows));
  return { current, previous };
});

/**
 * Best efforts agregados (running) del atleta en los últimos `days` días.
 * Devuelve sorted por distancia ascendente.
 */
export const getBestEffortsForAthlete = cache(async (
  athleteId: string,
  days = 90,
): Promise<AggregatedBestEffort[]> => {
  const supabase = await createClient();
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);

  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "id, sport_type, start_date_local, strava_activity_details ( best_efforts )",
    )
    .eq("athlete_id", athleteId)
    .in("sport_type", RUNNING_SPORTS)
    .gte("start_date_local", since.toISOString())
    .order("start_date_local", { ascending: false });

  if (error || !data) {
    if (error) console.error("[getBestEffortsForAthlete]", error);
    return [];
  }

  type Joined = {
    id: number;
    start_date_local: string;
    sport_type: string | null;
    strava_activity_details:
      | { best_efforts: unknown }
      | { best_efforts: unknown }[]
      | null;
  };

  const rows: BestEffortRow[] = (data as Joined[]).map((r) => {
    const det = Array.isArray(r.strava_activity_details)
      ? r.strava_activity_details[0]
      : r.strava_activity_details;
    const be = det?.best_efforts;
    return {
      activity_id: r.id,
      start_date_local: r.start_date_local,
      best_efforts: Array.isArray(be)
        ? (be as { name: string; distance: number; moving_time: number }[])
        : null,
    };
  });

  return computeBestEffortsAggregated(rows);
});

/* --------------------------------------------------------------------------
 * Potencia de CARRERA (Stryd u otro potenciómetro de footpod).
 *
 * Strava sí sincroniza el stream de `watts` para carrera (ver detail.ts), pero
 * NO expone zonas de potencia de carrera vía /activities/{id}/zones (solo bici).
 * Aquí reconstruimos la analítica de potencia de carrera del atleta:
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
  const supabase = await createClient();
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);

  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "id, sport_type, start_date_local, strava_activity_details ( streams )",
    )
    .eq("athlete_id", athleteId)
    .in("sport_type", RUNNING_SPORTS)
    .gte("start_date_local", since.toISOString())
    .order("start_date_local", { ascending: false });

  if (error || !data) {
    if (error) console.error("[getRunPowerForAthlete]", error);
    return emptyRunPower();
  }

  const inputs = toMmpInputs(data as MmpRowRaw[]);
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
