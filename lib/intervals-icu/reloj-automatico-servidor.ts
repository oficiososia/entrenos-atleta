import "server-only";

import { unstable_rethrow } from "next/navigation";

import { icuOAuthDisponible } from "@/lib/intervals-icu/oauth";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { estadoDelReloj, RELOJ_APAGADO, type EstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico";

/**
 * El interruptor (`relojAutomaticoDisponible`, con `estadoDelReloj`) para el
 * atleta con sesión.
 *
 * Sin alta de OAuth no se lee nada de la base: la respuesta ya es «no» para
 * todos (hoy, el caso de siempre). Con alta, el token sale de lo mismo que ya
 * lee Integraciones (`getIntervalsIcuStatus`). Si la lectura falla, apagado:
 * mejor ofrecer la descarga a quien tiene reloj automático que prometerle el
 * reloj a quien no lo tiene.
 */
export async function leerEstadoDelReloj(): Promise<EstadoDelReloj> {
  if (!icuOAuthDisponible()) return RELOJ_APAGADO;
  try {
    const icu = await getIntervalsIcuStatus();
    return estadoDelReloj({ oauth: true, hasToken: icu.hasToken });
  } catch (e) {
    unstable_rethrow(e);
    console.error("[leerEstadoDelReloj]", e);
    return { automatico: false, conectable: true };
  }
}
