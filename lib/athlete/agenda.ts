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
  count: number;
  time_s: number;
  elev_m: number;
  distance_m: number;
}

/**
 * Resumen semanal sólo con entrenos completados y con match de Strava
 * dentro de los 7 días de la semana actual.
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
  for (const a of items) {
    if (a.status !== "completed") continue;
    const m = a.strava_matches[0]?.activity;
    if (!m) continue;
    if (!set.has(a.scheduled_date)) continue;
    count++;
    time_s += m.moving_time_s ?? 0;
    elev_m += m.total_elevation_gain ?? 0;
    distance_m += m.distance_m ?? 0;
  }
  return { count, time_s, elev_m, distance_m };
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
