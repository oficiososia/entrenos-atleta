/**
 * vista-del-calendario.ts — las fechas del calendario: sumar días, el lunes de
 * una semana, sus siete días, el mes de una semana y el título de un día.
 * PURO; lo prueba `vista-del-calendario.test.ts`. (Qué vista enseña la agenda
 * según la dirección lo decide `components/calendario/agenda-url.ts`.)
 */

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

/** El mes de una semana: el de su jueves (el que le da el número ISO). */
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
