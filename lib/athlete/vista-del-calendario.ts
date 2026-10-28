/**
 * vista-del-calendario.ts — QUÉ enseña `/calendario` según su dirección.
 *
 * La pantalla tiene dos vistas, que elige el control segmentado Semana / Mes
 * (handoff de Nexo, «Pantallas → Calendario»), y la elección vive en la URL
 * para que el servidor pinte la buena a la primera, sin parpadeo ni JS:
 *
 *   /calendario                         → la semana de hoy (la de por defecto)
 *   /calendario?vista=semana&sem=FECHA  → la semana (lunes→domingo) de FECHA
 *   /calendario?vista=mes&ym=AAAA-MM    → ese mes, en semanas
 *   /calendario?ym=AAAA-MM              → ese mes: los enlaces de antes de que
 *                                         hubiera vista Semana (Hoy, el día)
 *                                         abren el MES que pedían, no otra cosa.
 *
 * Lo que no se entiende (una fecha imposible, una vista que no existe) cae en
 * lo de hoy. PURO; lo usa `app/(app)/calendario/page.tsx` y lo prueba
 * `vista-del-calendario.test.ts`.
 */

export type VistaDelCalendario =
  | { vista: "semana"; lunes: string }
  | { vista: "mes"; year: number; month: number };

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

function aIso(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** `AAAA-MM-DD` válido (que exista ese día) → su `Date` en UTC; si no, `null`. */
function leerFecha(iso: string | undefined): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return aIso(d) === iso ? d : null;
}

function leerMes(ym: string | undefined): { year: number; month: number } | null {
  if (!ym) return null;
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year: Number(m[1]), month };
}

/** Suma `n` días (negativo, resta) a una fecha ISO. */
export function sumarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return aIso(d);
}

/** El lunes de la semana de `iso` (la semana empieza en lunes, como `buildMonthGrid`). */
export function lunesDe(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return sumarDias(iso, -((d.getUTCDay() + 6) % 7));
}

/** Las siete fechas de la semana que empieza en `lunes`. */
export function diasDeLaSemana(lunes: string): string[] {
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}

export function vistaDelCalendario(
  params: { vista?: string; sem?: string; ym?: string },
  hoy: string,
): VistaDelCalendario {
  const mesPedido = leerMes(params.ym);
  const quiereMes = params.vista === "mes" || (params.vista == null && mesPedido != null);
  if (quiereMes) {
    if (mesPedido) return { vista: "mes", ...mesPedido };
    return { vista: "mes", year: Number(hoy.slice(0, 4)), month: Number(hoy.slice(5, 7)) };
  }
  const fecha = leerFecha(params.sem);
  return { vista: "semana", lunes: lunesDe(fecha ? aIso(fecha) : hoy) };
}

/** Dirección de la vista Semana de la semana de `fecha`. */
export function hrefSemana(fecha: string): string {
  return `/calendario?vista=semana&sem=${lunesDe(fecha)}`;
}

/** Dirección de la vista Mes. */
export function hrefMes(year: number, month: number): string {
  return `/calendario?vista=mes&ym=${year}-${pad2(month)}`;
}

/**
 * Al pasar del Mes a la Semana: la de hoy si hoy cae en ese mes; si no, la que
 * contiene su día 1. Al pasar de la Semana al Mes: el mes de su jueves (el que
 * le da el número ISO), que es el mes del que la semana es «más».
 */
export function semanaDelMes(year: number, month: number, hoy: string): string {
  const prefijo = `${year}-${pad2(month)}`;
  return hoy.startsWith(prefijo) ? lunesDe(hoy) : lunesDe(`${prefijo}-01`);
}

export function mesDeLaSemana(lunes: string): { year: number; month: number } {
  const jueves = sumarDias(lunes, 3);
  return { year: Number(jueves.slice(0, 4)), month: Number(jueves.slice(5, 7)) };
}

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/**
 * El título de la pantalla de un día (`/calendario/dia/FECHA`): «Jueves 22 de
 * octubre», sin coma y sin el año, que es el de siempre. Solo si el día es de
 * otro año que `hoy` se añade («Lunes 4 de enero de 2027»).
 */
export function tituloDelDia(iso: string, hoy: string): string {
  const d = leerFecha(iso);
  if (!d) return iso;
  const ano = iso.slice(0, 4) !== hoy.slice(0, 4) ? ` de ${d.getUTCFullYear()}` : "";
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}${ano}`;
}
