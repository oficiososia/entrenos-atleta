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

/**
 * Unos días de la semana (1 = lunes … 7 = domingo, como `available_days`) en
 * palabras: «Lunes, miércoles y viernes»; los siete, «Todos los días»;
 * ninguno, «». Lo usa la tira de días de Disponibilidad (plan de
 * intuitividad 14-nov: la «X» de miércoles no se adivina). Aquí y no en
 * `lib/athlete/agenda.ts`, que es solo de servidor.
 */
export function diasEnPalabras(dias: readonly number[]): string {
  const nombres = DIA_LARGO.filter((_, i) => dias.includes(i + 1)).map((d) => d.toLowerCase());
  if (nombres.length === 7) return "Todos los días";
  if (nombres.length === 0) return "";
  const lista = new Intl.ListFormat("es", { type: "conjunction" }).format(nombres);
  return lista.charAt(0).toUpperCase() + lista.slice(1);
}
