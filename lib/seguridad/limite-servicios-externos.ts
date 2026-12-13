/**
 * TOPE POR ATLETA a las acciones que hacen de proxy a servicios gratuitos de
 * terceros (auditoría de seguridad 13-dic-2026): Overpass, BRouter y
 * Open-Meteo. Sin tope, una cuenta de atleta podía agotar sus cuotas
 * gratuitas, y con ellas «Dónde entrenar» y el tiempo de todos.
 *
 * Un tope por ACCIÓN y atleta, en la memoria de la instancia
 * (`limiteEnMemoria`): frena a una persona o a un bot insistente; no pretende
 * ser exacto. Los topes son parámetros (`TOPES_SERVICIOS_EXTERNOS`), holgados
 * para una persona: el de «tramos» cuenta con la consulta cada 8 s mientras su
 * zona se calcula (hasta 5,5 min, `buscador-tramos.tsx`).
 *
 * Lo usan `app/(app)/donde-entrenar/acciones-{instalaciones,rutas,puertos,tramos}.ts`
 * y `tiempoDeLaCita` (`app/(app)/grupo/chat/actions.ts`).
 */
import { limiteEnMemoria, type LimiteEnMemoria } from "@/lib/seguridad/limite-en-memoria";

const HORA_MS = 60 * 60_000;

export const TOPES_SERVICIOS_EXTERNOS = {
  /** Overpass (instalaciones cerca). */
  instalaciones: { maximo: 40, ventanaMs: HORA_MS },
  /** BRouter + Open-Meteo (bucles cerca). */
  rutas: { maximo: 40, ventanaMs: HORA_MS },
  /** Overpass + BRouter (salidas a puertos). */
  puertos: { maximo: 40, ventanaMs: HORA_MS },
  /** Overpass, con sondeo cada 8 s mientras se calcula la zona. */
  tramos: { maximo: 240, ventanaMs: HORA_MS },
  /** Open-Meteo (el tiempo de una cita del grupo). */
  tiempoCita: { maximo: 120, ventanaMs: HORA_MS },
} as const;

export type AccionConServicioExterno = keyof typeof TOPES_SERVICIOS_EXTERNOS;

export const MOTIVO_TOPE_SERVICIOS_EXTERNOS = "Has hecho muchas búsquedas seguidas. Prueba otra vez dentro de un rato.";

function crearLimites(): Record<AccionConServicioExterno, LimiteEnMemoria> {
  const out = {} as Record<AccionConServicioExterno, LimiteEnMemoria>;
  for (const k of Object.keys(TOPES_SERVICIOS_EXTERNOS) as AccionConServicioExterno[]) {
    out[k] = limiteEnMemoria(TOPES_SERVICIOS_EXTERNOS[k].maximo, TOPES_SERVICIOS_EXTERNOS[k].ventanaMs);
  }
  return out;
}

let limites = crearLimites();

/** Cuenta el intento si cabe; `false` si ese atleta llegó al tope de esa acción. */
export function permitirServicioExterno(accion: AccionConServicioExterno, atletaId: string, ahoraMs = Date.now()): boolean {
  return limites[accion].permitir(atletaId, ahoraMs);
}

/** SOLO PARA TESTS. */
export function __reiniciarLimitesServiciosExternos(): void {
  limites = crearLimites();
}
