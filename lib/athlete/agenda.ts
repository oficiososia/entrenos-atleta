import "server-only";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";

/**
 * Helpers de "Agenda + Foco" para la pantalla "Mis entrenos".
 *
 * Calculan la semana actual (lun-dom) sobre el día de hoy en Europe/Madrid
 * (`todayIso`) y agrupan los assignments por día.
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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * El «hoy» de la app («YYYY-MM-DD»): el día en Europe/Madrid, corra donde
 * corra. El servidor de producción va en UTC, y con su fecha local, entre las
 * 00:00 y la 01:00 (las 02:00 en verano) «hoy» era todavía ayer (26-dic-2026).
 * Es el mismo que usa el grupo (`hoyEnMadrid`): un solo criterio.
 */
export function todayIso(now: Date = new Date()): string {
  return hoyEnMadrid(now);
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

/** Carga por día (segundos): real si hay match, planeada si no (salvo skipped). */
export function weekLoad(
  items: AthleteAssignment[],
  weekIsos: string[],
): number[] {
  return weekIsos.map((iso) => {
    let s = 0;
    for (const a of items) {
      if (a.scheduled_date !== iso) continue;
      const m = a.actividades_emparejadas[0]?.activity;
      if (m?.moving_time_s) {
        s += m.moving_time_s;
      } else if (a.status !== "skipped" && a.planned?.duration_s) {
        s += a.planned.duration_s;
      }
    }
    return s;
  });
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
