/**
 * semana-url.ts — la dirección de la pantalla de una semana
 * (`/calendario/semana`). PURO.
 *
 *   /calendario/semana                    → la semana en curso
 *   /calendario/semana?lunes=AAAA-MM-DD   → la de ese día (se normaliza a su lunes)
 *   …&desde=hoy                           → «volver» dice «Hoy» (`vueltaDesde`)
 *
 * Una semana que no ha empezado, una fecha que no existe o cualquier otra cosa
 * son la semana en curso: aquí se mira lo previsto Y lo hecho.
 */
import { lunesDe } from "./vista-del-calendario";

/** El nombre del elemento compartido: la tarjeta de «Hoy» y la cabeza de la pantalla. */
export const TU_SEMANA = "tu-semana";

type DeLaDireccion = string | readonly string[] | null | undefined;

/** ¿Es un día del calendario? («2026-02-31» tiene la forma y no lo es.) */
function esUnDia(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}

export function lunesDeLaDireccion(valor: DeLaDireccion, hoy: string): string {
  const estaSemana = lunesDe(hoy);
  if (typeof valor !== "string" || !esUnDia(valor)) return estaSemana;
  const lunes = lunesDe(valor);
  return lunes > estaSemana ? estaSemana : lunes;
}

export function hrefDeLaSemana({ lunes, hoy, desde }: { lunes?: string; hoy?: string; desde?: string | null } = {}): string {
  const q = new URLSearchParams();
  // La semana en curso no lleva fecha: el enlace sigue siendo «esta semana» mañana.
  if (lunes && !(hoy && lunes === lunesDe(hoy))) q.set("lunes", lunes);
  if (desde) q.set("desde", desde);
  const cola = q.toString();
  return cola ? `/calendario/semana?${cola}` : "/calendario/semana";
}
