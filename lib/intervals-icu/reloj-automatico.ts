/**
 * EL INTERRUPTOR DEL RELOJ AUTOMÁTICO (21-dic-2026). PURO: sin red, sin BD,
 * sin `server-only`, para que lo usen el servidor, el cliente y los tests.
 *
 * Desde el 20-dic-2026 intervals.icu solo deja a una app de varios usuarios
 * entrar con el OAuth de CADA atleta. Hoy la app no está registrada (no hay
 * `INTERVALS_ICU_CLIENT_ID`) y ningún atleta tiene token: ni «Mandar al
 * reloj» ni la traída de actividades pueden funcionar, y quien se enlazó a
 * mano antes de esa fecha ve «Conectado» sin que le llegue nada.
 *
 * Por eso TODO lo que promete la sincronización automática (los botones de
 * mandar, el aviso de Hoy, el tutorial, Integraciones, la guía, «Traer ahora»)
 * cuelga de esta sola pregunta: ¿hay alta de OAuth (`icuOAuthDisponible`) Y
 * este atleta nos ha dado su token (`IntervalsIcuStatus.hasToken`)? Apagado,
 * la app ofrece lo que sí funciona: «Descargar para mi reloj» (.FIT/.ZWO) y
 * «Subir actividad» (.FIT). Encendido, vuelve todo lo de antes, textos
 * incluidos (`lib/intervals-icu/textos-del-reloj.ts`).
 *
 * El id en la ficha (`configured`, el enlace a mano de antes) NO cuenta: con
 * él solo no llega nada.
 */
export interface EntradaRelojAutomatico {
  /** ¿Hay alta de OAuth en intervals.icu? (`icuOAuthDisponible()`). */
  oauth: boolean;
  /** ¿Este atleta nos dio permiso por OAuth? (`IntervalsIcuStatus.hasToken`). */
  hasToken: boolean;
}

export function relojAutomaticoDisponible(e: EntradaRelojAutomatico): boolean {
  return e.oauth === true && e.hasToken === true;
}

/**
 * Lo que la interfaz necesita saber del reloj, en dos preguntas:
 *  - `automatico`: el interruptor. Decide los BOTONES que mandan o traen
 *    («Mandar al reloj», «Enviar la semana», «Traer ahora») y lo que dice
 *    «Conectado».
 *  - `conectable`: ¿hay alta de OAuth? Decide los textos que explican CÓMO
 *    conectarse (el aviso de Hoy, el tutorial, Integraciones, la guía). Sin
 *    alta no hay forma: «llegará pronto»; con alta y sin token, los de
 *    siempre, para que se conecte.
 * Con el interruptor encendido las dos son verdad, y todo vuelve a ser lo de
 * antes. Hoy las dos son mentira para todos.
 */
export interface EstadoDelReloj {
  automatico: boolean;
  conectable: boolean;
}

export const RELOJ_APAGADO: EstadoDelReloj = { automatico: false, conectable: false };

export function estadoDelReloj(e: EntradaRelojAutomatico): EstadoDelReloj {
  return { automatico: relojAutomaticoDisponible(e), conectable: e.oauth === true };
}
