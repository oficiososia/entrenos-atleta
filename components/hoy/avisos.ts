/**
 * Los avisos de «Hoy» — las cosas que el atleta tiene PENDIENTES de hacer en
 * la app — y cuál toca enseñar en la ventana emergente. PURO; lo prueba
 * `avisos.test.ts` y lo pinta `cabecera-de-hoy.tsx`.
 *
 * Hasta el 25-oct eran tarjetas encima del entreno: con los dos a la vez, el
 * entreno del día empezaba a media pantalla. Ahora salen de UNO en UNO en una
 * hoja al entrar, por orden de importancia, y si el atleta dice «Ahora no» ese
 * aviso no vuelve a salir en este dispositivo hasta pasados `PAUSA_MS`. Para
 * quien la cerró, cada aviso pendiente sigue a mano en una línea fina arriba
 * de «Hoy».
 *
 * EL ORDEN, de más a menos importante:
 *  1. «disponibilidad» — falta `weekly_hours_target`. Es el input número uno
 *     del reparto de horas: sin él, el sembrador asume 7 h/semana de
 *     principiante y TODO el plan cuelga de una cifra inventada. Lo decide
 *     `hayQuePedirleDiasYHoras` (`lib/athlete/dias-horas-del-grupo.ts`): a
 *     quien está en un GRUPO no se le piden, se los marca el grupo.
 *  2. «reloj» — no tiene intervals.icu conectado (`sinNingunaConexion`,
 *     `lib/integraciones/pasos.ts`). Sin él el entreno sigue en la app; solo
 *     se pierde que llegue solo al reloj.
 *
 * Los dos desaparecen solos en cuanto se resuelven: los decide el servidor
 * cada vez que se pinta «Hoy», no la marca de «cerrado».
 *
 * Lo que NO es un aviso de estos, y por qué: la lesión (información del
 * entrenador, no una tarea; ver `app/(app)/page.tsx`) y «Descargar app», que
 * ya es una línea y solo el navegador sabe si toca.
 */

export type AvisoId = "disponibilidad" | "reloj";

export const ORDEN_DE_AVISOS: readonly AvisoId[] = ["disponibilidad", "reloj"];

/** Tres días: lo bastante para no insistir, lo bastante poco para no olvidarlo. */
export const PAUSA_MS = 3 * 24 * 60 * 60 * 1000;

export const CLAVE_AVISOS_CERRADOS = "entrenos:avisos-cerrados:v1";

/** Cuándo cerró cada aviso (ms desde epoch). */
export type Cerrados = Partial<Record<AvisoId, number>>;

/** Los pendientes, en el orden de importancia (sin repetidos ni desconocidos). */
export function ordenarAvisos(pendientes: readonly AvisoId[]): AvisoId[] {
  return ORDEN_DE_AVISOS.filter((id) => pendientes.includes(id));
}

/**
 * ¿Lo cerró hace menos de `PAUSA_MS`? Una marca del FUTURO (el reloj del
 * móvil iba adelantado) no cuenta: si contara, un reloj que se corrige hacia
 * atrás dejaría el aviso callado durante todo el desfase.
 */
export function cerradoHacePoco(id: AvisoId, cerrados: Cerrados, ahora: number): boolean {
  const t = cerrados[id];
  if (t == null) return false;
  const hace = ahora - t;
  return hace >= 0 && hace < PAUSA_MS;
}

/** Dónde cuenta este dispositivo las veces que ha abierto «Hoy». */
export const CLAVE_VISITAS_HOY = "entrenos:hoy-visitas:v1";

/**
 * Visitas a «Hoy» que hacen falta en un dispositivo para que un aviso salga
 * SOLO: la primera vez (QA 8-nov, M-06) la hoja tapaba la sesión de hoy, que es
 * lo que el atleta viene a ver; el punto de la campana ya dice que hay algo.
 */
export const VISITAS_PARA_AVISAR = 2;

/**
 * El aviso que toca enseñar en la ventana, o `null` si ninguno. `visitas` es
 * cuántas veces se ha abierto «Hoy» en este dispositivo (esta incluida); sin
 * darlo, no se limita.
 */
export function avisoQueToca(
  pendientes: readonly AvisoId[],
  cerrados: Cerrados,
  ahora: number,
  visitas: number = VISITAS_PARA_AVISAR,
): AvisoId | null {
  if (visitas < VISITAS_PARA_AVISAR) return null;
  return ordenarAvisos(pendientes).find((id) => !cerradoHacePoco(id, cerrados, ahora)) ?? null;
}

/** Lo guardado → `Cerrados`. Cualquier cosa que no se entienda se ignora (nunca lanza). */
export function leerCerrados(guardado: string | null): Cerrados {
  if (!guardado) return {};
  try {
    const crudo: unknown = JSON.parse(guardado);
    if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return {};
    const out: Cerrados = {};
    for (const id of ORDEN_DE_AVISOS) {
      const v = (crudo as Record<string, unknown>)[id];
      if (typeof v === "number" && Number.isFinite(v)) out[id] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function conCerrado(cerrados: Cerrados, id: AvisoId, ahora: number): Cerrados {
  return { ...cerrados, [id]: ahora };
}

/** Lo guardado de visitas → número (cualquier cosa rara vale 0; nunca lanza). */
export function leerVisitas(guardado: string | null): number {
  const n = Number(guardado);
  return Number.isInteger(n) && n > 0 && n < 1_000_000 ? n : 0;
}
