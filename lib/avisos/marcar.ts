/**
 * marcar.ts — QUÉ COMENTARIOS SE MARCAN LEÍDOS al tocarlos en «Avisos». PURO.
 *
 * Un comentario de tu entrenador en una sesión es una fila de
 * `coach_athlete_messages`: el globo del chat lo cuenta mientras no tenga
 * `read_at`. Para que no cuente dos veces, tocarlo en «Avisos» (o «Leer
 * todo») lo marca leído donde vive (`athlete_mark_thread_read`, el hilo de
 * ESA sesión; los mensajes sueltos del chat no se tocan), y abrir el chat lo
 * deja leído aquí (`leidoEnOrigen`). `POST /api/avisos/leido` recibe las
 * sesiones; esto decide cuáles valen.
 */

/** Cuántos hilos se marcan de una vez: los comentarios que caben en la pantalla. */
export const TOPE_DE_HILOS = 10;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** El cuerpo de la petición → los ids de sesión que valen (uuid, sin repetir, con tope). */
export function sesionesAMarcar(cuerpo: unknown): string[] {
  const lista = (cuerpo as { sesiones?: unknown } | null)?.sesiones;
  if (!Array.isArray(lista)) return [];
  const out: string[] = [];
  for (const id of lista) {
    if (typeof id !== "string" || !UUID.test(id)) continue;
    const limpio = id.toLowerCase();
    if (!out.includes(limpio)) out.push(limpio);
    if (out.length === TOPE_DE_HILOS) break;
  }
  return out;
}

/** ¿La petición viene de la propia app? (El navegador lo dice; si no dice nada, se mira el origen.) */
export function esDeLaApp(cabeceras: { get(nombre: string): string | null }): boolean {
  const sitio = cabeceras.get("sec-fetch-site");
  if (sitio) return sitio === "same-origin";
  const origen = cabeceras.get("origin");
  if (!origen) return false;
  try {
    return new URL(origen).host === cabeceras.get("host");
  } catch {
    return false;
  }
}
