/**
 * «Nota del entrenador» de la pantalla Hoy: QUÉ mensaje de su entrenador se
 * enseña y cómo se rotula («hace 2 h»). PURO; lo prueba
 * `nota-del-entrenador.test.ts`. La lectura de la BD está en
 * `nota-del-entrenador-queries.ts` y la pinta `components/hoy/hoy-screen.tsx`.
 *
 * La nota NO es un dato nuevo: es el último mensaje que el entrenador escribió
 * en el canal (`coach_athlete_messages`, el mismo hilo de la pestaña Coach).
 * Reglas:
 *  · solo mensajes del ENTRENADOR (los del atleta ya los conoce él);
 *  · solo de los últimos `VENTANA_DIAS` días: una nota de hace un mes encima
 *    del entreno de hoy se leería como si fuera de hoy;
 *  · si hay uno anclado a la sesión que se está mirando, ese manda aunque haya
 *    otro más reciente: es el que habla de lo que va a hacer;
 *  · sin ninguno, no hay nota y no se pinta nada.
 */

export const VENTANA_DIAS = 7;

export interface MensajeDelEntrenador {
  body: string;
  created_at: string;
  assignment_id: string | null;
}

export interface NotaDelEntrenador {
  nombre: string;
  iniciales: string;
  texto: string;
  /** «hace 2 h», «ayer»… */
  cuando: string;
}

/** Iniciales de hasta dos palabras («Laura Martín» → «LM»). */
export function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return partes.map((p) => p[0]!.toLocaleUpperCase("es-ES")).join("");
}

/** Cuánto hace, en palabras cortas. Una fecha del futuro (reloj adelantado) es «ahora». */
export function haceCuanto(iso: string, ahora: Date): string {
  const ms = ahora.getTime() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (!Number.isFinite(min) || min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

/** El mensaje que toca enseñar, o `null`. `mensajes` en cualquier orden. */
export function elegirMensaje(
  mensajes: readonly MensajeDelEntrenador[],
  sesionId: string | null,
  ahora: Date,
): MensajeDelEntrenador | null {
  const desde = ahora.getTime() - VENTANA_DIAS * 86_400_000;
  const recientes = mensajes
    .filter((m) => m.body.trim() && new Date(m.created_at).getTime() >= desde)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (recientes.length === 0) return null;
  return (sesionId ? recientes.find((m) => m.assignment_id === sesionId) : undefined) ?? recientes[0];
}

/**
 * La nota de CADA sesión en el detalle del día (`app/(app)/calendario/dia/[date]/page.tsx`):
 * por sesión, el último mensaje del entrenador ANCLADO a ella, o nada. Aquí no
 * cae al mensaje general como en Hoy (un mensaje que no habla de la sesión
 * encima de ella se leería como si lo hiciera) ni hay ventana de días: lo que
 * escribió sobre esa sesión vale lo escribiera cuando lo escribiera.
 */
export function mensajesDeLasSesiones(
  mensajes: readonly MensajeDelEntrenador[],
  sesionIds: readonly string[],
): Map<string, MensajeDelEntrenador> {
  const ids = new Set(sesionIds);
  const out = new Map<string, MensajeDelEntrenador>();
  for (const m of mensajes) {
    if (!m.assignment_id || !ids.has(m.assignment_id) || !m.body.trim()) continue;
    const previo = out.get(m.assignment_id);
    if (!previo || m.created_at > previo.created_at) out.set(m.assignment_id, m);
  }
  return out;
}
