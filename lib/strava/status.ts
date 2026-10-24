import "server-only";

import { createClient } from "@/lib/supabase/server";

/**
 * Estado de la conexión del atleta con Strava (RPC `strava_status`). Un solo
 * sitio para leerlo: lo usan `/strava` (la lista de actividades), el asistente
 * de `/integraciones` y el aviso del inicio.
 */
export interface StravaStatus {
  connected: boolean;
  strava_athlete_id: number | null;
  connected_at: string | null;
  scope: string | null;
}

/**
 * `null` = la consulta FALLÓ. No se puede traducir en «no conectado»: le
 * pondría el botón de conectar a quien ya lo está, y conectar otra vez no
 * arregla un timeout.
 */
export async function getStravaStatus(): Promise<StravaStatus | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("strava_status");
  if (error) {
    console.error("[strava.status] strava_status", error);
    return null;
  }
  const row = (data ?? [])[0] as StravaStatus | undefined;
  return (
    row ?? { connected: false, strava_athlete_id: null, connected_at: null, scope: null }
  );
}

/** Lo que devuelve el callback en `?error=…`, ya redactado para el atleta. */
export const STRAVA_ERROR_MESSAGES: Record<string, string> = {
  missing_params: "Faltaron parámetros en la respuesta de Strava.",
  bad_state: "El estado de seguridad no coincide. Vuelve a intentarlo.",
  exchange_failed: "No se pudo intercambiar el código con Strava.",
  save_failed: "No se pudo guardar la conexión. Inténtalo de nuevo.",
  access_denied: "Cancelaste la autorización en Strava.",
};
