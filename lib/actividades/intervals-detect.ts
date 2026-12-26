/**
 * Las SERIES que hizo el atleta, reconocidas en lo que grabó el reloj. Puro:
 * lo usa la ficha de la actividad, que además las contrasta con el plan
 * (`repeticionesDeLaFicha`, `lib/actividades/ficha.ts`) antes de enseñarlas.
 *
 * El reloj guarda una muestra por segundo (`CUBO_STREAMS_S`) y a ese detalle
 * ningún esfuerzo es liso: el pedaleo sube y baja, hay segundos sin dar
 * pedales, el GPS tiembla. Mirar muestra a muestra si se pasa el umbral partía
 * en trozos una serie de verdad y sacaba series de un rodaje que iba cerca del
 * umbral (26-dic-2026). Por eso:
 *
 *  1. Se elige la señal: potencia, velocidad o pulso (`decideBasis`). Siempre
 *     «más es más fuerte»; el ritmo se vuelve a escribir al final.
 *  2. Se pasa a pasos iguales de 5 s (`REJILLA_S`) y se alisa a 15 s. Donde el
 *     reloj no grabó (autopausa) no hay esfuerzo.
 *  3. Esfuerzo es lo que va por encima del 90 % del umbral.
 *  4. DOS ESFUERZOS SOLO SON DOS SI ENTRE ELLOS HAY UNA RECUPERACIÓN: larga
 *     para lo que duran (`MIN_RECUPERACION_S`) y claramente más floja que ellos
 *     (`RECUPERACION`). Un semáforo, un tobogán o el vaivén no lo son, y el
 *     esfuerzo sigue siendo uno.
 *  5. Lo que dura menos de 30 s no cuenta.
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
/** El paso de la rejilla en que se mira la señal. */
const REJILLA_S = 5;
/** La ventana del alisado, centrada. */
const ALISADO_S = 15;
/** Un hueco sin muestras más largo que esto es una autopausa, no el reloj ahorrando muestras. */
const HUECO_S = 10;
/**
 * Lo mínimo que dura una recuperación: la décima parte del esfuerzo más largo
 * de los dos, entre 15 s (un 40/20) y un minuto. Quince segundos flojos dentro
 * de veinte minutos son una rotonda.
 */
const MIN_RECUPERACION_S = 15;
const MAX_RECUPERACION_EXIGIDA_S = 60;
/**
 * Una recuperación va como mucho a esta fracción del más flojo de los dos
 * esfuerzos que separa. El pulso baja despacio y poco, así que se le pide menos.
 */
const RECUPERACION: Readonly<Record<IntervalBasis, number>> = { power: 0.8, pace: 0.88, hr: 0.92 };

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
  /** La señal por muestra: vatios, m/s o ppm. */
  signal: number[];
  /** Umbral del atleta en las unidades de `signal`. */
  umbral: number;
  /** Metros a los que se da el ritmo (1000; nadando, 100). */
  metros: number;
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
function decideBasis(streams: CompactStreamsLike, discipline: DisciplineCode | null, thresholds: PhysiologyThresholds): Basis | null {
  if (discipline === "ciclismo" && streams.watts?.length && isFinitePositive(thresholds.ftpWatts)) {
    return { kind: "power", signal: streams.watts, umbral: thresholds.ftpWatts, metros: 1000 };
  }
  if (discipline === "carrera" && streams.velocity_smooth?.length && isFinitePositive(thresholds.thresholdPaceSPerKm)) {
    return { kind: "pace", signal: streams.velocity_smooth, umbral: 1000 / thresholds.thresholdPaceSPerKm, metros: 1000 };
  }
  if (discipline === "natacion" && streams.velocity_smooth?.length && isFinitePositive(thresholds.cssSwimSPer100m)) {
    return { kind: "pace", signal: streams.velocity_smooth, umbral: 100 / thresholds.cssSwimSPer100m, metros: 100 };
  }
  if (streams.heartrate?.length && isFinitePositive(thresholds.thresholdHr)) {
    return { kind: "hr", signal: streams.heartrate, umbral: thresholds.thresholdHr, metros: 1000 };
  }
  return null;
}

/* ------------------------------------------------------- la señal, a pasos iguales */

/**
 * La media de la señal en cada paso de la rejilla. Un paso sin muestras repite
 * el anterior (el reloj ahorra muestras cuando nada cambia), salvo en una
 * autopausa: ahí no hubo esfuerzo (0). El pulso no se para: siempre repite.
 */
function enRejilla(signal: readonly number[], t: readonly number[], bucketS: number, paso: number, esPulso: boolean): number[] {
  const n = Math.min(signal.length, t.length);
  const inicio = t[0];
  const total = Math.ceil((t[n - 1] + bucketS - inicio) / paso);
  const suma = new Array<number>(total).fill(0);
  const cuenta = new Array<number>(total).fill(0);
  for (let i = 0; i < n; i++) {
    const k = Math.floor((t[i] - inicio) / paso);
    if (!Number.isFinite(signal[i]) || k < 0 || k >= total) continue;
    suma[k] += signal[i];
    cuenta[k] += 1;
  }
  const out: number[] = [];
  const maxVacios = Math.max(1, Math.floor(Math.max(HUECO_S, bucketS * 2) / paso));
  for (let k = 0; k < total; ) {
    if (cuenta[k] > 0) {
      out.push(suma[k] / cuenta[k]);
      k++;
      continue;
    }
    let fin = k;
    while (fin < total && cuenta[fin] === 0) fin++;
    const relleno = esPulso || fin - k <= maxVacios ? (out[k - 1] ?? 0) : 0;
    for (; k < fin; k++) out.push(relleno);
  }
  return out;
}

function alisar(v: readonly number[], paso: number): number[] {
  const lado = Math.floor(ALISADO_S / paso / 2);
  if (lado === 0) return v.slice();
  return v.map((_, i) => mean(v.slice(Math.max(0, i - lado), i + lado + 1)) ?? 0);
}

/* ------------------------------------------------------------- los esfuerzos */

/** Pasos [from, to] de la rejilla, los dos incluidos. */
interface Esfuerzo {
  from: number;
  to: number;
}

const mediaEntre = (v: readonly number[], from: number, to: number) => mean(v.slice(from, to + 1)) ?? 0;

/**
 * Junta los esfuerzos entre los que no hubo una recuperación de verdad. Al
 * crecer un esfuerzo se le exige más a la recuperación de al lado, así que se
 * repite hasta que nada cambia.
 */
function juntarSinRecuperacion(tramos: readonly Esfuerzo[], v: readonly number[], paso: number, kind: IntervalBasis): Esfuerzo[] {
  const out: Esfuerzo[] = [];
  for (const x of tramos) {
    const previo = out[out.length - 1];
    if (previo) {
      const dura = (x.from - previo.to - 1) * paso;
      const masLargo = Math.max(previo.to - previo.from, x.to - x.from) * paso;
      const minima = Math.min(MAX_RECUPERACION_EXIGIDA_S, Math.max(MIN_RECUPERACION_S, masLargo / 10));
      const floja = mediaEntre(v, previo.to + 1, x.from - 1);
      const fuerte = Math.min(mediaEntre(v, previo.from, previo.to), mediaEntre(v, x.from, x.to));
      if (dura < minima || floja > fuerte * RECUPERACION[kind]) {
        previo.to = x.to;
        continue;
      }
    }
    out.push({ ...x });
  }
  return out.length < tramos.length ? juntarSinRecuperacion(out, v, paso, kind) : out;
}

/* ---------------------------------------------------------------- entry point */

/** La media de una serie de la actividad entre dos instantes. */
function mediaEnTiempo(serie: readonly number[] | undefined, t: readonly number[], desde: number, hasta: number): number | null {
  if (!serie) return null;
  return mean(serie.filter((_, i) => t[i] >= desde && t[i] < hasta));
}

/**
 * Los esfuerzos de la actividad, en orden. Vacío sin umbral del atleta o sin
 * ninguno. Uno solo no son series: eso lo decide quien los enseña.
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

  const t = streams.sampled_at_s;
  const paso = Math.max(REJILLA_S, streams.bucket_s);
  const v = enRejilla(basis.signal, t, streams.bucket_s, paso, basis.kind === "hr");
  const lisa = alisar(v, paso);
  const minimo = basis.umbral * THRESHOLD_FACTOR;

  const tramos: Esfuerzo[] = [];
  lisa.forEach((x, k) => {
    if (x < minimo) return;
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.to === k - 1) ultimo.to = k;
    else tramos.push({ from: k, to: k });
  });

  const out: AutoInterval[] = [];
  for (const x of juntarSinRecuperacion(tramos, v, paso, basis.kind)) {
    // El alisado mete en cada extremo un paso de la recuperación, que en una
    // serie de un minuto le baja la media: fuera si no llega al umbral.
    const from = v[x.from] < minimo && x.from < x.to ? x.from + 1 : x.from;
    const to = v[x.to] < minimo && from < x.to ? x.to - 1 : x.to;
    const start = t[0] + from * paso;
    const end = t[0] + (to + 1) * paso;
    if (end - start < MIN_DURATION_S) continue;
    const media = mediaEntre(v, from, to);
    if (media <= 0) continue;
    out.push({
      start_s: start,
      end_s: end,
      duration_s: end - start,
      mean_watts: basis.kind === "power" ? media : mediaEnTiempo(streams.watts, t, start, end),
      mean_hr: mediaEnTiempo(streams.heartrate, t, start, end),
      mean_pace_s_per_km: basis.kind === "pace" ? basis.metros / media : null,
      zone: zoneFromFraction(media / basis.umbral),
      basis: basis.kind,
    });
  }
  return out;
}
