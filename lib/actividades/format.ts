/**
 * Helpers de formato para métricas de actividades. Sin dependencias.
 * No tienen "server-only": valen para server y cliente.
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";

/**
 * Lo que devuelven estos `format*` cuando no hay dato. Una cifra que lo lleva
 * no se pinta en el detalle de una actividad (`conDato`): un «—» de relleno
 * ocupa una celda y no dice nada.
 */
export const SIN_DATO = "—";

/** Las cifras que traen dato: fuera las que salieron en `SIN_DATO`. */
export function conDato<T extends { valor: string }>(cifras: T[]): T[] {
  return cifras.filter((c) => c.valor !== SIN_DATO);
}

/**
 * Número en formato español: coma decimal, y el punto de millar que ya
 * decide la propia locale `es-ES` — SIN pasar `useGrouping`.
 *
 * ESTO NO ES UN DESCUIDO. `Intl` con `es-ES` agrupa con la convención RAE
 * (`minimumGroupingDigits = 2` de CLDR): un número de 4 cifras sale SIN
 * punto ("2122"), y uno de 5 SÍ lo lleva ("28.741"). Esa decisión NO nace en
 * este fichero — ya vivía, documentada, en `localeNumber` de
 * `lib/actividades/totales.ts`. Aquí hubo brevemente una segunda convención
 * (`useGrouping: "always"`, que agrupa desde 4 cifras) porque el primer
 * encargo de este arreglo puso "2.122 km" como ejemplo literal sin caer en
 * que el repo ya había resuelto esto — un error detectado y corregido el
 * mismo día (2026-08-28). Si vuelves a ver "2.122" en un ejemplo y te tienta
 * "arreglarlo": NO — es "2122 km", y así lo fija el test.
 *
 * Duplicado a propósito del helper homónimo de `stats.ts`: aquel fichero es
 * `server-only` y este vive también en cliente, así que no puede importarlo.
 */
function localeNumber(n: number, fractionDigits = 0): string {
  return n.toLocaleString("es-ES", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * Distancia de una sesión o actividad (no de un total: para eso está
 * `formatTotalDistance` en `lib/actividades/totales.ts`, con su propio criterio).
 *
 * Decimales que escalan con la magnitud del km mostrado:
 *   - < 1.000 m         → metros enteros ("950 m") — nunca cambia de unidad.
 *   - 1.000 m – 999,9 km → 1 decimal ("90,7 km"): es la cifra que comprueba
 *     un atleta mirando su sesión, y un segundo decimal no añade nada.
 *   - ≥ 1.000 km         → sin decimales ("2122 km", "9999 km", "28.741 km"):
 *     a partir de mil kilómetros el decimal deja de ser legible, así que
 *     este tramo comparte criterio con el de ≥10.000 en vez de saltar de
 *     estilo dos veces en la misma función. El punto de millar en sí lo
 *     decide `localeNumber` con la convención RAE (ver su comentario): entra
 *     solo a partir de 5 cifras, así que "2122 km" no lo lleva y "28.741 km"
 *     sí.
 */
export function formatDistance(m: number | null | undefined, disciplina?: DisciplineCode | null): string {
  if (m == null) return SIN_DATO;
  // La natación se cuenta siempre en metros («3200 m», no «3,2 km»): así se nada y se programa.
  if (m < 1000 || disciplina === "natacion") return `${localeNumber(Math.round(m))} m`;
  const km = m / 1000;
  if (km >= 1000) return `${localeNumber(Math.round(km))} km`;
  return `${localeNumber(km, 1)} km`;
}

/* Duración humana redondeada: "1h 23min" / "45 min" / "30 s" — para resúmenes */
export function formatDuration(s: number | null | undefined): string {
  if (s == null) return SIN_DATO;
  const total = Math.round(s);
  if (total < 60) return `${total}s`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h}h ${m}min`;
  return `${m} min`;
}

/**
 * Duración precisa: "4:59", "45:32", "1:23:45" — para splits/laps donde los
 * segundos importan. SIEMPRE muestra segundos.
 */
export function formatTimePrecise(s: number | null | undefined): string {
  if (s == null) return SIN_DATO;
  const total = Math.round(s);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/** Convierte segundos a "M:SS" arreglando el caso de carry (59.6 → 1:00). */
function secondsToMmSs(secondsFloat: number): { min: number; sec: number } {
  let min = Math.floor(secondsFloat / 60);
  let sec = Math.round(secondsFloat % 60);
  if (sec === 60) {
    sec = 0;
    min += 1;
  }
  return { min, sec };
}

/* Pace running: min:ss/km a partir de speed (m/s) */
export function formatPace(speed_ms: number | null | undefined): string {
  if (!speed_ms || speed_ms <= 0) return SIN_DATO;
  const { min, sec } = secondsToMmSs(1000 / speed_ms);
  return `${min}:${String(sec).padStart(2, "0")}/km`;
}

/* Pace natación: min:ss/100m */
export function formatSwimPace(speed_ms: number | null | undefined): string {
  if (!speed_ms || speed_ms <= 0) return SIN_DATO;
  const { min, sec } = secondsToMmSs(100 / speed_ms);
  return `${min}:${String(sec).padStart(2, "0")}/100m`;
}

/** Pace /100m a partir de segundos por 100m. */
export function formatPaceFromSec(secPer100: number | null | undefined): string {
  if (secPer100 == null || !Number.isFinite(secPer100) || secPer100 <= 0) return SIN_DATO;
  const { min, sec } = secondsToMmSs(secPer100);
  return `${min}:${String(sec).padStart(2, "0")}/100m`;
}

/* Velocidad ciclismo: km/h — 1 decimal, nunca pasa de 3 cifras enteras. */
export function formatSpeed(speed_ms: number | null | undefined): string {
  if (!speed_ms || speed_ms <= 0) return SIN_DATO;
  const kmh = speed_ms * 3.6;
  return `${localeNumber(kmh, 1)} km/h`;
}

/**
 * Devuelve la métrica de "ritmo/velocidad" adecuada para la disciplina dada.
 */
export function formatIntensity(
  speed_ms: number | null | undefined,
  discipline: DisciplineCode | null,
): string {
  switch (discipline) {
    case "carrera":
      return formatPace(speed_ms);
    case "natacion":
      return formatSwimPace(speed_ms);
    case "ciclismo":
      return formatSpeed(speed_ms);
    default:
      return formatSpeed(speed_ms);
  }
}

export function intensityLabel(discipline: DisciplineCode | null): string {
  switch (discipline) {
    case "carrera":
      return "Ritmo";
    case "natacion":
      return "Ritmo";
    case "ciclismo":
      return "Velocidad";
    default:
      return "Vel.";
  }
}

export function formatHR(bpm: number | null | undefined): string {
  if (!bpm) return SIN_DATO;
  return `${localeNumber(Math.round(bpm))} bpm`;
}

/** Vatios: sin decimales. Agrupa por si acaso (picos de sprint ≥ 1.000 W). */
export function formatPower(w: number | null | undefined): string {
  if (!w) return SIN_DATO;
  return `${localeNumber(Math.round(w))} W`;
}

/** Desnivel: sin decimales. Un puerto largo agrupa igual que una distancia. */
export function formatElevation(m: number | null | undefined): string {
  if (m == null) return SIN_DATO;
  return `${localeNumber(Math.round(m))} m`;
}

/** Diferencia de elevación con signo correcto (sin "+0 m" raros). */
export function formatElevationDelta(m: number | null | undefined): string {
  if (m == null) return SIN_DATO;
  const r = Math.round(m);
  if (r === 0) return "0 m";
  const signo = r > 0 ? "+" : "-";
  return `${signo}${localeNumber(Math.abs(r))} m`;
}

export function formatCalories(c: number | null | undefined): string {
  if (!c) return SIN_DATO;
  return `${localeNumber(Math.round(c))} kcal`;
}

/**
 * Porcentaje de cumplimiento (0–100, a veces algo más si se pasa del plan).
 * Sin decimales: nadie necesita "87,3%" para saber si cumplió la sesión.
 */
export function formatPercent(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return SIN_DATO;
  return `${localeNumber(Math.round(pct))}%`;
}

/**
 * Formato de cadencia según deporte. En carrera la actividad trae la cadencia
 * de un solo pie (strides/min, como el FIT) — multiplicamos por 2 para
 * mostrarla en ppm.
 */
export function formatCadence(
  value: number | null | undefined,
  kind: "ppm" | "rpm" | "strokes" | null,
): string {
  if (value == null || !kind) return SIN_DATO;
  switch (kind) {
    case "ppm":
      return `${localeNumber(Math.round(value * 2))} ppm`;
    case "rpm":
      return `${localeNumber(Math.round(value))} rpm`;
    case "strokes":
      return `${localeNumber(Math.round(value))} br/min`;
  }
}

export function cadenceLabel(
  kind: "ppm" | "rpm" | "strokes" | null,
): string {
  switch (kind) {
    case "ppm":
      return "Cadencia";
    case "rpm":
      return "Cadencia";
    case "strokes":
      return "Brazadas";
    default:
      return "Cadencia";
  }
}

/*
 * LA HORA Y EL DÍA DE UNA ACTIVIDAD SON LOS DEL RELOJ DEL ATLETA.
 *
 * `start_date_local` guarda la hora local del atleta COMO SI fuera UTC: es un
 * `timestamptz` y la base lo devuelve «2026-12-19T08:30:00+00:00» para una
 * salida a las 8:30 de su reloj (por eso el SQL saca el día con
 * `start_date_local at time zone 'UTC'`). Se lee siempre en UTC, nunca en el
 * huso de quien pinta: formatearlo con el del proceso daba «08:30» en el
 * servidor (UTC) y «09:30» en un navegador en Madrid, que es el error de
 * hidratación #418 del día sin plan (25-dic-2026) y, ya hidratado, una hora
 * falsa en pantalla. Así servidor y cliente escriben lo mismo, estén donde estén.
 */

/** ¿Trae el texto su desfase («Z», «+00:00», «+0100»)? */
const CON_DESFASE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

/**
 * El instante que hay que leer en UTC. Una hora escrita sin desfase («…T08:30:00»,
 * una subida a mano) ya es la del reloj: se toma como UTC en vez de dejar que
 * el motor la interprete en el huso del proceso.
 */
function relojDeLaActividad(iso: string): Date {
  return new Date(iso.includes("T") && !CON_DESFASE.test(iso) ? `${iso}Z` : iso);
}

const DIA_CORTO = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const HORA_CORTA = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });

/** «sáb, 19 dic»: el día del reloj del atleta (su `start_date_local`). */
export function formatDateShort(iso: string): string {
  return DIA_CORTO.format(relojDeLaActividad(iso));
}

/** «08:30»: la hora del reloj del atleta (su `start_date_local`), en 24 horas. */
export function formatTimeShort(iso: string): string {
  return HORA_CORTA.format(relojDeLaActividad(iso));
}
