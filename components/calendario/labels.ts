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

/**
 * Iniciales de los días, de lunes a domingo (la X es el miércoles, como en los
 * calendarios de aquí). Las usan el mes en el móvil (`mes.tsx`), «Esta semana»
 * (`components/hoy/panel-semana.tsx`) y «Próximos días»
 * (`components/meteo/proximos-dias.tsx`).
 */
export const INICIALES = ["L", "M", "X", "J", "V", "S", "D"] as const;

/** Los días con todas sus letras, de lunes a domingo, para los nombres accesibles. */
export const DIA_LARGO = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;

export function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}
