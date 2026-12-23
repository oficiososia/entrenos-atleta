/**
 * agenda-url.ts — QUÉ enseña la agenda del Calendario (dirección A del mockup
 * del 23-dic-2026) según su dirección, y las direcciones que fabrica. PURO y
 * sin nada de servidor: lo usan `app/(app)/calendario/page.tsx` y la agenda en
 * el cliente (`agenda-del-mes.tsx`), que reescribe la dirección al elegir un
 * día o pasar del mes a la semana sin pedir nada al servidor.
 *
 *   /calendario                          → el mes de hoy, con hoy elegido
 *   /calendario?ym=AAAA-MM&dia=FECHA     → ese mes, con FECHA elegida
 *   /calendario?vista=mes&ym=AAAA-MM     → ese mes (los enlaces de antes)
 *   /calendario?vista=semana&sem=FECHA   → la semana de FECHA, en modo semana
 *   /calendario?dia=FECHA                → el mes de FECHA, con FECHA elegida
 *
 * Lo que no se entiende (una fecha imposible, un mes 13) cae en lo de hoy.
 * Antes la vista por defecto era la Semana; con la agenda, el mes y el día
 * elegido debajo son la pantalla, y la semana es un modo de la misma página.
 */
import { lunesDe, mesDeLaSemana, sumarDias } from "@/lib/athlete/vista-del-calendario";

export type ModoDeLaAgenda = "mes" | "semana";

export interface VistaDeLaAgenda {
  modo: ModoDeLaAgenda;
  year: number;
  month: number;
  /** El día elegido: siempre una de las casillas de la rejilla de ese mes. */
  dia: string;
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

/** `AAAA-MM-DD` que existe, o `null`. */
export function fechaValida(iso: string | undefined | null): string | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  if (y < 1900 || y > 2100) return null;
  const d = new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[3])));
  const vuelta = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  return vuelta === iso ? iso : null;
}

function mesValido(ym: string | undefined): { year: number; month: number } | null {
  if (!ym) return null;
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12 || year < 1900 || year > 2100) return null;
  return { year, month };
}

/** Las semanas (lunes) que tocan el mes, de la del día 1 a la del último día. */
export function lunesDelMes(year: number, month: number): string[] {
  const primero = `${year}-${pad2(month)}-01`;
  const ultimo = sumarDias(`${month === 12 ? year + 1 : year}-${pad2(month === 12 ? 1 : month + 1)}-01`, -1);
  const out: string[] = [];
  for (let l = lunesDe(primero); l <= ultimo; l = sumarDias(l, 7)) out.push(l);
  return out;
}

/** ¿Cae `fecha` en alguna casilla de la rejilla de ese mes (también las grises de los lados)? */
export function enLaRejilla(fecha: string, year: number, month: number): boolean {
  const lunes = lunesDelMes(year, month);
  return fecha >= lunes[0] && fecha <= sumarDias(lunes[lunes.length - 1], 6);
}

/** El día que se elige al llegar a un mes sin día pedido: hoy si es de ese mes; si no, el día 1. */
export function diaPorDefecto(year: number, month: number, hoy: string): string {
  const prefijo = `${year}-${pad2(month)}`;
  return hoy.startsWith(prefijo) ? hoy : `${prefijo}-01`;
}

export function vistaDeLaAgenda(
  params: { vista?: string; sem?: string; ym?: string; dia?: string },
  hoy: string,
): VistaDeLaAgenda {
  const dia = fechaValida(params.dia);
  if (params.vista === "semana") {
    const sem = fechaValida(params.sem) ?? dia ?? hoy;
    const lunes = lunesDe(sem);
    const { year, month } = mesDeLaSemana(lunes);
    const domingo = sumarDias(lunes, 6);
    const elegido =
      dia && dia >= lunes && dia <= domingo ? dia : hoy >= lunes && hoy <= domingo ? hoy : lunes;
    return { modo: "semana", year, month, dia: elegido };
  }
  const mes = mesValido(params.ym);
  if (mes) {
    const elegido = dia && enLaRejilla(dia, mes.year, mes.month) ? dia : diaPorDefecto(mes.year, mes.month, hoy);
    return { modo: "mes", ...mes, dia: elegido };
  }
  if (dia) return { modo: "mes", year: Number(dia.slice(0, 4)), month: Number(dia.slice(5, 7)), dia };
  return { modo: "mes", year: Number(hoy.slice(0, 4)), month: Number(hoy.slice(5, 7)), dia: hoy };
}

/** La agenda del mes de `fecha`, con `fecha` elegida. */
export function hrefDia(fecha: string): string {
  return `/calendario?ym=${fecha.slice(0, 7)}&dia=${fecha}`;
}

/** La agenda del mes, con el día por defecto. */
export function hrefMesDeLaAgenda(year: number, month: number): string {
  return `/calendario?ym=${year}-${pad2(month)}`;
}

/** La agenda en modo semana, con `fecha` elegida. */
export function hrefSemanaDeLaAgenda(fecha: string): string {
  return `/calendario?vista=semana&sem=${lunesDe(fecha)}&dia=${fecha}`;
}

export function mesAnterior(year: number, month: number): { year: number; month: number } {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function mesSiguiente(year: number, month: number): { year: number; month: number } {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}
