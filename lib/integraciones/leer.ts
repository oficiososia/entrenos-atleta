import "server-only";

import { getIntervalsIcuStatus, type IntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { icuOAuthDisponible } from "@/lib/intervals-icu/oauth";
import { getStravaStatus, type StravaStatus } from "@/lib/strava/status";
import type { EntradaIntegraciones } from "@/lib/integraciones/pasos";

/**
 * Lee lo que el asistente de `/integraciones` (y el aviso del inicio y la fila
 * de ajustes) necesita saber del atleta con sesión. Solo de NUESTRA base de
 * datos: no llama a Strava ni a intervals.icu (cuota y latencia).
 */
export interface IntegracionesLeidas {
  entrada: Omit<EntradaIntegraciones, "marcados">;
  strava: StravaStatus | null;
  icu: IntervalsIcuStatus;
}

export async function leerIntegraciones(): Promise<IntegracionesLeidas> {
  const [strava, icu] = await Promise.all([getStravaStatus(), getIntervalsIcuStatus()]);
  return {
    strava,
    icu,
    entrada: {
      strava: strava ? { connected: strava.connected } : null,
      icu: {
        configured: icu.configured,
        hasToken: icu.hasToken,
        llegaAlDispositivo: icu.estado?.llegaAlDispositivo ?? false,
      },
      oauthIcu: icuOAuthDisponible(),
    },
  };
}
