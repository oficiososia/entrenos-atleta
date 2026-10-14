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
import { sportToDiscipline } from "@/lib/strava/discipline";
import type { Actividad } from "@/lib/actividades/fusion";
import { leerActividades, type ClienteActividades } from "@/lib/actividades/leer";

/**
 * Helpers para el feed de ACTIVIDADES del atleta — de cualquier fuente (Strava
 * o intervals.icu, ya fundidas por `lib/actividades/leer.ts`): lista, zonas,
 * curva de potencia, mejores esfuerzos y potencia de carrera.
 *
 * Diseño:
 * - Cada función recibe `athleteId` como argumento para filtrar explícitamente.
 * - Usan `createClient()` (cliente anon con la sesión del atleta), nunca un
 *   cliente con service role: RLS filtra por `auth.uid()` y el filtro
 *   `.eq("athlete_id", athleteId)` es una defensa adicional en profundidad.
 * - `React.cache()` deduplica llamadas dentro del mismo render tree (mismo request).
 *   No hay caché cross-request — las Suspense boundaries proveen la UX progresiva.
 */

export function stravaAthleteTag(athleteId: string): string {
  return `strava:athlete:${athleteId}`;
}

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
  const lectura = await leerActividades(supabase as ClienteActividades, {
    athleteIds: [athleteId],
    limite: 30,
    detalle: ["streams"],
  });
  if (!lectura.ok) return [];
  return lectura.actividades.map(aTarjetaDeActividad);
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

  const lectura = await leerActividades(supabase as ClienteActividades, {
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
 * Phase C2 — Mean Maximal Power curve & aggregated Best Efforts.
 *
 * NOTA performance: cargamos `streams` (jsonb) de cada actividad ciclista
 * en los últimos `days` × 2 (current + previous). El campo es voluminoso —
 * típicamente ~120 buckets de 30s para una salida de 1h (~480 bytes serializados
 * por stream). 90 days × ~1-2 activities/day = ~120 streams → ~50KB total.
 * Manejable para Postgres; el bottleneck real sería deserialización en Node.
 * -------------------------------------------------------------------------- */

function toMmpInputs(actividades: readonly Actividad[]): MmpStreamInput[] {
  const out: MmpStreamInput[] = [];
  for (const a of actividades) {
    const s = a.detalle?.streams;
    if (!s || !Array.isArray(s.watts) || s.watts.length === 0) continue;
    if (!Number.isFinite(s.bucket_s) || s.bucket_s <= 0) continue;
    out.push({
      activity_id: a.id,
      start_date_local: a.start_date_local,
      bucket_s: s.bucket_s,
      watts: s.watts,
    });
  }
  return out;
}

/** Las actividades con streams de una disciplina desde una fecha (o `null` si la lectura falla). */
async function actividadesConStreams(
  athleteId: string,
  desde: string,
  disciplina: "ciclismo" | "carrera",
): Promise<Actividad[] | null> {
  const supabase = await createClient();
  const lectura = await leerActividades(supabase as ClienteActividades, {
    athleteIds: [athleteId],
    desde,
    detalle: ["streams"],
  });
  if (!lectura.ok) return null;
  return lectura.actividades.filter((a) => sportToDiscipline(a.sport_type) === disciplina);
}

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
  const now = new Date();
  const currentSince = new Date(now);
  currentSince.setUTCDate(currentSince.getUTCDate() - days);
  const previousSince = new Date(now);
  previousSince.setUTCDate(previousSince.getUTCDate() - days * 2);

  // Solo ciclismo (las únicas con vatios fiables).
  const rows = await actividadesConStreams(athleteId, previousSince.toISOString(), "ciclismo");
  if (!rows) {
    console.error("[getMmpForAthlete] lectura de actividades");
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

  const lectura = await leerActividades(supabase as ClienteActividades, {
    athleteIds: [athleteId],
    desde: since.toISOString(),
    detalle: ["best_efforts"],
  });
  if (!lectura.ok) {
    console.error("[getBestEffortsForAthlete]", lectura.error);
    return [];
  }

  const rows: BestEffortRow[] = lectura.actividades
    .filter((a) => sportToDiscipline(a.sport_type) === "carrera")
    .map((a) => {
      const be = a.detalle?.best_efforts;
      return {
        activity_id: a.id,
        start_date_local: a.start_date_local,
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
