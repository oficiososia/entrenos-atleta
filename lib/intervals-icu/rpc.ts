import "server-only";

/**
 * Puerta a las RPCs de intervals.icu en Supabase.
 *
 * POR QUÉ CASTS Y NO TIPOS: las funciones (`icu_save_connection`,
 * `icu_get_token`, `icu_status`, `icu_save_platforms`, `icu_disconnect`) se
 * crearon en la migración `20260821151500_intervals_icu_connections.sql`, que
 * vive en el repo del ENTRENADOR — la base de datos es la misma para las dos
 * apps, pero `lib/database.types.ts` de aquí no se ha regenerado desde
 * entonces. Mismo problema y mismo remedio que `PushRpcClient` en
 * `lib/push/actions.ts`.
 *
 * TODO(intervals-icu): al regenerar `lib/database.types.ts`, borrar estos casts
 * y llamar a `supabase.rpc` tipado.
 *
 * SEGURIDAD: la tabla `intervals_icu_connections` tiene RLS y CERO policies —
 * nadie la lee por PostgREST. Las RPCs son `security definer` y comprueban que
 * quien llama es el atleta (o su entrenador). Es decir: el token no sale de la
 * base de datos si no eres tú.
 */

import { createClient } from "@/lib/supabase/server";

type RpcError = { message: string; code?: string } | null;

interface IcuSaveConnectionArgs {
  p_athlete_id: string;
  p_icu_athlete_id: string;
  p_access_token: string;
  p_scope: string;
}

interface IcuSavePlatformsArgs {
  p_athlete_id: string;
  p_platforms: Record<string, boolean>;
}

interface IcuAthleteArgs {
  p_athlete_id: string;
}

export interface IcuStatusRow {
  has_token: boolean;
  scope: string | null;
  connected_at: string | null;
  platforms: Record<string, boolean> | null;
  platforms_checked_at: string | null;
}

type IcuRpcClient = {
  rpc: (
    fn:
      | "icu_save_connection"
      | "icu_save_platforms"
      | "icu_get_token"
      | "icu_status"
      | "icu_disconnect",
    args: IcuSaveConnectionArgs | IcuSavePlatformsArgs | IcuAthleteArgs,
  ) => PromiseLike<{ data: unknown; error: RpcError }>;
};

async function client(): Promise<IcuRpcClient> {
  return (await createClient()) as unknown as IcuRpcClient;
}

/** Guarda el permiso del atleta y deja su id en la ficha. */
export async function saveIcuConnection(
  args: IcuSaveConnectionArgs,
): Promise<{ ok: boolean; message?: string }> {
  const supabase = await client();
  const { error } = await supabase.rpc("icu_save_connection", args);
  if (error) {
    console.error("[icu.saveConnection]", error);
    return { ok: false, message: error.message };
  }
  return { ok: true };
}

/** El token del atleta, o `null` si no ha conectado. */
export async function getIcuToken(athleteId: string): Promise<string | null> {
  const supabase = await client();
  const { data, error } = await supabase.rpc("icu_get_token", {
    p_athlete_id: athleteId,
  });
  if (error) {
    console.error("[icu.getToken]", error);
    return null;
  }
  return typeof data === "string" && data.trim() ? data.trim() : null;
}

/** Estado del enlace, SIN el token. */
export async function getIcuStatusRow(
  athleteId: string,
): Promise<IcuStatusRow | null> {
  const supabase = await client();
  const { data, error } = await supabase.rpc("icu_status", {
    p_athlete_id: athleteId,
  });
  if (error) {
    console.error("[icu.status]", error);
    return null;
  }
  const rows = Array.isArray(data) ? (data as IcuStatusRow[]) : [];
  return rows[0] ?? null;
}

/** Cachea la foto de plataformas conectadas. */
export async function saveIcuPlatforms(
  athleteId: string,
  platforms: Record<string, boolean>,
): Promise<{ ok: boolean }> {
  const supabase = await client();
  const { error } = await supabase.rpc("icu_save_platforms", {
    p_athlete_id: athleteId,
    p_platforms: platforms,
  });
  if (error) {
    console.error("[icu.savePlatforms]", error);
    return { ok: false };
  }
  return { ok: true };
}

/** Retira el permiso. El id se queda: el entrenador puede seguir publicando. */
export async function disconnectIcu(athleteId: string): Promise<{ ok: boolean }> {
  const supabase = await client();
  const { error } = await supabase.rpc("icu_disconnect", {
    p_athlete_id: athleteId,
  });
  if (error) {
    console.error("[icu.disconnect]", error);
    return { ok: false };
  }
  return { ok: true };
}
