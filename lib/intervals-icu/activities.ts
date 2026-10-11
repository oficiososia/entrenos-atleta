import "server-only";

/**
 * Traer de intervals.icu lo que el atleta ha entrenado.
 *
 * POR QUÉ, si ya tenemos Strava: porque intervals.icu ya ingiere de Garmin,
 * COROS, Wahoo, Polar, Suunto, Zwift y Concept2. Una sola conexión cubre los
 * relojes que Strava solo ve de rebote. Y porque no conviene que el histórico
 * del atleta cuelgue de una sola plataforma cuyas condiciones se han endurecido
 * (ver la migración `20260821155415_intervals_activities.sql`).
 *
 * NO SUSTITUYE A STRAVA: conviven. Lo que llega por las dos vías se marca como
 * la misma sesión (`matched_strava_id`), no se suma dos veces.
 *
 * El mapeo de campos sale de su OpenAPI (`https://intervals.icu/api/v1/docs`,
 * modelo `Activity`). Se piden solo los campos que se guardan — su API acepta
 * `?fields=` y así la respuesta no trae los 183 campos del modelo entero.
 */

import { icuGet, type IcuFetchResult } from "@/lib/intervals-icu/http";
import type { IcuCredential } from "@/lib/intervals-icu/auth";

/** Lo que pedimos. Menos de lo que ofrece, a propósito. */
const CAMPOS = [
  "id",
  "start_date",
  "start_date_local",
  "type",
  "name",
  "description",
  "distance",
  "moving_time",
  "elapsed_time",
  "total_elevation_gain",
  "average_speed",
  "average_heartrate",
  "max_heartrate",
  "icu_average_watts",
  "icu_weighted_avg_watts",
  "average_cadence",
  "calories",
  "pool_length",
  "trainer",
  "device_name",
  "source",
  "external_id",
  "icu_training_load",
  "icu_intensity",
].join(",");

/** Su forma, tal cual llega. Todo opcional: su API omite lo que no aplica. */
interface RawIcuActivity {
  id?: unknown;
  start_date?: unknown;
  start_date_local?: unknown;
  type?: unknown;
  name?: unknown;
  description?: unknown;
  distance?: unknown;
  moving_time?: unknown;
  elapsed_time?: unknown;
  total_elevation_gain?: unknown;
  average_speed?: unknown;
  average_heartrate?: unknown;
  max_heartrate?: unknown;
  icu_average_watts?: unknown;
  icu_weighted_avg_watts?: unknown;
  average_cadence?: unknown;
  calories?: unknown;
  pool_length?: unknown;
  trainer?: unknown;
  device_name?: unknown;
  source?: unknown;
  external_id?: unknown;
  icu_training_load?: unknown;
  icu_intensity?: unknown;
}

/** Una fila de `intervals_activities`, lista para guardar. */
export interface IcuActivityRow {
  id: string;
  athlete_id: string;
  source: string | null;
  external_id: string | null;
  start_date: string | null;
  start_date_local: string;
  type: string | null;
  name: string | null;
  description: string | null;
  distance_m: number | null;
  moving_time_s: number | null;
  elapsed_time_s: number | null;
  total_elevation_gain: number | null;
  average_speed: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  weighted_average_watts: number | null;
  average_cadence: number | null;
  calories: number | null;
  pool_length: number | null;
  trainer: boolean | null;
  device_name: string | null;
  training_load: number | null;
  intensity: number | null;
}

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function numero(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function entero(v: unknown): number | null {
  const n = numero(v);
  return n === null ? null : Math.round(n);
}

/**
 * Su actividad → nuestra fila. `null` si no trae lo mínimo (id y fecha): una
 * actividad sin cuándo no se puede colocar en ningún calendario ni comparar con
 * nada, y guardarla a medias solo ensucia.
 */
export function toActivityRow(
  raw: RawIcuActivity,
  athleteId: string,
): IcuActivityRow | null {
  const id = texto(raw.id);
  const startLocal = texto(raw.start_date_local);
  if (!id || !startLocal) return null;

  return {
    id,
    athlete_id: athleteId,
    source: texto(raw.source),
    external_id: texto(raw.external_id),
    start_date: texto(raw.start_date),
    start_date_local: startLocal,
    type: texto(raw.type),
    name: texto(raw.name),
    description: texto(raw.description),
    distance_m: numero(raw.distance),
    moving_time_s: entero(raw.moving_time),
    elapsed_time_s: entero(raw.elapsed_time),
    total_elevation_gain: numero(raw.total_elevation_gain),
    average_speed: numero(raw.average_speed),
    average_heartrate: entero(raw.average_heartrate),
    max_heartrate: entero(raw.max_heartrate),
    average_watts: entero(raw.icu_average_watts),
    weighted_average_watts: entero(raw.icu_weighted_avg_watts),
    average_cadence: numero(raw.average_cadence),
    calories: entero(raw.calories),
    pool_length: numero(raw.pool_length),
    trainer: typeof raw.trainer === "boolean" ? raw.trainer : null,
    device_name: texto(raw.device_name),
    training_load: entero(raw.icu_training_load),
    intensity: numero(raw.icu_intensity),
  };
}

/** Actividades del atleta entre dos fechas (`YYYY-MM-DD`, ambas incluidas). */
export async function fetchIcuActivities(input: {
  icuAthleteId: string;
  athleteId: string;
  credential: IcuCredential;
  oldest: string;
  newest: string;
  fetchImpl?: typeof fetch;
}): Promise<IcuFetchResult<IcuActivityRow[]>> {
  const { icuAthleteId, athleteId, credential, oldest, newest, fetchImpl } = input;

  const path =
    `/api/v1/athlete/${encodeURIComponent(icuAthleteId)}/activities` +
    `?oldest=${oldest}&newest=${newest}&fields=${encodeURIComponent(CAMPOS)}`;

  const result = await icuGet<RawIcuActivity[]>(path, credential, fetchImpl);
  if (!result.ok) return result;

  const lista = Array.isArray(result.data) ? result.data : [];
  const filas = lista
    .map((a) => toActivityRow(a, athleteId))
    .filter((r): r is IcuActivityRow => r !== null);

  return { ok: true, data: filas };
}
