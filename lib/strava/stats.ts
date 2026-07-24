import "server-only";

import type { DisciplineCode } from "@/lib/workouts/stringify";
import { stravaFetchWithToken } from "./client";

/**
 * Totales del atleta — `GET /athletes/{id}/stats` de Strava.
 *
 * Strava calcula y mantiene estos agregados por su cuenta; son la única vía
 * barata de tener el "de siempre" (no lo podemos reconstruir: solo
 * sincronizamos una ventana de actividades). Devuelve, por disciplina:
 *   - `recent_*`: últimas 4 semanas
 *   - `ytd_*`   : lo que va de año
 *   - `all_*`   : histórico completo
 *
 * Unidades de Strava: distancia y desnivel en METROS, tiempos en SEGUNDOS.
 *
 * Todo lo de este módulo es puro salvo `fetchAthleteStats`. La caché y la
 * degradación viven en `lib/strava/cached-queries.ts`.
 *
 * REGLA DE HONESTIDAD: si Strava no manda un campo, aquí vale `null` y la UI
 * pinta "—". Un `0` solo aparece si Strava dice literalmente 0.
 */

/* -------------------------------------------------------------------------- */
/* Tipos                                                                      */
/* -------------------------------------------------------------------------- */

export const TOTALS_PERIODS = ["recent", "ytd", "all"] as const;
export type TotalsPeriod = (typeof TOTALS_PERIODS)[number];

/** Orden de presentación: el del triatlón. */
export const TOTALS_DISCIPLINES: readonly DisciplineCode[] = [
  "natacion",
  "ciclismo",
  "carrera",
];

export const PERIOD_LABELS: Record<TotalsPeriod, string> = {
  recent: "4 semanas",
  ytd: "Este año",
  all: "Siempre",
};

/** Sufijo que usa Strava en las claves (`recent_swim_totals`, …). */
const STRAVA_SPORT_KEY: Record<DisciplineCode, "swim" | "ride" | "run"> = {
  natacion: "swim",
  ciclismo: "ride",
  carrera: "run",
};

export interface PeriodTotals {
  /** Nº de actividades. `null` = Strava no lo mandó. */
  count: number | null;
  /** Distancia en metros. */
  distanceM: number | null;
  /** Tiempo en movimiento en segundos. */
  movingTimeS: number | null;
  /** Desnivel positivo acumulado en metros. */
  elevationGainM: number | null;
}

export interface DisciplineTotals {
  discipline: DisciplineCode;
  recent: PeriodTotals;
  ytd: PeriodTotals;
  all: PeriodTotals;
}

export interface AthleteTotals {
  /** Solo las disciplinas con actividad real (sin filas de ceros). */
  disciplines: DisciplineTotals[];
  biggestRideDistanceM: number | null;
  biggestClimbElevationM: number | null;
}

/* -------------------------------------------------------------------------- */
/* Llamada a la API                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Trae el payload crudo de `/athletes/{id}/stats`.
 *
 * `stravaAthleteId` es el id de Strava (`strava_connections.strava_athlete_id`),
 * NO el id interno del atleta. El endpoint exige que el token pertenezca a ese
 * mismo atleta; con el token de otro devuelve totales vacíos.
 *
 * Lanza si Strava responde != 2xx (rate limit incluido) — el llamante decide
 * cómo degradar.
 */
export async function fetchAthleteStats(
  stravaAthleteId: number,
  accessToken: string,
): Promise<unknown> {
  return stravaFetchWithToken<unknown>(
    `/athletes/${stravaAthleteId}/stats`,
    accessToken,
  );
}

/* -------------------------------------------------------------------------- */
/* Parseo (puro)                                                              */
/* -------------------------------------------------------------------------- */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Número finito y no negativo, o `null`. Cualquier otra cosa (undefined, null,
 * string, NaN, negativo) es "no lo sabemos" — nunca 0.
 */
function num(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
  return v;
}

function parsePeriodTotals(raw: unknown): PeriodTotals {
  if (!isRecord(raw)) {
    return {
      count: null,
      distanceM: null,
      movingTimeS: null,
      elevationGainM: null,
    };
  }
  const count = num(raw.count);
  return {
    count: count == null ? null : Math.round(count),
    distanceM: num(raw.distance),
    movingTimeS: num(raw.moving_time),
    elevationGainM: num(raw.elevation_gain),
  };
}

/** ¿Este periodo tiene algo que contar? (0 actividades no es "algo"). */
function periodHasActivity(p: PeriodTotals): boolean {
  return (
    (p.count ?? 0) > 0 || (p.distanceM ?? 0) > 0 || (p.movingTimeS ?? 0) > 0
  );
}

/** Una disciplina se pinta solo si el atleta la practica de verdad. */
export function disciplineHasActivity(d: DisciplineTotals): boolean {
  return periodHasActivity(d.all) || periodHasActivity(d.ytd) ||
    periodHasActivity(d.recent);
}

/** La natación no acumula desnivel: no mostramos esa columna. */
export function disciplineShowsElevation(d: DisciplineCode): boolean {
  return d !== "natacion";
}

/**
 * Convierte el payload de Strava en el modelo de la UI.
 *
 * Devuelve `null` si el payload no es un objeto o si no hay NI UNA disciplina
 * con actividad — en ese caso no hay nada honesto que pintar y la sección se
 * degrada en lugar de enseñar una rejilla de ceros.
 */
export function parseAthleteTotals(raw: unknown): AthleteTotals | null {
  if (!isRecord(raw)) return null;

  const disciplines: DisciplineTotals[] = [];
  for (const discipline of TOTALS_DISCIPLINES) {
    const sport = STRAVA_SPORT_KEY[discipline];
    const entry: DisciplineTotals = {
      discipline,
      recent: parsePeriodTotals(raw[`recent_${sport}_totals`]),
      ytd: parsePeriodTotals(raw[`ytd_${sport}_totals`]),
      all: parsePeriodTotals(raw[`all_${sport}_totals`]),
    };
    if (disciplineHasActivity(entry)) disciplines.push(entry);
  }

  if (disciplines.length === 0) return null;

  return {
    disciplines,
    biggestRideDistanceM: num(raw.biggest_ride_distance),
    biggestClimbElevationM: num(raw.biggest_climb_elevation_gain),
  };
}

/* -------------------------------------------------------------------------- */
/* Formato (puro)                                                             */
/* -------------------------------------------------------------------------- */

const DASH = "—";

/**
 * Número en formato español: coma decimal y punto de millar.
 *
 * OJO: es-ES usa `minimumGroupingDigits = 2` (convención RAE), así que los
 * números de 4 cifras NO llevan punto ("1490 km") y los de 5 sí ("21.556 km").
 * No es un bug — no lo "arregles" a mano.
 */
function localeNumber(n: number, fractionDigits = 0): string {
  return n.toLocaleString("es-ES", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * Distancias de TOTALES (pueden ser miles de km), no de una sesión:
 *   950      → "950 m"
 *   12 500   → "12,5 km"
 *   1 489 876 → "1.490 km"
 */
export function formatTotalDistance(m: number | null | undefined): string {
  if (m == null || !Number.isFinite(m)) return DASH;
  if (m < 1000) return `${localeNumber(Math.round(m))} m`;
  const km = m / 1000;
  if (km < 100) return `${localeNumber(km, 1)} km`;
  return `${localeNumber(Math.round(km))} km`;
}

/**
 * Duraciones de TOTALES:
 *   1 800   → "30 min"
 *   13 229  → "3 h 40 min"
 *   3 450 770 → "958 h"
 */
export function formatTotalDuration(s: number | null | undefined): string {
  if (s == null || !Number.isFinite(s)) return DASH;
  const total = Math.round(s);
  if (total < 3600) return `${Math.round(total / 60)} min`;
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  if (h >= 100) return `${localeNumber(h)} h`;
  return `${h} h ${min} min`;
}

export function formatTotalElevation(m: number | null | undefined): string {
  if (m == null || !Number.isFinite(m)) return DASH;
  return `${localeNumber(Math.round(m))} m`;
}

export function formatTotalCount(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return DASH;
  return localeNumber(Math.round(n));
}
