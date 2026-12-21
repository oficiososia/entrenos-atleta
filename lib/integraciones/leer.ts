import "server-only";

import { getIntervalsIcuStatus, type IntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { icuOAuthDisponible } from "@/lib/intervals-icu/oauth";
import { estadoDelReloj, type EstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico";
import type { EntradaIntegraciones } from "@/lib/integraciones/pasos";

/**
 * Lee lo que el asistente de `/integraciones` (y el aviso del inicio y la fila
 * de ajustes) necesita saber del atleta con sesión. Solo de NUESTRA base de
 * datos: no llama a intervals.icu (cuota y latencia).
 */
export interface IntegracionesLeidas {
  entrada: Omit<EntradaIntegraciones, "marcados">;
  icu: IntervalsIcuStatus;
  /** El interruptor del reloj automático (`lib/intervals-icu/reloj-automatico.ts`). */
  reloj: EstadoDelReloj;
}

export async function leerIntegraciones(): Promise<IntegracionesLeidas> {
  const icu = await getIntervalsIcuStatus();
  const oauthIcu = icuOAuthDisponible();
  return {
    icu,
    reloj: estadoDelReloj({ oauth: oauthIcu, hasToken: icu.hasToken }),
    entrada: {
      icu: {
        configured: icu.configured,
        hasToken: icu.hasToken,
        reloj: icu.reloj,
      },
      oauthIcu,
    },
  };
}
