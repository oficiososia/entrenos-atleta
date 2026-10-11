import "server-only";

import { revalidateTag } from "next/cache";

import { createWebhookClient, type WebhookClient } from "@/lib/supabase/webhook";
import type { Database, Json } from "@/lib/database.types";
import { obtenerCondicionEn } from "@/lib/meteo/open-meteo";
import { calcularWbgt } from "@/lib/meteo/wbgt";
import { refreshToken, STRAVA_API_BASE } from "./oauth";
import { stravaAthleteTag } from "./cached-queries";
import { capturarClimaDeActividadWebhook } from "./weather-capture-webhook";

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
/* Acceso a BD: RPCs `strava_webhook_*` (security definer), clave anon         */
/* -------------------------------------------------------------------------- */

/**
 * Nada de esto usa ya el service role. El webhook habla con la BD como `anon` y
 * cada operación es una RPC `security definer` que valida por dentro el secreto
 * `STRAVA_WEBHOOK_DB_SECRET` y DERIVA el `athlete_id` del `owner_id` del evento.
 *
 * Consecuencia de diseño: es imposible, desde aquí, escribir o borrar datos de
 * un atleta que no sea el dueño de esa conexión de Strava — no porque este
 * fichero lo compruebe, sino porque el `athlete_id` nunca viaja como argumento.
 */

/**
 * Lee la conexión del owner SIN tocar la red. Separado de `ensureFreshToken`
 * a propósito: el webhook necesita saber de qué atleta es el evento *antes* de
 * decidir si vale la pena gastar llamadas a Strava (ver dedup en
 * `wasSyncedRecently`). Refrescar el token de un evento que vamos a descartar
 * sería justo el gasto que intentamos evitar.
 */
async function loadConnection(
  { supabase, secret }: WebhookClient,
  stravaAthleteId: number,
): Promise<ConnRow | null> {
  const { data, error } = await supabase.rpc("strava_webhook_get_connection", {
    p_secret: secret,
    p_owner_id: stravaAthleteId,
  });
  if (error) {
    throw new Error(`get connection ${stravaAthleteId}: ${error.message}`);
  }
  const row = data?.[0];
  if (!row) return null;
  return row as ConnRow;
}

/** Devuelve la conexión con un access_token válido, refrescándolo si caduca ya. */
async function ensureFreshToken(
  client: WebhookClient,
  row: ConnRow,
): Promise<ConnRow> {
  const stravaAthleteId = row.strava_athlete_id;
  if (new Date(row.expires_at).getTime() > Date.now() + 60_000) return row;

  // Refresh
  const fresh = await refreshToken(row.refresh_token);
  const newExpiresAt = new Date(fresh.expires_at * 1000).toISOString();
  const { error } = await client.supabase.rpc("strava_webhook_update_tokens", {
    p_secret: client.secret,
    p_owner_id: stravaAthleteId,
    p_access_token: fresh.access_token,
    p_refresh_token: fresh.refresh_token,
    p_expires_at: newExpiresAt,
  });
  if (error) {
    throw new Error(`update tokens ${stravaAthleteId}: ${error.message}`);
  }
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
  { supabase, secret }: WebhookClient,
  stravaAthleteId: number,
): Promise<string | null> {
  const { data, error } = await supabase.rpc("strava_webhook_resolve_athlete", {
    p_secret: secret,
    p_owner_id: stravaAthleteId,
  });
  if (error) {
    throw new Error(`resolve athlete ${stravaAthleteId}: ${error.message}`);
  }
  return data ?? null;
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
  { supabase, secret }: WebhookClient,
  activityId: number,
  stravaAthleteId: number,
  eventTimeSeconds: number,
): Promise<boolean> {
  // La RPC acota la lectura al atleta dueño de esa conexión: no se puede
  // sondear el `fetched_at` de la actividad de otro.
  const { data, error } = await supabase.rpc(
    "strava_webhook_activity_fetched_at",
    {
      p_secret: secret,
      p_owner_id: stravaAthleteId,
      p_activity_id: activityId,
    },
  );
  if (error || !data) return false;

  const fetchedAtMs = new Date(data).getTime();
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
  { supabase, secret }: WebhookClient,
  conn: ConnRow,
  activityId: number,
): Promise<void> {
  // 1) Detail (incluye campos summary + description, splits, best_efforts, laps, map)
  const detail = await stravaApi<StravaDetailedActivity>(
    conn.access_token,
    `/activities/${activityId}?include_all_efforts=true`,
  );
  const mapPolyline = detail.map?.summary_polyline ?? detail.map?.polyline ?? null;

  // 2) Upsert summary. El `athlete_id` NO se manda: la RPC lo deriva del
  // `owner_id`, así que la actividad sólo puede caer bajo el atleta dueño de
  // esta conexión de Strava.
  // El `as` de abajo, explicado — no es pereza:
  //
  // Una funcion de Postgres NO declara si un parametro admite NULL: `p_name text`
  // acepta NULL perfectamente, pero el generador de tipos de Supabase no tiene
  // forma de saberlo y lo emite como `p_name: string` a secas. Como Strava manda
  // media docena de campos opcionales, aqui se pasan nulls que en la base de
  // datos son validos y que TypeScript rechaza.
  //
  // Es una limitacion conocida del generador, no un fallo de este codigo: la RPC
  // se disenio para recibir nulls (ver 20260731120000_strava_webhook_rpcs.sql) y
  // asi lleva funcionando desde entonces. Acotado a esta llamada.
  const argsUpsert = {
    p_secret: secret,
    p_owner_id: conn.strava_athlete_id,
    p_id: detail.id,
    p_start_date: detail.start_date,
    p_start_date_local: detail.start_date_local,
    p_name: detail.name ?? null,
    p_sport_type: detail.sport_type ?? null,
    p_distance_m: detail.distance ?? null,
    p_moving_time_s: detail.moving_time ?? null,
    p_elapsed_time_s: detail.elapsed_time ?? null,
    p_total_elevation_gain: detail.total_elevation_gain ?? null,
    p_average_speed_ms: detail.average_speed ?? null,
    p_max_speed: detail.max_speed ?? null,
    p_average_cadence: detail.average_cadence ?? null,
    p_average_heartrate: detail.average_heartrate ?? null,
    p_max_heartrate: detail.max_heartrate ?? null,
    p_average_watts: detail.average_watts ?? null,
    p_weighted_average_watts: detail.weighted_average_watts ?? null,
    p_max_watts: detail.max_watts ?? null,
    p_kilojoules: detail.kilojoules ?? null,
    p_calories: detail.calories ?? null,
    p_has_heartrate: !!detail.has_heartrate,
    p_trainer: !!detail.trainer,
    p_commute: !!detail.commute,
    p_device_watts: detail.device_watts ?? null,
    p_pool_length: detail.pool_length ?? null,
    p_average_swim_cadence: detail.average_swim_cadence ?? null,
    p_description: detail.description ?? null,
    p_suffer_score: detail.suffer_score ?? null,
    p_device_name: detail.device_name ?? null,
    p_gear_id: detail.gear_id ?? null,
    p_map_polyline: mapPolyline,
  };
  const { error: aErr } = await supabase.rpc(
    "strava_webhook_upsert_activity",
    argsUpsert as Database["public"]["Functions"]["strava_webhook_upsert_activity"]["Args"],
  );
  if (aErr) throw new Error(`upsert summary: ${aErr.message}`);

  // 3) Zones + streams + clima (en paralelo, tolerantes a fallo).
  //
  // El clima entra aquí y no antes/después a propósito: solo puede pedirse
  // una vez que `map_polyline` existe en BD (es la coordenada que consulta
  // Open-Meteo — ver `aErr` arriba, que ya la persistió), y no hace falta
  // esperar a que termine para seguir: `capturarClimaDeActividadWebhook`
  // NUNCA lanza (ver su cabecera), así que meterla en el mismo `Promise.all`
  // que zones/streams reduce la latencia total del `after()` sin añadir
  // ningún riesgo nuevo de tumbar el webhook — el `.catch()` de zones/streams
  // ya demuestra que este bloque tolera fallos parciales.
  const [zones, streamsRaw, climaResultado] = await Promise.all([
    stravaApi<StravaZoneResponse[]>(
      conn.access_token,
      `/activities/${activityId}/zones`,
    ).catch((e) => {
      // OJO: `strava_webhook_upsert_activity_details` NO hace `coalesce` (la
      // de la app sí): un fallo aquí escribe `null` sobre las zonas que ya
      // hubiera (pasa en los eventos `update` de una actividad ya guardada). Arreglarlo es cambiar la RPC; mientras, que al menos conste.
      console.warn("[strava.webhook] zones", activityId, e);
      return [] as StravaZoneResponse[];
    }),
    stravaApi<StravaStreams>(
      conn.access_token,
      `/activities/${activityId}/streams?keys=time,heartrate,watts,velocity_smooth,altitude,cadence,grade_smooth&key_by_type=true`,
    ).catch((e) => {
      // Mismo riesgo que `zones`: vacío acaba en `streams = null` en la fila.
      console.warn("[strava.webhook] streams", activityId, e);
      return {} as StravaStreams;
    }),
    capturarClimaDeActividadWebhook(
      { supabase, secret },
      conn.strava_athlete_id,
      {
        id: detail.id,
        mapPolyline,
        startDateLocal: detail.start_date_local,
      },
      { obtenerCondicionEn, calcularWbgt },
    ),
  ]);
  if (climaResultado.estado === "capturado") {
    console.info("[strava.webhook] clima capturado", activityId);
  } else if (climaResultado.estado === "fallo") {
    // El motivo detallado ya se registró dentro de weather-capture-webhook.ts
    // con console.warn; aquí solo se deja constancia de que el sync general
    // siguió adelante pese a ello.
    console.warn(
      "[strava.webhook] clima no capturado (el sync de la actividad sigue OK)",
      activityId,
      climaResultado.motivo,
    );
  }
  const hrBuckets =
    zones.find((z) => z.type === "heartrate")?.distribution_buckets ?? null;
  const powerBuckets =
    zones.find((z) => z.type === "power")?.distribution_buckets ?? null;
  const streams = resampleStreams(streamsRaw);

  // La RPC comprueba que la actividad es del atleta de esta conexión antes de
  // escribir. El upsert directo que sustituye sólo filtraba por `activity_id`,
  // sin mirar de quién era.
  const { error: dErr } = await supabase.rpc(
    "strava_webhook_upsert_activity_details",
    {
      p_secret: secret,
      p_owner_id: conn.strava_athlete_id,
      p_activity_id: detail.id,
      p_hr_zone_buckets: (hrBuckets as Json | null) ?? null,
      p_power_zone_buckets: (powerBuckets as Json | null) ?? null,
      p_splits_metric: (detail.splits_metric as Json | null) ?? null,
      p_best_efforts: (detail.best_efforts as Json | null) ?? null,
      p_streams: (streams as Json | null) ?? null,
      p_laps: (detail.laps as Json | null) ?? null,
    },
  );
  if (dErr) throw new Error(`upsert detail: ${dErr.message}`);
}

/* -------------------------------------------------------------------------- */
/* Handler de eventos                                                         */
/* -------------------------------------------------------------------------- */

export async function handleStravaEvent(
  event: StravaWebhookEvent,
): Promise<void> {
  const client = createWebhookClient();
  const { supabase, secret } = client;

  // Deauthorization: sólo borramos la conexión si EXISTE una para ese owner_id.
  // Así no operamos a ciegas sobre owner_id desconocidos/forjados.
  //
  // Una sola llamada: la RPC borra y devuelve el `athlete_id` afectado (NULL si
  // no había conexión). Antes eran dos viajes —resolver y luego borrar— con una
  // ventana entre medias en la que la conexión podía cambiar.
  if (
    event.object_type === "athlete" &&
    event.updates?.authorized === "false"
  ) {
    const { data: athleteId, error: deErr } = await supabase.rpc(
      "strava_webhook_delete_connection",
      { p_secret: secret, p_owner_id: event.owner_id },
    );
    if (deErr) {
      throw new Error(`deauth owner ${event.owner_id}: ${deErr.message}`);
    }
    if (!athleteId) {
      console.warn(
        "[strava.webhook] deauth ignorado: sin conexion para owner",
        event.owner_id,
      );
      return;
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
    const athleteId = await resolveConnectionAthleteId(client, event.owner_id);
    if (!athleteId) {
      console.warn(
        "[strava.webhook] delete ignorado: sin conexion para owner",
        event.owner_id,
        "activity",
        event.object_id,
      );
      return;
    }
    // El acotado a `id` + atleta dueño ya no lo hace este fichero con dos `.eq`:
    // vive dentro de la RPC, que deriva el atleta del `owner_id`. Devuelve las
    // filas borradas (0 = la actividad no era de ese owner).
    const { data: count, error: delErr } = await supabase.rpc(
      "strava_webhook_delete_activity",
      {
        p_secret: secret,
        p_owner_id: event.owner_id,
        p_activity_id: event.object_id,
      },
    );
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
  const conn = await loadConnection(client, event.owner_id);
  if (!conn) {
    console.warn("[strava.webhook] sin conexion para owner", event.owner_id);
    return;
  }

  // IDEMPOTENCIA: antes de gastar red (refresh + detail + zones + streams),
  // comprobamos si este evento ya está reflejado en lo que guardamos. Corta la
  // tormenta de reintentos y los eventos repetidos de un mismo guardado.
  if (
    await wasSyncedRecently(
      client,
      event.object_id,
      conn.strava_athlete_id,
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

  const fresh = await ensureFreshToken(client, conn);
  await syncActivityFromStrava(client, fresh, event.object_id);
  revalidateTag(stravaAthleteTag(fresh.athlete_id), "max");
  console.info(
    "[strava.webhook] synced",
    event.object_id,
    "athlete",
    fresh.athlete_id,
  );
}
