import "server-only";

import { getIntervalsIcuStatus, type IntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { icuOAuthDisponible } from "@/lib/intervals-icu/oauth";
import type { EntradaIntegraciones } from "@/lib/integraciones/pasos";

/**
 * Lee lo que el asistente de `/integraciones` (y el aviso del inicio y la fila
 * de ajustes) necesita saber del atleta con sesión. Solo de NUESTRA base de
 * datos: no llama a intervals.icu (cuota y latencia).
 */
export interface IntegracionesLeidas {
  entrada: Omit<EntradaIntegraciones, "marcados">;
  icu: IntervalsIcuStatus;
}

export async function leerIntegraciones(): Promise<IntegracionesLeidas> {
  const icu = await getIntervalsIcuStatus();
  return {
    icu,
    entrada: {
      icu: {
        configured: icu.configured,
        hasToken: icu.hasToken,
        llegaAlDispositivo: icu.estado?.llegaAlDispositivo ?? false,
      },
      oauthIcu: icuOAuthDisponible(),
    },
  };
}
