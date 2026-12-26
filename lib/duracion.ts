/**
 * CUÁNTO DURA ALGO, escrito igual en toda la app: por debajo de la hora,
 * minutos («45 min»); desde una hora, horas y minutos («1:27 h»). Hasta el
 * 26-dic-2026 convivían «1h 23min», «1 h 23» y «1 h 23 min».
 *
 * Solo dos variantes: `duracionAlMinuto` (lo de siempre: una sesión, una
 * semana) y `duracionDelPaso` (un paso conserva sus segundos: «1:30 min»). El
 * RELOJ de una actividad («1:23:45») es otra cosa: `formatReloj` (`lib/format.ts`).
 *
 * Puro.
 */

const dosCifras = (n: number) => String(n).padStart(2, "0");

/** La cifra y su unidad, para quien las pinta con dos tamaños. */
export function partesDeDuracion(segundos: number, alMinuto = false): { valor: string; unidad: "s" | "min" | "h" } {
  const s = Math.round(segundos);
  // Al minuto, unos segundos sueltos no son «0 min».
  if (alMinuto ? s > 0 && s < 30 : s < 60) return { valor: String(s), unidad: "s" };
  const minutos = Math.round(s / 60);
  if (s < 3600 && !alMinuto && s % 60 !== 0) return { valor: `${Math.floor(s / 60)}:${dosCifras(s % 60)}`, unidad: "min" };
  if (minutos < 60) return { valor: String(minutos), unidad: "min" };
  return { valor: `${Math.floor(minutos / 60)}:${dosCifras(minutos % 60)}`, unidad: "h" };
}

/** 45 → «45 s», 600 → «10 min», 90 → «1:30 min», 3600 → «1:00 h», 4200 → «1:10 h». */
export function duracionDelPaso(segundos: number): string {
  const p = partesDeDuracion(segundos);
  return `${p.valor} ${p.unidad}`;
}

/** La misma regla, redondeada al minuto: «45 min», «1:10 h». */
export function duracionAlMinuto(segundos: number): string {
  const p = partesDeDuracion(segundos, true);
  return `${p.valor} ${p.unidad}`;
}
