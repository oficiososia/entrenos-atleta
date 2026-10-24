/**
 * Sparkline REAL de una actividad: el perfil de una métrica de
 * `streams` del detalle de la actividad (`lib/actividades/streams.ts`), ya reducido
 * a un puñado de puntos.
 *
 * Antes `Sparkline` en components/actividades/activity-card.tsx dibujaba ruido
 * determinista sembrado con el id de la actividad — dos actividades
 * distintas mostraban perfiles distintos por pura casualidad del id, no por
 * ningún dato real. Este módulo son funciones puras (sin red/DB) para elegir
 * QUÉ serie mostrar y reducirla; quien orquesta la llamada (server) decide
 * cuándo invocarlas.
 */

/**
 * Orden de preferencia de la serie a dibujar: pulso (comparable entre
 * disciplinas) > potencia (bici) > velocidad.
 *
 * Validado contra la BD real (2026-08, proyecto nlxoxzvtykvjuzbwkubs): de las
 * 12 actividades con streams, NINGUNA tiene stream de FC todavía — así que
 * hoy esto degrada en la práctica a potencia en bici (5/5 rides con watts) y
 * velocidad en carrera/natación (7/7 sin watts). Si algún día el atleta
 * sincroniza con pulsómetro, el pulso pasa a preferirse automáticamente sin
 * tocar este orden.
 */
export const SPARKLINE_METRIC_PRIORITY = [
  "heartrate",
  "watts",
  "velocity_smooth",
] as const;

export type SparklineMetric = (typeof SPARKLINE_METRIC_PRIORITY)[number];

/**
 * Subconjunto de streams que nos interesa para el sparkline. El resto
 * (altitud, cadencia, pendiente, sampled_at_s, bucket_s...) no se usa aquí:
 * ver components/actividades/streams-chart.tsx para el gráfico de detalle
 * completo, que sí las dibuja todas.
 */
export interface SparklineStreams {
  heartrate?: (number | null)[] | null;
  watts?: (number | null)[] | null;
  velocity_smooth?: (number | null)[] | null;
}

export interface ActivitySparkline {
  metric: SparklineMetric;
  /** Serie ya reducida, lista para dibujar tal cual (sin huecos). */
  points: number[];
}

/**
 * Puntos objetivo del sparkline: suficientes para insinuar la forma real de
 * la actividad sin acercarse a "cientos de puntos por tarjeta" en una lista
 * de 30. La tarjeta dibuja esto a 80×40 — más resolución que esta no se nota.
 */
export const SPARKLINE_TARGET_POINTS = 24;

/** Con menos de 2 puntos válidos no hay línea que trazar. */
const MIN_VALID_POINTS = 2;

/**
 * Reduce una serie (con posibles huecos null/NaN — el reloj no siempre muestrea
 * cada canal) a como mucho `targetPoints`, promediando bloques contiguos e
 * ignorando huecos dentro de cada bloque. Si la serie ya es más corta que
 * `targetPoints`, la devuelve sin inventar puntos de más.
 *
 * Si el resultado se queda con menos de 2 puntos válidos, devuelve `null`:
 * no hay nada honesto que dibujar (norma de la app — "sin dato, no se
 * pinta", nunca una línea plana o un cero inventado).
 */
export function downsampleSeries(
  values: readonly (number | null | undefined)[] | null | undefined,
  targetPoints: number = SPARKLINE_TARGET_POINTS,
): number[] | null {
  if (!values || values.length === 0) return null;

  const n = values.length;
  const bucketCount = Math.max(1, Math.min(targetPoints, n));
  const out: number[] = [];

  for (let b = 0; b < bucketCount; b++) {
    const from = Math.floor((b * n) / bucketCount);
    const to = Math.floor(((b + 1) * n) / bucketCount);
    let sum = 0;
    let count = 0;
    for (let i = from; i < to; i++) {
      const v = values[i];
      if (typeof v === "number" && Number.isFinite(v)) {
        sum += v;
        count += 1;
      }
    }
    if (count > 0) out.push(sum / count);
  }

  return out.length >= MIN_VALID_POINTS ? out : null;
}

/**
 * Elige la primera serie disponible según `SPARKLINE_METRIC_PRIORITY` y la
 * reduce a puntos. Si una serie existe pero queda con menos de 2 puntos
 * válidos tras reducir (p. ej. el canal estaba presente pero vacío de datos),
 * prueba la siguiente en vez de rendirse.
 */
export function computeActivitySparkline(
  streams: SparklineStreams | null | undefined,
  targetPoints: number = SPARKLINE_TARGET_POINTS,
): ActivitySparkline | null {
  if (!streams) return null;
  for (const metric of SPARKLINE_METRIC_PRIORITY) {
    const raw = streams[metric];
    if (!raw || raw.length === 0) continue;
    const points = downsampleSeries(raw, targetPoints);
    if (points) return { metric, points };
  }
  return null;
}
