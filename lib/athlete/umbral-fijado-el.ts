/**
 * «Fijado el 3 dic por tu entrenador»: cuándo fijó el entrenador el umbral de
 * cada deporte (21-dic-2026).
 *
 * La fecha es `athlete_thresholds.umbral_fijado_at`, que pone un disparador
 * solo cuando cambia el número (migración
 * `entrenos-online/supabase/migrations/20261221100000_umbral_fijado_el.sql`,
 * NO APLICADA a día de hoy). Mientras no esté aplicada, la columna no existe y
 * la lectura falla: entonces no hay fechas y Zonas se ve como siempre. Las
 * filas de antes de la migración tampoco tienen fecha (null): no se enseña.
 *
 * Lo puro aquí; la lectura, `leerUmbralesFijadosEl` en `zones-queries.ts`.
 */

const FECHA = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Madrid",
});

function partes(x: Date): Partial<Record<Intl.DateTimeFormatPartTypes, string>> {
  return Object.fromEntries(FECHA.formatToParts(x).map((p) => [p.type, p.value]));
}

/** «3 dic» (o «3 dic 2025» si no es de este año), en hora de Madrid. */
export function fechaCortaDelUmbral(iso: string, ahora: Date = new Date()): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const p = partes(d);
  const mes = (p.month ?? "").replace(/\.$/, "");
  const dia = `${p.day} ${mes}`;
  return p.year === partes(ahora).year ? dia : `${dia} ${p.year}`;
}

/** La línea de Zonas, o `null` si no hay fecha que dar. */
export function textoFijadoEl(iso: string | null | undefined, ahora: Date = new Date()): string | null {
  if (!iso) return null;
  const f = fechaCortaDelUmbral(iso, ahora);
  return f ? `Fijado el ${f} por tu entrenador` : null;
}
