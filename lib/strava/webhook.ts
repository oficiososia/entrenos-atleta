import "server-only";

import { revalidateTag } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";
import { refreshToken, STRAVA_API_BASE } from "./oauth";
import { stravaAthleteTag } from "./cached-queries";

/* -------------------------------------------------------------------------- */
/* Tipos del evento de Strava                                                 */
/* -------------------------------------------------------------------------- */

export interface StravaWebhookEvent {
  aspect_type: "create" | "update" | "delete";
  event_time: number;
  object_id: number;
  object_type: "activity" | "athlete";
  owner_id: number;
  subscription_id: number;
  updates?: Record<string, string | undefined>;
}

interface ConnRow {
  athlete_id: string;
  strava_athlete_id: number;
  access_token: string;
  refresh_token: string;
  expires_at: string;
}

interface StravaDetailedActivity {
  id: number;
  start_date: string;
  start_date_local: string;
  name: string | null;
  sport_type: string | null;
  distance: number | null;
  moving_time: number | null;
  elapsed_time: number | null;
  total_elevation_gain: number | null;
  average_speed: number | null;
  max_speed: number | null;
  average_cadence: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  weighted_average_watts: number | null;
  max_watts: number | null;
  kilojoules: number | null;
  calories: number | null;
  has_heartrate: boolean | null;
  trainer: boolean | null;
  commute: boolean | null;
  device_watts: boolean | null;
  pool_length: number | null;
  average_swim_cadence: number | null;
  description: string | null;
  suffer_score: number | null;
  device_name: string | null;
  gear_id: string | null;
  map: { summary_polyline?: string | null; polyline?: string | null } | null;
  splits_metric: unknown;
  best_efforts: unknown;
  laps: unknown;
}

interface StravaZoneResponse {
  type: "heartrate" | "power";
  distribution_buckets: Array<{ min: number; max: number; time: number }>;
}

interface StravaStreams {
  [key: string]: { data: number[] };
}

/* -------------------------------------------------------------------------- */
/* Helpers Strava                                                             */
/* -------------------------------------------------------------------------- */

async function stravaApi<T>(token: string, path: string): Promise<T> {
  const url = path.startsWith("http") ? path : `${STRAVA_API_BASE}${path}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Strava ${res.status} ${path}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

const BUCKET_SECONDS = 30;
const STREAM_KEYS = [
  "heartrate",
  "watts",
  "velocity_smooth",
  "altitude",
  "cadence",
  "grade_smooth",
] as const;
type StreamKey = (typeof STREAM_KEYS)[number];

interface CompactStreams {
  bucket_s: number;
  sampled_at_s: number[];
  heartrate?: number[];
  watts?: number[];
  velocity_smooth?: number[];
  altitude?: number[];
  cadence?: number[];
  grade_smooth?: number[];
}

function resampleStreams(raw: StravaStreams): CompactStreams | null {
  const time = raw.time?.data;
  if (!time || time.length === 0) return null;
  const seen = STREAM_KEYS.filter(
    (k) => raw[k]?.data?.length === time.length,
  ) as StreamKey[];
  const buckets: number[] = [];
  const acc: Record<string, { sum: number; count: number }[]> = {};
  for (const k of seen) acc[k] = [];
  let current = -1;
  for (let i = 0; i < time.length; i++) {
    const b = Math.floor(time[i] / BUCKET_SECONDS);
    if (b !== current) {
      buckets.push(b * BUCKET_SECONDS);
      for (const k of seen) acc[k].push({ sum: 0, count: 0 });
      current = b;
    }
    const last = buckets.length - 1;
    for (const k of seen) {
      const v = raw[k].data[i];
      if (typeof v === "number" && !Number.isNaN(v)) {
        acc[k][last].sum += v;
        acc[k][last].count += 1;
      }
    }
  }
  const out: CompactStreams = { bucket_s: BUCKET_SECONDS, sampled_at_s: buckets };
  const w = out as unknown as Record<string, unknown>;
  for (const k of seen) {
    w[k] = acc[k].map((b) =>
      b.count > 0 ? +(b.sum / b.count).toFixed(2) : Number.NaN,
    );
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Token management (service-role)                                            */
/* -------------------------------------------------------------------------- */

type AdminSupabase = ReturnType<typeof createAdminClient>;

/**
 * Lee la conexión del owner SIN tocar la red. Separado de `ensureFreshToken`
 * a propósito: el webhook necesita saber de qué atleta es el evento *antes* de
 * decidir si vale la pena gastar llamadas a Strava (ver dedup en
 * `wasSyncedRecently`). Refrescar el token de un evento que vamos a descartar
 * sería justo el gasto que intentamos evitar.
 */
async function loadConnection(
  supabase: AdminSupabase,
  stravaAthleteId: number,
): Promise<ConnRow | null> {
  const { data, error } = await supabase
    .from("strava_connections")
    .select(
      "athlete_id, strava_athlete_id, access_token, refresh_token, expires_at",
    )
    .eq("strava_athlete_id", stravaAthleteId)
    .maybeSingle();
  if (error || !data) return null;
  return data as ConnRow;
}

/** Devuelve la conexión con un access_token válido, refrescándolo si caduca ya. */
async function ensureFreshToken(
  supabase: AdminSupabase,
  row: ConnRow,
): Promise<ConnRow> {
  const stravaAthleteId = row.strava_athlete_id;
  if (new Date(row.expires_at).getTime() > Date.now() + 60_000) return row;

  // Refresh
  const fresh = await refreshToken(row.refresh_token);
  const newExpiresAt = new Date(fresh.expires_at * 1000).toISOString();
  await supabase
    .from("strava_connections")
    .update({
      access_token: fresh.access_token,
      refresh_token: fresh.refresh_token,
      expires_at: newExpiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq("strava_athlete_id", stravaAthleteId);
  return {
    ...row,
    access_token: fresh.access_token,
    refresh_token: fresh.refresh_token,
    expires_at: newExpiresAt,
  };
}

/**
 * Resuelve el `athlete_id` interno a partir del `owner_id` de Strava sin tocar
 * los tokens (evita un refresh innecesario para operaciones destructivas como
 * delete/deauth). Devuelve null si NO hay conexión para ese owner_id.
 *
 * Es la pieza de AUTORIZACIÓN del webhook: Strava no firma los eventos, así que
 * la única defensa contra eventos forjados (los object_id/owner_id son
 * enumerables) es no actuar sobre owners desconocidos y acotar cada borrado al
 * atleta dueño de la conexión.
 */
async function resolveConnectionAthleteId(
  supabase: AdminSupabase,
  stravaAthleteId: number,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("strava_connections")
    .select("athlete_id")
    .eq("strava_athlete_id", stravaAthleteId)
    .maybeSingle();
  if (error || !data) return null;
  return (data as { athlete_id: string }).athlete_id;
}

/* -------------------------------------------------------------------------- */
/* Idempotencia del re-fetch                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Ventana de idempotencia (ms) para el trabajo caro de `create|update`.
 *
 * Por qué existe: sincronizar una actividad cuesta 3 llamadas a Strava (detail
 * + zones + streams) contra un límite de 200/15min y 2000/día. Y el mismo
 * `object_id` nos puede llegar varias veces seguidas por dos motivos:
 *   1. Reintentos: Strava reintenta el evento hasta 3 veces si no ve un 200 en
 *      <2s (ya lo evitamos respondiendo antes de procesar, pero un cold start
 *      o un hipo de plataforma todavía puede disparar uno).
 *   2. "Varios eventos por guardado": un único guardado del atleta genera
 *      varios eventos porque Strava actualiza atributos de forma asíncrona.
 * Sin freno, cada duplicado multiplica ×3 el consumo de rate limit.
 *
 * Por qué 60s: es un orden de magnitud más que la ráfaga (reintentos y eventos
 * del mismo guardado llegan en segundos) y un orden de magnitud menos que el
 * tiempo humano de volver a Strava a editar la actividad. Y es un techo duro:
 * pasada la ventana SIEMPRE se re-sincroniza, así que ningún desfase de reloj
 * ni error de lógica puede dejar datos rancios de forma permanente.
 */
const SYNC_DEDUPE_WINDOW_MS = 60_000;

/**
 * ¿Este evento es un duplicado de un trabajo que acabamos de hacer?
 *
 * Exige DOS condiciones (AND), y la segunda es la que protege las ediciones
 * legítimas:
 *
 *  1. `fetched_at` dentro de `SYNC_DEDUPE_WINDOW_MS` → el trabajo caro se hizo
 *     hace nada.
 *  2. `fetched_at >= event_time` → nuestra foto de la actividad es POSTERIOR al
 *     instante en que Strava generó el evento, luego ya incluye lo que el
 *     evento anuncia.
 *
 * La condición (2) es lo que distingue un REINTENTO de una EDICIÓN POSTERIOR:
 * un reintento repite el `event_time` original (siempre anterior a nuestro
 * fetch, porque fetcheamos *después* de recibirlo), mientras que una edición
 * real del atleta trae un `event_time` nuevo y mayor que `fetched_at`. Por eso
 * una edición legítima NUNCA se descarta, ni siquiera si llega 5 segundos
 * después de la creación — sólo se descarta lo que ya está reflejado.
 *
 * Fail-open: ante cualquier error/lectura rara devolvemos `false`. El dedup es
 * un ahorro, nunca puede impedir una sincronización.
 */
async function wasSyncedRecently(
  supabase: AdminSupabase,
  activityId: number,
  athleteId: string,
  eventTimeSeconds: number,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("strava_activities")
    .select("fetched_at")
    .eq("id", activityId)
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (error || !data) return false;

  const fetchedAtMs = new Date(
    (data as { fetched_at: string | null }).fetched_at ?? "",
  ).getTime();
  if (!Number.isFinite(fetchedAtMs)) return false;

  // (1) ventana: negativo = fetched_at en el futuro (reloj raro) → procesamos.
  const ageMs = Date.now() - fetchedAtMs;
  if (ageMs < 0 || ageMs >= SYNC_DEDUPE_WINDOW_MS) return false;

  // (2) nuestra foto ya es posterior al evento. NaN (event_time ausente en un
  // evento forjado/malformado) hace false la comparación → procesamos.
  return fetchedAtMs >= eventTimeSeconds * 1000;
}

/* -------------------------------------------------------------------------- */
/* Upsert de actividad completa (summary + detail + zones + streams)          */
/* -------------------------------------------------------------------------- */

async function syncActivityFromStrava(
  supabase: AdminSupabase,
  conn: ConnRow,
  activityId: number,
): Promise<void> {
  // 1) Detail (incluye campos summary + description, splits, best_efforts, laps, map)
  const detail = await stravaApi<StravaDetailedActivity>(
    conn.access_token,
    `/activities/${activityId}?include_all_efforts=true`,
  );

  // 2) Upsert summary (bypass RLS via service role)
  const { error: aErr } = await supabase.from("strava_activities").upsert({
    id: detail.id,
    athlete_id: conn.athlete_id,
    start_date: detail.start_date,
    start_date_local: detail.start_date_local,
    name: detail.name ?? null,
    sport_type: detail.sport_type ?? null,
    distance_m: detail.distance ?? null,
    moving_time_s: detail.moving_time ?? null,
    elapsed_time_s: detail.elapsed_time ?? null,
    total_elevation_gain: detail.total_elevation_gain ?? null,
    average_speed_ms: detail.average_speed ?? null,
    max_speed: detail.max_speed ?? null,
    average_cadence: detail.average_cadence ?? null,
    average_heartrate: detail.average_heartrate ?? null,
    max_heartrate: detail.max_heartrate ?? null,
    average_watts: detail.average_watts ?? null,
    weighted_average_watts: detail.weighted_average_watts ?? null,
    max_watts: detail.max_watts ?? null,
    kilojoules: detail.kilojoules ?? null,
    calories: detail.calories ?? null,
    has_heartrate: !!detail.has_heartrate,
    trainer: !!detail.trainer,
    commute: !!detail.commute,
    device_watts: detail.device_watts ?? null,
    pool_length: detail.pool_length ?? null,
    average_swim_cadence: detail.average_swim_cadence ?? null,
    description: detail.description ?? null,
    suffer_score: detail.suffer_score ?? null,
    device_name: detail.device_name ?? null,
    gear_id: detail.gear_id ?? null,
    map_polyline:
      detail.map?.summary_polyline ?? detail.map?.polyline ?? null,
    fetched_at: new Date().toISOString(),
  });
  if (aErr) throw new Error(`upsert summary: ${aErr.message}`);

  // 3) Zones + streams (en paralelo, tolerantes a fallo)
  const [zones, streamsRaw] = await Promise.all([
    stravaApi<StravaZoneResponse[]>(
      conn.access_token,
      `/activities/${activityId}/zones`,
    ).catch(() => [] as StravaZoneResponse[]),
    stravaApi<StravaStreams>(
      conn.access_token,
      `/activities/${activityId}/streams?keys=time,heartrate,watts,velocity_smooth,altitude,cadence,grade_smooth&key_by_type=true`,
    ).catch(() => ({}) as StravaStreams),
  ]);
  const hrBuckets =
    zones.find((z) => z.type === "heartrate")?.distribution_buckets ?? null;
  const powerBuckets =
    zones.find((z) => z.type === "power")?.distribution_buckets ?? null;
  const streams = resampleStreams(streamsRaw);

  const { error: dErr } = await supabase
    .from("strava_activity_details")
    .upsert({
      activity_id: detail.id,
      hr_zone_buckets: (hrBuckets as Json | null) ?? null,
      power_zone_buckets: (powerBuckets as Json | null) ?? null,
      splits_metric: (detail.splits_metric as Json | null) ?? null,
      best_efforts: (detail.best_efforts as Json | null) ?? null,
      streams: (streams as Json | null) ?? null,
      laps: (detail.laps as Json | null) ?? null,
      updated_at: new Date().toISOString(),
    });
  if (dErr) throw new Error(`upsert detail: ${dErr.message}`);
}

/* -------------------------------------------------------------------------- */
/* Handler de eventos                                                         */
/* -------------------------------------------------------------------------- */

export async function handleStravaEvent(
  event: StravaWebhookEvent,
): Promise<void> {
  const supabase = createAdminClient();

  // Deauthorization: sólo borramos la conexión si EXISTE una para ese owner_id.
  // Así no operamos a ciegas sobre owner_id desconocidos/forjados.
  if (
    event.object_type === "athlete" &&
    event.updates?.authorized === "false"
  ) {
    const athleteId = await resolveConnectionAthleteId(supabase, event.owner_id);
    if (!athleteId) {
      console.warn(
        "[strava.webhook] deauth ignorado: sin conexion para owner",
        event.owner_id,
      );
      return;
    }
    const { error: deErr } = await supabase
      .from("strava_connections")
      .delete()
      .eq("strava_athlete_id", event.owner_id);
    if (deErr) {
      throw new Error(`deauth owner ${event.owner_id}: ${deErr.message}`);
    }
    revalidateTag(stravaAthleteTag(athleteId), "max");
    console.info("[strava.webhook] deauth", event.owner_id, "athlete", athleteId);
    return;
  }

  if (event.object_type !== "activity") return;

  if (event.aspect_type === "delete") {
    // AUTORIZACIÓN: los object_id de Strava son enumerables y el webhook no va
    // firmado, así que un delete filtrado sólo por `id` permitiría a un tercero
    // borrar actividades ajenas. Resolvemos primero la conexión del owner del
    // evento y acotamos el delete a `id` + `athlete_id`: si la actividad no
    // pertenece a ese owner (o no hay conexión), no se borra nada.
    const athleteId = await resolveConnectionAthleteId(supabase, event.owner_id);
    if (!athleteId) {
      console.warn(
        "[strava.webhook] delete ignorado: sin conexion para owner",
        event.owner_id,
        "activity",
        event.object_id,
      );
      return;
    }
    const { error: delErr, count } = await supabase
      .from("strava_activities")
      .delete({ count: "exact" })
      .eq("id", event.object_id)
      .eq("athlete_id", athleteId);
    if (delErr) {
      throw new Error(`delete activity ${event.object_id}: ${delErr.message}`);
    }
    if (count && count > 0) {
      revalidateTag(stravaAthleteTag(athleteId), "max");
      console.info(
        "[strava.webhook] deleted activity",
        event.object_id,
        "athlete",
        athleteId,
      );
    } else {
      // Evento válido pero sin efecto: la actividad no existe o no es del owner.
      console.warn(
        "[strava.webhook] delete sin efecto (actividad no pertenece al owner)",
        event.object_id,
        "owner",
        event.owner_id,
      );
    }
    return;
  }

  // create | update
  // Autorizado por construcción: resolvemos la conexión del owner y la actividad
  // se descarga de Strava con el access_token de ESE owner (Strava devuelve 404/
  // 403 si no es suya) y se persiste bajo `conn.athlete_id`, nunca bajo un id que
  // venga en el evento. Un evento forjado, en el peor caso, re-sincroniza una
  // actividad que ya es del propio owner; no puede escribir sobre otro atleta.
  const conn = await loadConnection(supabase, event.owner_id);
  if (!conn) {
    console.warn("[strava.webhook] sin conexion para owner", event.owner_id);
    return;
  }

  // IDEMPOTENCIA: antes de gastar red (refresh + detail + zones + streams),
  // comprobamos si este evento ya está reflejado en lo que guardamos. Corta la
  // tormenta de reintentos y los eventos repetidos de un mismo guardado.
  if (
    await wasSyncedRecently(
      supabase,
      event.object_id,
      conn.athlete_id,
      event.event_time,
    )
  ) {
    console.info(
      "[strava.webhook] omitido por duplicado (sincronizado hace <60s y posterior al evento)",
      event.object_id,
      "athlete",
      conn.athlete_id,
      "aspect",
      event.aspect_type,
    );
    return;
  }

  const fresh = await ensureFreshToken(supabase, conn);
  await syncActivityFromStrava(supabase, fresh, event.object_id);
  revalidateTag(stravaAthleteTag(fresh.athlete_id), "max");
  console.info(
    "[strava.webhook] synced",
    event.object_id,
    "athlete",
    fresh.athlete_id,
  );
}
