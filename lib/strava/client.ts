import "server-only";

import { createClient } from "@/lib/supabase/server";
import { STRAVA_API_BASE, refreshToken } from "./oauth";

/**
 * Devuelve un access_token vigente del atleta autenticado. Si el token actual
 * está expirado (o lo estará en menos de 60s), llama a /oauth/token para
 * renovarlo y persiste los nuevos valores vía RPC.
 */
export async function getAccessToken(): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("strava_get_tokens");
  if (error) throw new Error(`strava_get_tokens: ${error.message}`);
  const row = (data ?? [])[0];
  if (!row) return null; // no conexion

  const expiresAt = new Date(row.expires_at).getTime();
  const now = Date.now();
  if (expiresAt > now + 60_000) {
    return row.access_token;
  }

  // Refresh
  const fresh = await refreshToken(row.refresh_token);
  const newExpiresAt = new Date(fresh.expires_at * 1000).toISOString();
  const { error: upErr } = await supabase.rpc("strava_update_tokens", {
    p_access_token: fresh.access_token,
    p_refresh_token: fresh.refresh_token,
    p_expires_at: newExpiresAt,
  });
  if (upErr) throw new Error(`strava_update_tokens: ${upErr.message}`);

  return fresh.access_token;
}

/**
 * fetch tipado contra la API de Strava con un access_token YA resuelto.
 *
 * Existe separado de `stravaFetch` porque un scope `'use cache'` no puede
 * invocar `cookies()` — ni directamente ni a través del cliente Supabase SSR
 * que usa `getAccessToken()`. El token se resuelve FUERA del scope cacheado y
 * se pasa aquí como argumento.
 *
 * `cache: "no-store"` es deliberado: quien cachea es la capa de arriba
 * (`'use cache'` con su `cacheLife`/`cacheTag`), no la caché de `fetch`.
 */
export async function stravaFetchWithToken<T = unknown>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const url = path.startsWith("http") ? path : `${STRAVA_API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Strava API ${res.status}: ${txt}`);
  }
  return (await res.json()) as T;
}

/** fetch tipado contra la API de Strava con auto-refresh. */
export async function stravaFetch<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new Error("No hay conexion Strava para el usuario actual");

  return stravaFetchWithToken<T>(path, token, init);
}
