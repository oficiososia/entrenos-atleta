import type { DisciplineCode } from "@/lib/workouts/stringify";

import { sportToDiscipline } from "./discipline";
import type { Actividad } from "./fusion";

/**
 * TOTALES del atleta por disciplina — últimas 4 semanas, lo que va de año y
 * todo lo que hay — sumados de SUS ACTIVIDADES (las de cualquier fuente, ya
 * fundidas por `leer.ts`: la misma sesión por dos vías cuenta una vez). «Siempre»
 * es desde la primera actividad que tiene la app, y la vista lo dice con su
 * fecha.
 *
 * Puro. Lo llama `getAthleteTotalsForAthlete` (cached-queries.ts) y lo pinta
 * `components/actividades/totals-by-discipline.tsx` en /analitica.
 *
 * REGLA DE HONESTIDAD: un periodo sin actividades vale 0 actividades; una
 * métrica que ninguna actividad del periodo trae vale `null` y la UI pinta
 * «—», nunca un 0 inventado.
 */

export const TOTALS_PERIODS = ["recent", "ytd", "all"] as const;
export type TotalsPeriod = (typeof TOTALS_PERIODS)[number];

/** Orden de presentación: el del triatlón. */
export const TOTALS_DISCIPLINES: readonly DisciplineCode[] = [
  "natacion",
  "ciclismo",
  "carrera",
];

export const PERIOD_LABELS: Record<TotalsPeriod, string> = {
  // «28 días» y no «4 semanas»: a 320 la etiqueta salía «4 sema…» en el
  // selector de tres columnas iguales (QA 9-nov, B-15). Es el mismo periodo.
  recent: "28 días",
  ytd: "Este año",
  all: "Siempre",
};

/** Días de «4 semanas», hoy incluido. */
const DIAS_RECIENTES = 28;

export interface PeriodTotals {
  /** Nº de actividades. */
  count: number;
  /** Distancia en metros. `null` = ninguna actividad del periodo la trae. */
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
  /** Día (`AAAA-MM-DD`) de la primera actividad: desde cuándo cuenta «Siempre». */
  desde: string;
}

/** Lo que se suma de cada actividad. */
export type ActividadParaTotales = Pick<
  Actividad,
  "sport_type" | "start_date_local" | "distance_m" | "moving_time_s" | "total_elevation_gain"
>;

/* -------------------------------------------------------------------------- */
/* Suma (puro)                                                                */
/* -------------------------------------------------------------------------- */

function vacio(): PeriodTotals {
  return { count: 0, distanceM: null, movingTimeS: null, elevationGainM: null };
}

function sumar(acc: number | null, v: number | null | undefined): number | null {
  if (v == null || !Number.isFinite(v) || v < 0) return acc;
  return (acc ?? 0) + v;
}

function anadir(p: PeriodTotals, a: ActividadParaTotales): void {
  p.count += 1;
  p.distanceM = sumar(p.distanceM, a.distance_m);
  p.movingTimeS = sumar(p.movingTimeS, a.moving_time_s);
  p.elevationGainM = sumar(p.elevationGainM, a.total_elevation_gain);
}

/** El día `n` días antes de `dia` (`AAAA-MM-DD`). */
function diasAntes(dia: string, n: number): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/**
 * Los totales de `actividades` vistos desde el día `hoy` (`AAAA-MM-DD`, hora
 * local del atleta). `null` si no hay NI UNA actividad de natación, ciclismo o
 * carrera: no hay nada honesto que pintar y la sección se degrada en vez de
 * enseñar una rejilla de ceros. Lo posterior a `hoy` no cuenta.
 */
export function totalesDesdeActividades(
  actividades: readonly ActividadParaTotales[],
  hoy: string,
): AthleteTotals | null {
  const inicioReciente = diasAntes(hoy, DIAS_RECIENTES - 1);
  const inicioAno = `${hoy.slice(0, 4)}-01-01`;

  const porDisciplina = new Map<DisciplineCode, DisciplineTotals>();
  let desde: string | null = null;

  for (const a of actividades) {
    const dia = a.start_date_local.slice(0, 10);
    if (dia > hoy) continue;
    const disciplina = sportToDiscipline(a.sport_type);
    if (!disciplina || !TOTALS_DISCIPLINES.includes(disciplina)) continue;

    let t = porDisciplina.get(disciplina);
    if (!t) {
      t = { discipline: disciplina, recent: vacio(), ytd: vacio(), all: vacio() };
      porDisciplina.set(disciplina, t);
    }
    anadir(t.all, a);
    if (dia >= inicioAno) anadir(t.ytd, a);
    if (dia >= inicioReciente) anadir(t.recent, a);
    if (desde == null || dia < desde) desde = dia;
  }

  const disciplines = TOTALS_DISCIPLINES.flatMap((d) => {
    const t = porDisciplina.get(d);
    return t ? [t] : [];
  });
  if (disciplines.length === 0 || desde == null) return null;
  return { disciplines, desde };
}

/** La natación no acumula desnivel: no mostramos esa columna. */
export function disciplineShowsElevation(d: DisciplineCode): boolean {
  return d !== "natacion";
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
