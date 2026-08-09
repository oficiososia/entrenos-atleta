import "server-only";

import type { AthleteAssignment, ComplianceKind } from "@/lib/athlete/queries";

/**
 * Helpers de "Agenda + Foco" para la pantalla "Mis entrenos".
 *
 * Calculan la semana actual (lun-dom) sobre la fecha del servidor (Europe/Madrid
 * lo aprox. via Date local) y agrupan los assignments por día.
 *
 * Portado fielmente del prototipo /tmp/design-h9yv/.../app/data.jsx pero
 * adaptado para que el ancla "hoy" se calcule en runtime (no harcodeado).
 */

export const WEEKDAY_SHORT = [
  "Lun",
  "Mar",
  "Mié",
  "Jue",
  "Vie",
  "Sáb",
  "Dom",
] as const;

const WEEKDAY_LONG = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
] as const;

const WEEKDAY_LONG_FROM_MONDAY = [
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
  "domingo",
] as const;

const MONTH_SHORT = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

const WEEKDAY_TINY = [
  "dom",
  "lun",
  "mar",
  "mié",
  "jue",
  "vie",
  "sáb",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isoOfUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(
    date.getUTCMonth() + 1,
  )}-${pad2(date.getUTCDate())}`;
}

/** Semana lunes→domingo (7 ISO dates) que contiene a `anchorIso`. */
export function weekIsosOf(anchorIso: string): string[] {
  const anchor = parseIso(anchorIso);
  const wd = anchor.getUTCDay(); // 0=dom
  const offsetToMonday = wd === 0 ? -6 : 1 - wd;
  const monday = new Date(anchor);
  monday.setUTCDate(anchor.getUTCDate() + offsetToMonday);
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    out.push(isoOfUtc(d));
  }
  return out;
}

/** Índice 0-6 (lun..dom) dentro de la semana. */
export function weekdayIndex(iso: string): number {
  const wd = parseIso(iso).getUTCDay();
  return wd === 0 ? 6 : wd - 1;
}

export function dayNum(iso: string): number {
  return Number(iso.slice(8, 10));
}

export function monthName(iso: string): string {
  return MONTH_SHORT[Number(iso.slice(5, 7)) - 1];
}

export function weekdayLongFromIso(iso: string): string {
  return WEEKDAY_LONG[parseIso(iso).getUTCDay()];
}

export function weekdayTinyFromIso(iso: string): string {
  return WEEKDAY_TINY[parseIso(iso).getUTCDay()];
}

/** "Hoy" | "Ayer" | "Mañana" | null. */
export function relativeDay(iso: string, todayIsoStr: string): string | null {
  const t = parseIso(todayIsoStr).getTime();
  const d = parseIso(iso).getTime();
  const diff = Math.round((d - t) / 86_400_000);
  if (diff === 0) return "Hoy";
  if (diff === -1) return "Ayer";
  if (diff === 1) return "Mañana";
  return null;
}

/**
 * Cuenta atrás legible hasta un evento, en UNA escala coherente en vez de
 * conmutar de unidad según la pantalla.
 *
 * Antes esto vivía duplicado con reglas distintas: la portada (`GoalCard`)
 * medía siempre en semanas — un evento a 44 semanas leía "en 44 semanas" — y
 * `/objetivos` cambiaba a meses pasadas las 12 semanas — el MISMO evento leía
 * "En 10 meses" ahí. Mismo dato, misma pantalla de producto, dos unidades:
 * hacía dudar de si eran la misma cosa.
 *
 * La escala no es arbitraria:
 * - Días solo para lo inminente (<7): "en 3 días" orienta más que "en 1
 *   semana" redondeando hacia arriba, y "Hoy"/"Mañana" reutilizan la misma
 *   fórmula que ya usa el resto de la app (ver `relativeDay`).
 * - Semanas es la unidad PRINCIPAL —de 1 a 12— porque el plan de un
 *   triatleta se organiza en semanas (micro/mesociclos): "en 6 semanas" dice
 *   "quedan N bloques de carga" de un vistazo; "en mes y medio" no.
 * - Meses solo cuando faltan más de 12 semanas: para un objetivo a un año
 *   vista, "en 44 semanas" no orienta más que "en 10 meses" y es más ruido
 *   visual sin más información real.
 */
export function eventCountdownLabel(eventIso: string, todayIso: string): string {
  if (eventIso < todayIso) return "Pasado";
  if (eventIso === todayIso) return "Hoy";

  const diffDays = Math.round(
    (parseIso(eventIso).getTime() - parseIso(todayIso).getTime()) / 86_400_000,
  );

  if (diffDays === 1) return "Mañana";
  if (diffDays < 7) return `En ${diffDays} días`;

  const weeks = Math.ceil(diffDays / 7);
  if (weeks <= 12) return weeks === 1 ? "En 1 semana" : `En ${weeks} semanas`;

  // A partir de aquí `weeks` es siempre ≥13 (la rama de arriba se queda con
  // todo lo ≤12), así que `months` nunca baja de 3: no hace falta singular.
  const months = Math.round(weeks / 4.345);
  if (months <= 12) return `En ${months} meses`;

  return "Más de un año";
}

export function groupByDate(
  items: AthleteAssignment[],
): Array<[string, AthleteAssignment[]]> {
  const map = new Map<string, AthleteAssignment[]>();
  for (const it of items) {
    const list = map.get(it.scheduled_date) ?? [];
    list.push(it);
    map.set(it.scheduled_date, list);
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

export interface WeeklySummary {
  /**
   * FUENTE: estado declarado por el atleta (`status === "completed"`).
   *
   * Cuenta TODOS los entrenos que el atleta ha marcado como hechos en la
   * semana, incluidos los de gimnasio (fuerza) y cualquier otro sin GPS.
   * No requiere match de Strava.
   */
  count: number;

  /**
   * FUENTE: actividad de Strava vinculada al entreno.
   *
   * `moving_time_s` del match principal. 0 si el entreno no tiene match
   * (p.ej. fuerza sin registro GPS). No se rellena con el tiempo planificado.
   *
   * AMBIGÜEDAD ANOTADA — decisión pendiente del entrenador:
   *   ¿Debe el tiempo de sesiones sin GPS contribuir a este KPI usando el
   *   tiempo PLANIFICADO (`planned.duration_s`)? Hoy NO lo hace: solo suma
   *   tiempo real medido por Strava. Consecuencia: el KPI de tiempo de una
   *   semana con fuerza subestima el tiempo total invertido. Si el entrenador
   *   prefiere "tiempo total percibido", habría que usar `planned.duration_s`
   *   cuando no hay match — pero eso mezcla fuentes heterogéneas en el mismo
   *   número, algo que esta refactorización evita expresamente.
   */
  time_s: number;

  /**
   * FUENTE: actividad de Strava vinculada al entreno (`total_elevation_gain`).
   * 0 para entrenos sin match (fuerza, indoor, etc.).
   */
  elev_m: number;

  /**
   * FUENTE: actividad de Strava vinculada al entreno (`distance_m`).
   * 0 para entrenos sin match (fuerza, indoor, etc.).
   */
  distance_m: number;

  /**
   * FUENTE: actividad de Strava vinculada al entreno (`tss`, calculado en el
   * pipeline de ingesta). 0 para entrenos sin match. Redondeado al entero.
   */
  tss: number;
}

/**
 * Resumen semanal de los entrenos de la semana indicada.
 *
 * ## Dos fuentes, dos verdades
 *
 * `count` (cumplimiento) viene del **estado declarado** por el atleta
 * (`status === "completed"`). Un entreno de fuerza marcado como hecho cuenta
 * aunque no tenga actividad de Strava vinculada.
 *
 * `time_s`, `elev_m`, `distance_m` y `tss` (carga medida) vienen
 * exclusivamente de la **actividad de Strava** del match principal. Si un
 * entreno no tiene match (gimnasio sin GPS, sesión interior sin dispositivo)
 * esos campos valen 0 para esa sesión: cada número dice la verdad de su fuente.
 *
 * Mezclar ambas fuentes en el mismo campo es el bug original: el contador
 * "hechos" solo se movía si había match de Strava, así que una sesión de
 * fuerza marcada como hecha nunca contaba.
 */
export function weeklySummary(
  items: AthleteAssignment[],
  weekIsos: string[],
): WeeklySummary {
  const set = new Set(weekIsos);
  let count = 0;
  let time_s = 0;
  let elev_m = 0;
  let distance_m = 0;
  let tss = 0;
  for (const a of items) {
    if (a.status !== "completed") continue;
    if (!set.has(a.scheduled_date)) continue;
    // Cumplimiento: se cuenta por declaración del atleta, sin match requerido.
    count++;
    // Métricas medidas: solo del match de Strava. Sin match → aportación 0.
    const m = a.strava_matches[0]?.activity;
    if (m) {
      time_s += m.moving_time_s ?? 0;
      elev_m += m.total_elevation_gain ?? 0;
      distance_m += m.distance_m ?? 0;
      tss += m.tss ?? 0;
    }
  }
  return { count, time_s, elev_m, distance_m, tss: Math.round(tss) };
}

// ─────────────────────────────────────────────────────────  WoW trend helper

export type Trend = "up" | "down" | "flat";

export interface WeekTrendResult {
  entrenos: Trend;
  time: Trend;
  elev: Trend;
  distance: Trend;
  tss: Trend;
  /** Cambios porcentuales reales (con signo) para tooltip. NaN si prev=0 y curr>0. */
  pct: {
    entrenos: number;
    time: number;
    elev: number;
    distance: number;
    tss: number;
  };
}

const TREND_PCT_THRESHOLD = 0.05; // 5%

function pctChange(curr: number, prev: number): number {
  if (prev === 0) return curr === 0 ? 0 : Number.POSITIVE_INFINITY;
  return (curr - prev) / prev;
}

function classifyPct(curr: number, prev: number): Trend {
  if (prev === 0 && curr === 0) return "flat";
  if (prev === 0) return curr > 0 ? "up" : "down";
  const delta = (curr - prev) / prev;
  if (Math.abs(delta) < TREND_PCT_THRESHOLD) return "flat";
  return delta > 0 ? "up" : "down";
}

function classifyCount(curr: number, prev: number): Trend {
  const diff = curr - prev;
  if (Math.abs(diff) < 1) return "flat";
  return diff > 0 ? "up" : "down";
}

/**
 * Compara dos resúmenes semanales y devuelve tendencia + % real por KPI.
 *
 * Convención:
 * - `entrenos` (count): umbral por número absoluto, diff ≥ 1 → up/down.
 * - resto (time/elev/distance/tss): umbral 5% sobre prev.
 * - prev=0 y curr=0 → "flat".
 * - prev=0 y curr>0 → "up" (pct = Infinity, el caller decide cómo mostrarlo).
 *
 * Ejemplos:
 *   weekTrend({count:5,tss:300,...}, {count:3,tss:200,...}) → entrenos:'up', tss:'up'
 *   weekTrend({count:5,tss:280,...}, {count:5,tss:290,...}) → entrenos:'flat', tss:'flat' (<5%)
 *   weekTrend({count:0,tss:0,...},   {count:0,tss:0,...})   → todos 'flat'
 */
export function weekTrend(
  curr: WeeklySummary,
  prev: WeeklySummary,
): WeekTrendResult {
  return {
    entrenos: classifyCount(curr.count, prev.count),
    time: classifyPct(curr.time_s, prev.time_s),
    elev: classifyPct(curr.elev_m, prev.elev_m),
    distance: classifyPct(curr.distance_m, prev.distance_m),
    tss: classifyPct(curr.tss, prev.tss),
    pct: {
      entrenos: pctChange(curr.count, prev.count),
      time: pctChange(curr.time_s, prev.time_s),
      elev: pctChange(curr.elev_m, prev.elev_m),
      distance: pctChange(curr.distance_m, prev.distance_m),
      tss: pctChange(curr.tss, prev.tss),
    },
  };
}

/** Carga por día (segundos): real si hay match, planeada si no (salvo skipped). */
export function weekLoad(
  items: AthleteAssignment[],
  weekIsos: string[],
): number[] {
  return weekIsos.map((iso) => {
    let s = 0;
    for (const a of items) {
      if (a.scheduled_date !== iso) continue;
      const m = a.strava_matches[0]?.activity;
      if (m?.moving_time_s) {
        s += m.moving_time_s;
      } else if (a.status !== "skipped" && a.planned?.duration_s) {
        s += a.planned.duration_s;
      }
    }
    return s;
  });
}

/** Color de "acento" para el día/segmento — refleja status manual si compliance pending. */
export function accentVarForAssignment(a: AthleteAssignment): string {
  const k = a.compliance.kind;
  if (k === "pending") {
    if (a.status === "completed") return "var(--color-success)";
    if (a.status === "skipped") return "var(--color-warning)";
    return "var(--color-border)";
  }
  return complianceColorVar(k);
}

export function complianceColorVar(kind: ComplianceKind): string {
  switch (kind) {
    case "ok":
      return "var(--color-success)";
    case "partial":
    case "off":
      return "var(--color-warning)";
    case "missed":
      return "var(--color-danger)";
    case "unplanned":
      return "var(--color-info)";
    case "pending":
    default:
      return "var(--color-border)";
  }
}

/** Color "dominante" de un grupo de entrenos del mismo día. */
export function dayAccent(items: AthleteAssignment[]): string {
  const prio: Record<string, number> = {
    missed: 4,
    off: 3,
    partial: 3,
    pending: 1,
    ok: 2,
    unplanned: 2,
  };
  let best: ComplianceKind | null = null;
  let bestP = -1;
  for (const a of items) {
    const k: ComplianceKind =
      a.compliance.kind === "pending" && a.status === "completed"
        ? "ok"
        : a.compliance.kind;
    const p = prio[k] ?? 0;
    if (p > bestP) {
      bestP = p;
      best = k;
    }
  }
  return best ? complianceColorVar(best) : "var(--color-border)";
}

export function weekRangeLabel(weekIsos: string[]): string {
  const a = weekIsos[0];
  const b = weekIsos[6];
  if (monthName(a) === monthName(b)) {
    return `${dayNum(a)}–${dayNum(b)} ${monthName(b)}`;
  }
  return `${dayNum(a)} ${monthName(a)} – ${dayNum(b)} ${monthName(b)}`;
}

export { WEEKDAY_LONG_FROM_MONDAY };
