/** Nombres en minúscula: el título del diseño es «agosto 2026», no «Agosto». */
export const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

/** La semana empieza en lunes, igual que `buildMonthGrid`. */
export const WEEKDAYS = [
  "Lun",
  "Mar",
  "Mié",
  "Jue",
  "Vie",
  "Sáb",
  "Dom",
] as const;

export function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

export function nextYm(year: number, month: number): string {
  return month === 12 ? `${year + 1}-01` : `${year}-${pad2(month + 1)}`;
}

export function prevYm(year: number, month: number): string {
  return month === 1 ? `${year - 1}-12` : `${year}-${pad2(month - 1)}`;
}
