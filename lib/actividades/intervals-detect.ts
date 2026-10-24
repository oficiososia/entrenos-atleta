/**
 * Detección heurística de intervalos sostenidos a partir de streams reales.
 *
 * Funciona sobre la representación compacta resampleada en cubos (típicamente
 * 30s, ver `lib/actividades/detail.ts`). No depende de Supabase, es función pura —
 * se usa en el server (página de detalle de actividad).
 *
 * Algoritmo (alto nivel):
 *  1. Elige la "señal primaria" según disciplina y disponibilidad
 *     (power > pace > hr; ver `decideBasis`).
 *  2. Calcula umbral = 0.90 × valor de referencia del atleta.
 *  3. Marca buckets sobre umbral, los agrupa en runs contiguos.
 *  4. Mergea micro-gaps (gap < bucket_s/2, es decir 0 buckets en el caso 30s).
 *  5. Descarta runs < 30s de duración (ruido).
 *  6. Calcula medias por intervalo y mapea a zona Z1..Z6 sobre fracción del
 *     umbral.
 *
 * Limitaciones conocidas:
 *  - Con bucket de 30s, intervalos de 1' partidos por una mala muestra pueden
 *    fragmentarse. Si pasa, sube el bucket o reduce la duración mínima.
 *  - El umbral relativo (0.90) puede generar falsos positivos en rodajes Z2
 *    de FC si el atleta tiene threshold_hr bajo. Para minimizarlo, exigimos
 *    además que la media del run supere el umbral (no solo "tocarlo").
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";
import type { PhysiologyThresholds } from "./metrics";

export interface CompactStreamsLike {
  /** Tiempos absolutos por bucket (s). Resampled. */
  sampled_at_s: number[];
  /** Tamaño de bucket en segundos (típico: 30). */
  bucket_s: number;
  heartrate?: number[];
  watts?: number[];
  /** Velocidad media por bucket (m/s). */
  velocity_smooth?: number[];
}

export type IntervalBasis = "power" | "pace" | "hr";

export interface AutoInterval {
  start_s: number;
  end_s: number;
  duration_s: number;
  mean_watts: number | null;
  mean_hr: number | null;
  /** Ritmo medio en s/km (carrera) o s/100m (natación). null si basis≠pace. */
  mean_pace_s_per_km: number | null;
  /** Zona estimada Z1..Z6 sobre la métrica primaria. null si no se pudo. */
  zone: number | null;
  basis: IntervalBasis;
}

/* --------------------------------------------------------------------- consts */

const THRESHOLD_FACTOR = 0.9;
const MIN_DURATION_S = 30;

/* --------------------------------------------------------------------- helpers */

function isFinitePositive(n: number | null | undefined): n is number {
  return n != null && Number.isFinite(n) && n > 0;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  let count = 0;
  for (const v of values) {
    if (Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
  }
  if (count === 0) return null;
  return sum / count;
}

/**
 * Mapeo simple zona ← fracción del umbral. Mantenemos 6 zonas (sin Z7) — es
 * una heurística sobre el segmento detectado, no la zona "oficial" del atleta.
 */
function zoneFromFraction(frac: number): number {
  if (frac < 0.65) return 1;
  if (frac < 0.8) return 2;
  if (frac < 0.92) return 3;
  if (frac < 1.0) return 4;
  if (frac < 1.05) return 5;
  return 6;
}

/* --------------------------------------------------------------- basis picking */

interface Basis {
  kind: IntervalBasis;
  /** Valores por bucket. Para pace, segundos por km (carrera) o por 100m (natación). */
  signal: number[];
  /** Umbral absoluto en las mismas unidades que `signal`. */
  threshold: number;
  /** Comparator: true si el valor del bucket está "sobre umbral" (intenso). */
  isOverThreshold: (value: number) => boolean;
}

/**
 * Convierte velocidad (m/s) a segundos por km — útil para carrera. Si v ≤ 0
 * devolvemos +Infinity para que nunca esté "sobre umbral".
 */
function speedToSPerKm(vMs: number): number {
  if (!Number.isFinite(vMs) || vMs <= 0) return Number.POSITIVE_INFINITY;
  return 1000 / vMs;
}

/** Velocidad → segundos por 100m (natación). */
function speedToSPer100m(vMs: number): number {
  if (!Number.isFinite(vMs) || vMs <= 0) return Number.POSITIVE_INFINITY;
  return 100 / vMs;
}

/**
 * Elige la señal primaria. Devuelve null si no hay suficiente para detectar.
 *
 * Orden de preferencia:
 *   - ciclismo + watts + ftpWatts → power
 *   - carrera  + velocity + thresholdPaceSPerKm → pace (s/km)
 *   - natación + velocity + cssSwimSPer100m → pace (s/100m)
 *   - fallback: heartrate + thresholdHr → hr
 */
function decideBasis(
  streams: CompactStreamsLike,
  discipline: DisciplineCode | null,
  thresholds: PhysiologyThresholds,
): Basis | null {
  if (
    discipline === "ciclismo" &&
    streams.watts &&
    streams.watts.length > 0 &&
    isFinitePositive(thresholds.ftpWatts)
  ) {
    const threshold = thresholds.ftpWatts * THRESHOLD_FACTOR;
    return {
      kind: "power",
      signal: streams.watts.slice(),
      threshold,
      isOverThreshold: (v) => Number.isFinite(v) && v >= threshold,
    };
  }

  if (
    discipline === "carrera" &&
    streams.velocity_smooth &&
    streams.velocity_smooth.length > 0 &&
    isFinitePositive(thresholds.thresholdPaceSPerKm)
  ) {
    // Para pace, menor = más rápido = más intenso. El umbral en "s/km" se
    // INVIERTE: estar sobre threshold ≡ ir más rápido que (threshold / 0.9).
    const paceThreshold = thresholds.thresholdPaceSPerKm / THRESHOLD_FACTOR;
    const signal = streams.velocity_smooth.map(speedToSPerKm);
    return {
      kind: "pace",
      signal,
      threshold: paceThreshold,
      isOverThreshold: (v) => Number.isFinite(v) && v <= paceThreshold,
    };
  }

  if (
    discipline === "natacion" &&
    streams.velocity_smooth &&
    streams.velocity_smooth.length > 0 &&
    isFinitePositive(thresholds.cssSwimSPer100m)
  ) {
    const paceThreshold = thresholds.cssSwimSPer100m / THRESHOLD_FACTOR;
    const signal = streams.velocity_smooth.map(speedToSPer100m);
    return {
      kind: "pace",
      signal,
      threshold: paceThreshold,
      isOverThreshold: (v) => Number.isFinite(v) && v <= paceThreshold,
    };
  }

  // Fallback HR — cualquier disciplina.
  if (
    streams.heartrate &&
    streams.heartrate.length > 0 &&
    isFinitePositive(thresholds.thresholdHr)
  ) {
    const threshold = thresholds.thresholdHr * THRESHOLD_FACTOR;
    return {
      kind: "hr",
      signal: streams.heartrate.slice(),
      threshold,
      isOverThreshold: (v) => Number.isFinite(v) && v >= threshold,
    };
  }

  return null;
}

/* ---------------------------------------------------------- run agrupación */

interface BucketRun {
  /** Índices [from, to] inclusivos en el array de buckets. */
  from: number;
  to: number;
}

function collectRuns(basis: Basis): BucketRun[] {
  const runs: BucketRun[] = [];
  let cur: BucketRun | null = null;
  for (let i = 0; i < basis.signal.length; i++) {
    const v = basis.signal[i];
    if (basis.isOverThreshold(v)) {
      if (cur) cur.to = i;
      else cur = { from: i, to: i };
    } else if (cur) {
      runs.push(cur);
      cur = null;
    }
  }
  if (cur) runs.push(cur);
  return runs;
}

/**
 * Mergea runs separados por un gap < bucket_s/2. Con bucket=30s eso es 0
 * buckets de gap (es decir, no mergea nada — los runs adyacentes ya están
 * pegados). Lo dejamos parametrizable para buckets más finos.
 */
function mergeShortGaps(
  runs: BucketRun[],
  sampledAtS: number[],
  bucketS: number,
): BucketRun[] {
  if (runs.length <= 1) return runs;
  const maxGapS = bucketS / 2;
  const out: BucketRun[] = [runs[0]];
  for (let i = 1; i < runs.length; i++) {
    const prev = out[out.length - 1];
    const next = runs[i];
    const gapS = sampledAtS[next.from] - sampledAtS[prev.to] - bucketS;
    if (gapS < maxGapS) {
      prev.to = next.to;
    } else {
      out.push(next);
    }
  }
  return out;
}

/* ---------------------------------------------------------- means por intervalo */

function sliceFinite(arr: number[] | undefined, from: number, to: number): number[] {
  if (!arr) return [];
  const out: number[] = [];
  for (let i = from; i <= to; i++) {
    const v = arr[i];
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

/* ---------------------------------------------------------------- entry point */

/**
 * Detecta segmentos sostenidos sobre umbral en los streams resampleados.
 *
 * @returns Lista ordenada por `start_s`. Vacía si no hay umbrales disponibles
 *   o no se cumplen mínimos.
 */
export function detectIntervals(
  streams: CompactStreamsLike | null | undefined,
  discipline: DisciplineCode | null,
  thresholds: PhysiologyThresholds,
): AutoInterval[] {
  if (!streams || !streams.sampled_at_s?.length) return [];
  if (!streams.bucket_s || streams.bucket_s <= 0) return [];

  const basis = decideBasis(streams, discipline, thresholds);
  if (!basis) return [];

  const rawRuns = collectRuns(basis);
  if (rawRuns.length === 0) return [];

  const runs = mergeShortGaps(rawRuns, streams.sampled_at_s, streams.bucket_s);

  const out: AutoInterval[] = [];
  for (const run of runs) {
    const startS = streams.sampled_at_s[run.from];
    // end_s exclusivo (cierre del último bucket): start + bucket
    const endS = streams.sampled_at_s[run.to] + streams.bucket_s;
    const durationS = endS - startS;
    if (durationS < MIN_DURATION_S) continue;

    // Means sobre la señal primaria — confirma que la media (no solo picos)
    // supera el umbral; descarta runs con buckets justos sobre umbral pero
    // medias por debajo (rebote).
    const primaryValues: number[] = [];
    for (let i = run.from; i <= run.to; i++) {
      const v = basis.signal[i];
      if (Number.isFinite(v)) primaryValues.push(v);
    }
    const primaryMean = mean(primaryValues);
    if (primaryMean == null) continue;

    if (basis.kind === "pace") {
      // pace: media debe ser ≤ umbral (más rápida).
      if (primaryMean > basis.threshold) continue;
    } else {
      if (primaryMean < basis.threshold) continue;
    }

    const meanWatts = mean(sliceFinite(streams.watts, run.from, run.to));
    const meanHr = mean(sliceFinite(streams.heartrate, run.from, run.to));

    let meanPaceSPerKm: number | null = null;
    if (basis.kind === "pace") {
      meanPaceSPerKm = primaryMean;
    }

    // Zona: fracción del umbral relativo a la primary metric.
    // Para pace, ratio = threshold / primaryMean (más rápido → ratio mayor).
    let frac: number;
    if (basis.kind === "pace") {
      // basis.threshold = thresholdAbsoluto / 0.9 → recuperamos threshold real
      const thresholdReal = basis.threshold * THRESHOLD_FACTOR;
      frac = thresholdReal / primaryMean;
    } else {
      const thresholdReal = basis.threshold / THRESHOLD_FACTOR;
      frac = primaryMean / thresholdReal;
    }
    const zone = Number.isFinite(frac) ? zoneFromFraction(frac) : null;

    out.push({
      start_s: startS,
      end_s: endS,
      duration_s: durationS,
      mean_watts: meanWatts,
      mean_hr: meanHr,
      mean_pace_s_per_km: meanPaceSPerKm,
      zone,
      basis: basis.kind,
    });
  }

  out.sort((a, b) => a.start_s - b.start_s);
  return out;
}
