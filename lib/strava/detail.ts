import "server-only";

import { createClient } from "@/lib/supabase/server";
import { stravaFetch } from "./client";
import type { ZoneBucket } from "./zones";
import {
  compactarStreams,
  SERIES_STREAMS,
  type StreamsCompactos,
} from "@/lib/actividades/streams";

/* -------------------------------------------------------------------------- */
/* Tipos parciales de la API de Strava                                        */
/* -------------------------------------------------------------------------- */

interface StravaDetailedActivity {
  id: number;
  description?: string | null;
  suffer_score?: number | null;
  device_name?: string | null;
  gear_id?: string | null;
  map?: { summary_polyline?: string | null; polyline?: string | null } | null;
  splits_metric?: unknown;
  best_efforts?: unknown;
  laps?: unknown;
}

interface StravaZoneResponse {
  type: "heartrate" | "power";
  sensor_based?: boolean;
  points?: number;
  custom_zones?: boolean;
  distribution_buckets: ZoneBucket[];
}

interface StravaStreamsResponse {
  [key: string]: { data: number[]; series_type?: string; resolution?: string };
}

interface StravaAthleteZones {
  heart_rate?: { custom_zones?: boolean; zones: { min: number; max: number }[] };
  power?: { zones: { min: number; max: number }[] };
}

interface StravaAthleteStats {
  recent_run_totals?: unknown;
  recent_ride_totals?: unknown;
  recent_swim_totals?: unknown;
  ytd_run_totals?: unknown;
  ytd_ride_totals?: unknown;
  ytd_swim_totals?: unknown;
  all_run_totals?: unknown;
  all_ride_totals?: unknown;
  all_swim_totals?: unknown;
  biggest_ride_distance?: number | null;
  biggest_climb_elevation_gain?: number | null;
}

/**
 * Los streams de Strava (`key_by_type`: `{ heartrate: { data } }`) compactados
 * a 1 s con el compactador COMÚN a las dos fuentes (`lib/actividades/streams.ts`):
 * los de intervals.icu salen con la misma forma, y la curva de potencia, el
 * sparkline y la gráfica no distinguen de dónde vienen.
 */
function resampleStreams(raw: StravaStreamsResponse): StreamsCompactos | null {
  const crudo: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (Array.isArray(v?.data)) crudo[k] = v.data;
  }
  return compactarStreams(crudo);
}

/* -------------------------------------------------------------------------- */
/* Fetch + store                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Trae detalle + zones + streams de UNA actividad y lo persiste.
 * Cuesta ~3 calls a Strava. Pensado para llamar después del sync de summary
 * para las N actividades más recientes.
 */
export async function fetchAndStoreActivityDetail(
  activityId: number,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const [detail, zones, streamsRaw] = await Promise.all([
      stravaFetch<StravaDetailedActivity>(
        `/activities/${activityId}?include_all_efforts=true`,
      ),
      // Best-effort: la RPC hace `coalesce`, así que vacío conserva lo guardado.
      stravaFetch<StravaZoneResponse[]>(`/activities/${activityId}/zones`).catch(
        (e) => {
          console.warn("[strava.detail] zones", activityId, e);
          return [] as StravaZoneResponse[];
        },
      ),
      stravaFetch<StravaStreamsResponse>(
        `/activities/${activityId}/streams?keys=time,${SERIES_STREAMS.join(",")}&key_by_type=true`,
      ).catch((e) => {
        console.warn("[strava.detail] streams", activityId, e);
        return {} as StravaStreamsResponse;
      }),
    ]);

    const hr = zones.find((z) => z.type === "heartrate");
    const power = zones.find((z) => z.type === "power");
    const compact = resampleStreams(streamsRaw);

    const supabase = await createClient();
    const { error } = await supabase.rpc("strava_upsert_activity_details", {
      p_id: activityId,
      p_description: detail.description ?? null,
      p_suffer_score: detail.suffer_score ?? null,
      p_device_name: detail.device_name ?? null,
      p_gear_id: detail.gear_id ?? null,
      p_map_polyline:
        detail.map?.summary_polyline ?? detail.map?.polyline ?? null,
      p_hr_zone_buckets: hr?.distribution_buckets ?? null,
      p_power_zone_buckets: power?.distribution_buckets ?? null,
      p_splits_metric: (detail.splits_metric as unknown) ?? null,
      p_best_efforts: (detail.best_efforts as unknown) ?? null,
      p_streams: (compact as unknown) ?? null,
      p_laps: (detail.laps as unknown) ?? null,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Trae zonas + stats del atleta y persiste. */
export async function fetchAndStoreAthleteMeta(): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const supabase = await createClient();

    // Best-effort: `strava_upsert_athlete_meta` hace `coalesce` con lo que ya
    // había, así que un `null` aquí CONSERVA las zonas guardadas en vez de
    // borrarlas. Lo que no puede es ser mudo.
    const zones = await stravaFetch<StravaAthleteZones>("/athlete/zones").catch(
      (e) => {
        console.warn("[strava.detail] /athlete/zones", e);
        return null;
      },
    );

    // Para /athletes/{id}/stats necesitamos el strava_athlete_id de la conexion
    const { data: statusData, error: statusError } = await supabase.rpc("strava_status");
    if (statusError) console.warn("[strava.detail] strava_status", statusError.message);
    const stravaAthleteId = (statusData ?? [])[0]?.strava_athlete_id as
      | number
      | null
      | undefined;

    let stats: StravaAthleteStats | null = null;
    if (stravaAthleteId) {
      stats = await stravaFetch<StravaAthleteStats>(
        `/athletes/${stravaAthleteId}/stats`,
      ).catch((e) => {
        console.warn("[strava.detail] /athletes/{id}/stats", e);
        return null;
      });
    }

    const { error } = await supabase.rpc("strava_upsert_athlete_meta", {
      p_hr_zones: (zones?.heart_rate as unknown) ?? null,
      p_power_zones: (zones?.power as unknown) ?? null,
      p_stats: (stats as unknown) ?? null,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
