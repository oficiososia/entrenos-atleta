// ESPEJO de entrenos-online/lib/strava/metrics.ts — idéntico. Un arreglo aquí debe llevarse allí (y al revés).
/**
 * Métricas derivadas de actividades de Strava: TSS (Training Stress Score),
 * IF (Intensity Factor) y la curva PMC (Performance Management Chart) con
 * CTL/ATL/TSB.
 *
 * Funciones puras, sin dependencias de DB. La capa que lee DB y aplica esto
 * vive en `metrics-sql.ts` / `metrics-backfill.ts`.
 *
 * Para la elección de fórmulas por disciplina y los fallbacks ver
 * `architecture/pmc-metrics` en engram (project: entrenos-online).
 */

import type { Step, WorkoutStructure } from "@/lib/workouts/structure";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { sportToDiscipline } from "./discipline";

/** Umbrales fisiológicos del atleta (opcionales, todos nullables). */
export interface PhysiologyThresholds {
  ftpWatts: number | null;
  thresholdHr: number | null;
  maxHr: number | null;
  /** Ritmo umbral en carrera, seg/km. */
  thresholdPaceSPerKm: number | null;
  /** Critical Swim Speed, seg/100m. */
  cssSwimSPer100m: number | null;
}

/** Subconjunto de columnas de `strava_activities` necesarias para TSS. */
export interface ActivityForTss {
  sportType: string | null;
  movingTimeS: number | null;
  distanceM: number | null;
  averageHeartrate: number | null;
  /** Normalized Power (W) — Strava lo proporciona como weighted_average_watts. */
  weightedAverageWatts: number | null;
  averageWatts: number | null;
  sufferScore: number | null;
}

export type TssBasis = "power" | "pace" | "hr" | "suffer" | "none";

export interface TssResult {
  tss: number | null;
  ifFactor: number | null;
  basis: TssBasis;
}

/* ---------------------------------------------------------------- helpers */

const TSS_CAP = 700;

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

function round3(x: number): number {
  return Math.round(x * 1000) / 1000;
}

function clampTss(tss: number): number {
  if (!Number.isFinite(tss) || tss <= 0) return 0;
  return Math.min(tss, TSS_CAP);
}

function finiteOrNull(n: number | null | undefined): n is number {
  return n != null && Number.isFinite(n) && n > 0;
}

/* ---------------------------------------------------------- TSS por deporte */

function tssCycling(a: ActivityForTss, t: PhysiologyThresholds): TssResult | null {
  if (!finiteOrNull(t.ftpWatts) || !finiteOrNull(a.movingTimeS)) return null;
  // Preferimos NP (weighted_average_watts). Si no, caemos a avg como estimación.
  const np = finiteOrNull(a.weightedAverageWatts)
    ? a.weightedAverageWatts
    : finiteOrNull(a.averageWatts)
      ? a.averageWatts
      : null;
  if (np == null) return null;

  const ifFactor = np / t.ftpWatts;
  const tss = (a.movingTimeS * np * ifFactor) / (t.ftpWatts * 3600) * 100;
  return {
    tss: round1(clampTss(tss)),
    ifFactor: round3(ifFactor),
    basis: "power",
  };
}

function tssRunningPace(
  a: ActivityForTss,
  t: PhysiologyThresholds,
): TssResult | null {
  if (
    !finiteOrNull(t.thresholdPaceSPerKm) ||
    !finiteOrNull(a.movingTimeS) ||
    !finiteOrNull(a.distanceM) ||
    a.distanceM < 100 // descarta GPS basura
  ) {
    return null;
  }
  const ngpSPerKm = a.movingTimeS / (a.distanceM / 1000);
  if (!Number.isFinite(ngpSPerKm) || ngpSPerKm <= 0) return null;
  // Más rápido = IF más alto.
  const ifFactor = t.thresholdPaceSPerKm / ngpSPerKm;
  const tss = (a.movingTimeS * ifFactor * ifFactor) / 3600 * 100;
  return {
    tss: round1(clampTss(tss)),
    ifFactor: round3(ifFactor),
    basis: "pace",
  };
}

function tssSwimPace(
  a: ActivityForTss,
  t: PhysiologyThresholds,
): TssResult | null {
  if (
    !finiteOrNull(t.cssSwimSPer100m) ||
    !finiteOrNull(a.movingTimeS) ||
    !finiteOrNull(a.distanceM) ||
    a.distanceM < 50
  ) {
    return null;
  }
  const paceSPer100 = a.movingTimeS / (a.distanceM / 100);
  if (!Number.isFinite(paceSPer100) || paceSPer100 <= 0) return null;
  const ifFactor = t.cssSwimSPer100m / paceSPer100;
  const tss = (a.movingTimeS * ifFactor * ifFactor) / 3600 * 100;
  return {
    tss: round1(clampTss(tss)),
    ifFactor: round3(ifFactor),
    basis: "pace",
  };
}

function tssHr(a: ActivityForTss, t: PhysiologyThresholds): TssResult | null {
  if (
    !finiteOrNull(t.thresholdHr) ||
    !finiteOrNull(a.averageHeartrate) ||
    !finiteOrNull(a.movingTimeS)
  ) {
    return null;
  }
  // hrTSS simplificado: IF = avgHr / thresholdHr.
  const ifFactor = a.averageHeartrate / t.thresholdHr;
  const tss = (a.movingTimeS * ifFactor * ifFactor) / 3600 * 100;
  return {
    tss: round1(clampTss(tss)),
    ifFactor: round3(ifFactor),
    basis: "hr",
  };
}

function tssSuffer(a: ActivityForTss): TssResult | null {
  if (!finiteOrNull(a.sufferScore)) return null;
  // El "Relative Effort" de Strava es aproximadamente equivalente a un TSS
  // de FC. Lo aceptamos como último recurso cuando no hay umbrales.
  return {
    tss: round1(clampTss(a.sufferScore)),
    ifFactor: null,
    basis: "suffer",
  };
}

/**
 * Calcula TSS/IF de una actividad eligiendo la mejor base disponible:
 *
 *   ciclismo → power (NP/FTP) → hr → suffer
 *   carrera  → pace (umbral)   → hr → suffer
 *   natación → pace (CSS)      → hr → suffer
 *   otros    → hr → suffer
 */
export function computeTSS(
  a: ActivityForTss,
  t: PhysiologyThresholds,
): TssResult {
  const discipline = sportToDiscipline(a.sportType);

  let result: TssResult | null = null;
  if (discipline === "ciclismo") {
    result = tssCycling(a, t) ?? tssHr(a, t);
  } else if (discipline === "carrera") {
    result = tssRunningPace(a, t) ?? tssHr(a, t);
  } else if (discipline === "natacion") {
    result = tssSwimPace(a, t) ?? tssHr(a, t);
  } else {
    result = tssHr(a, t);
  }
  if (result) return result;

  const suffer = tssSuffer(a);
  if (suffer) return suffer;

  return { tss: null, ifFactor: null, basis: "none" };
}

/* ------------------------------------------------------------- PMC / CTL ATL */

export interface PmcPoint {
  date: string;
  tss: number;
  ctl: number;
  atl: number;
  tsb: number;
}

const CTL_TAU = 42;
const ATL_TAU = 7;

/**
 * CUÁNTA HISTORIA HAY QUE PEDIR PARA QUE EL CTL SIGNIFIQUE ALGO.
 *
 * `computePMC` arranca la EWMA en `ctl = 0` en el borde izquierdo de la serie
 * que le den. Como el CTL tiene tau = 42 d, ese cero tarda en olvidarse: con
 * `n` días de historia el valor sale a `1 − e^(−n/42)` de lo que vale de
 * verdad. **El 42 del CTL es su tau, no su ventana**: el CTL no es «la carga
 * de las últimas 6 semanas», es un promedio exponencial de TODO lo que el
 * atleta lleva hecho. Recortarlo por la izquierda no contesta otra pregunta:
 * contesta la misma peor.
 *
 * Medido en el repo del entrenador (commit `f3033aa`, 2026-09-11) sobre un
 * atleta real — mismo día, mismo motor, misma fuente; sólo cambia la ventana:
 *
 *   ventana pedida →  CTL
 *      42 d        →   7,0
 *      60 d        →  10,6
 *      90 d        →  15,4
 *     120 d        →  17,9
 *     180 d        →  19,9   ← converge; 365 d y toda la historia dan lo mismo
 *
 * 180 d = **4·tau + un poco**: el residuo del arranque en cero cae a
 * `e^(−180/42)` ≈ 1,4%, por debajo del ruido del propio TSS. Más historia no
 * mueve la cifra y sí cuesta filas.
 *
 * Aquí la app del atleta pedía 28 días («Carga · 28 días» en «Hoy») y 90 (la
 * PMC de /strava): un CTL al 49% y al 88% de su valor. El arranque y la
 * ventana que se pinta van separados: `getAthletePmcVisible` en
 * `metrics-sql.ts`.
 */
export const CTL_WARMUP_DAYS = 180;

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Calcula CTL/ATL/TSB diarios con EWMA (42/7) sobre la serie de TSS dada.
 * Rellena huecos con TSS=0 entre la primera y la última fecha de la serie.
 * Si `daily` está vacío, devuelve `[]`.
 *
 * @param days Si se pasa, se usa como longitud mínima — la serie se extiende
 * hacia atrás desde el último día hasta cubrir `days` jornadas.
 */
export function computePMC(
  daily: { date: string; tss: number }[],
  days?: number,
): PmcPoint[] {
  if (daily.length === 0) return [];

  // Mapa por fecha (suma TSS si vinieran duplicados).
  const byDate = new Map<string, number>();
  for (const row of daily) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
    byDate.set(row.date, (byDate.get(row.date) ?? 0) + (row.tss ?? 0));
  }
  const dates = Array.from(byDate.keys()).sort();
  let firstDate = dates[0];
  const lastDate = dates[dates.length - 1];

  if (typeof days === "number" && days > 0) {
    const minFirst = addDaysIso(lastDate, -(days - 1));
    if (minFirst < firstDate) firstDate = minFirst;
  }

  const points: PmcPoint[] = [];
  let ctl = 0;
  let atl = 0;

  let cursor = firstDate;
  while (cursor <= lastDate) {
    const tss = byDate.get(cursor) ?? 0;
    ctl = ctl + (tss - ctl) / CTL_TAU;
    atl = atl + (tss - atl) / ATL_TAU;
    points.push({
      date: cursor,
      tss: round1(tss),
      ctl: round1(ctl),
      atl: round1(atl),
      tsb: round1(ctl - atl),
    });
    cursor = addDaysIso(cursor, 1);
  }
  return points;
}

/* ---------------------------------------------------------- TSS planeado ---- */

/**
 * Pseudo-pace (s/m) por disciplina para convertir distancia a duración cuando
 * el step solo lleva `distance_m`. Espejo de los valores en `lib/strava/overlay.ts`.
 */
function pseudoPaceSPerM(discipline: DisciplineCode | null): number {
  switch (discipline) {
    case "natacion":
      return 1.0;
    case "ciclismo":
      return 0.12;
    case "carrera":
      return 0.30;
    default:
      return 0.20;
  }
}

/** IF aproximado por zona (Z1..Z7) cuando no hay pct/target numérico. */
function ifFactorForZone(zone: string | null | undefined): number | null {
  if (!zone) return null;
  const n = parseInt(zone.replace(/[^0-9]/g, ""), 10);
  if (!Number.isFinite(n) || n < 1) return null;
  switch (n) {
    case 1:
      return 0.55;
    case 2:
      return 0.70;
    case 3:
      return 0.82;
    case 4:
      return 0.92;
    case 5:
      return 1.02;
    case 6:
      return 1.10;
    case 7:
      return 1.18;
    default:
      return 1.0;
  }
}

/** Duración estimada (s) de un step "hoja" (interval/rest/ramp). */
function stepDurationS(
  step: Step,
  discipline: DisciplineCode | null,
): number {
  if (step.type === "interval" || step.type === "rest") {
    if (step.duration_s != null) return step.duration_s;
    if (step.distance_m != null) {
      return step.distance_m * pseudoPaceSPerM(discipline);
    }
    return 0;
  }
  if (step.type === "ramp") return 30;
  return 0;
}

/**
 * IF planeado de un step. Cadena de fallbacks:
 *   pct_low/pct_high → midpoint/100
 *   zone (Z1..Z7)    → IF tabulado
 *   sin info         → 0.70 (Z2 fallback)
 */
// `_discipline` no se usa todavía (la fórmula relativa IF² no la necesita),
// pero la firma es la del entrenador para que la copia siga siendo literal.
function planIfFromStep(
  step: Step,
  _discipline: DisciplineCode | null,
): number {
  let target = step.target;
  if (step.type === "ramp") {
    const fromIf = ifFactorForZone(step.ramp_from?.zone);
    const toIf = ifFactorForZone(step.ramp_to?.zone);
    if (fromIf != null && toIf != null) return (fromIf + toIf) / 2;
    if (fromIf != null) return fromIf;
    if (toIf != null) return toIf;
    target = step.ramp_to ?? step.ramp_from;
  }

  if (target) {
    const lo = target.pct_low;
    const hi = target.pct_high;
    if (typeof lo === "number" && typeof hi === "number") {
      return (lo + hi) / 200;
    }
    if (typeof lo === "number") return lo / 100;
    if (typeof hi === "number") return hi / 100;
    const z = ifFactorForZone(target.zone);
    if (z != null) return z;
  }
  return 0.70;
}

function flattenSteps(steps: Step[]): Step[] {
  const out: Step[] = [];
  for (const s of steps) {
    if (s.type === "repeat") {
      const reps = s.reps ?? 1;
      const inner = flattenSteps(s.children ?? []);
      for (let i = 0; i < reps; i++) out.push(...inner);
      continue;
    }
    out.push(s);
  }
  return out;
}

/**
 * Estima TSS planeado a partir de la estructura del workout. Devuelve null si
 * la estructura es vacía o no se puede medir.
 *
 *   TSS = Σ (durSeg · IF²) / 3600 · 100  (cap 700)
 */
export function estimatePlannedTss(
  structure: WorkoutStructure | null | undefined,
  discipline: DisciplineCode | null,
  _thresholds: PhysiologyThresholds,
): number | null {
  if (!structure?.steps?.length) return null;
  const leaves = flattenSteps(structure.steps);
  if (leaves.length === 0) return null;

  let totalSeconds = 0;
  let tssAccum = 0;
  for (const leaf of leaves) {
    const durS = stepDurationS(leaf, discipline);
    if (durS <= 0) continue;
    let ifFactor: number;
    if (leaf.type === "rest") {
      const z = ifFactorForZone(leaf.target?.zone);
      ifFactor = z != null ? z : 0.5;
    } else {
      ifFactor = planIfFromStep(leaf, discipline);
    }
    totalSeconds += durS;
    tssAccum += (durS * ifFactor * ifFactor) / 3600 * 100;
  }

  if (totalSeconds <= 0) return null;
  return round1(clampTss(tssAccum));
}

/* ---------------------------------------------------------- PMC forecast --- */

/**
 * Extiende EWMA forward usando TSS planeado de assignments futuros. Toma el
 * último punto histórico (CTL/ATL hoy) y proyecta `futureDays`. NO incluye el
 * histórico en el output — el caller los concatena.
 */
export function computePmcForecast(
  lastHistorical: PmcPoint,
  plannedTssByDate: Map<string, number>,
  todayIso: string,
  futureDays = 60,
): PmcPoint[] {
  if (!Number.isFinite(futureDays) || futureDays <= 0) return [];
  const out: PmcPoint[] = [];
  let ctl = lastHistorical.ctl;
  let atl = lastHistorical.atl;
  for (let i = 1; i <= futureDays; i++) {
    const date = addDaysIso(todayIso, i);
    const tss = plannedTssByDate.get(date) ?? 0;
    ctl = ctl + (tss - ctl) / CTL_TAU;
    atl = atl + (tss - atl) / ATL_TAU;
    out.push({
      date,
      tss: round1(tss),
      ctl: round1(ctl),
      atl: round1(atl),
      tsb: round1(ctl - atl),
    });
  }
  return out;
}
