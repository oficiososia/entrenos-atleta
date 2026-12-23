/**
 * fecha.ts — las fechas escritas de la agenda, sin nada de servidor (las
 * mismas que `dias.tsx`, que no se puede importar desde el cliente porque
 * arrastra la previsualización de las sesiones).
 */
import { DIA_LARGO, MONTH_NAMES } from "./labels";

export function diaDelMes(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** «28 sep». */
export function fechaCorta(iso: string): string {
  return `${diaDelMes(iso)} ${MONTH_NAMES[Number(iso.slice(5, 7)) - 1].slice(0, 3)}`;
}

/** 0 = lunes … 6 = domingo. */
export function diaDeLaSemana(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** «Diciembre». */
export function nombreDelMes(month: number): string {
  const m = MONTH_NAMES[month - 1];
  return m.charAt(0).toUpperCase() + m.slice(1);
}

/**
 * El titular del día elegido: «miércoles 23» (con «Hoy, » delante si lo es,
 * que pinta aparte quien lo usa) o «Sábado 19»; «de noviembre» solo si el día
 * es de otro mes que el que se ve.
 */
export function titularDelDia(iso: string, mesQueSeVe: number): { hoyDelante: boolean; texto: string } {
  const nombre = DIA_LARGO[diaDeLaSemana(iso)];
  const otroMes = Number(iso.slice(5, 7)) !== mesQueSeVe ? ` de ${MONTH_NAMES[Number(iso.slice(5, 7)) - 1]}` : "";
  return { hoyDelante: false, texto: `${nombre} ${diaDelMes(iso)}${otroMes}` };
}

/** «21–27 dic» o «28 dic – 3 ene». */
export function rangoDeLaSemana(lunes: string, domingo: string): string {
  if (lunes.slice(0, 7) === domingo.slice(0, 7)) return `${diaDelMes(lunes)}–${fechaCorta(domingo)}`;
  return `${fechaCorta(lunes)} – ${fechaCorta(domingo)}`;
}
