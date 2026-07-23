/**
 * Modelo y helpers para zonas (FC y potencia) — viene tanto de
 * /athlete/zones (las configuradas por el atleta) como de
 * /activities/{id}/zones (tiempo en cada zona dentro de una actividad).
 */

export interface ZoneRange {
  /** Límite inferior en bpm (FC) o W (potencia). */
  min: number;
  /** Límite superior; -1 significa "infinito" (la última zona). */
  max: number;
}

export interface ZoneBucket extends ZoneRange {
  /** Segundos pasados en la zona. */
  time: number;
}

/** Etiquetas Z1..Z5 (FC) o Z1..Z7 (potencia) por índice. */
export function zoneLabel(index: number, total: number): string {
  return `Z${Math.min(index + 1, total)}`;
}

/** Color por zona (escala perceptible 1→5/7). */
export const HR_ZONE_COLORS = [
  "#94A3B8", // slate-400 (Z1 recuperación)
  "#60A5FA", // blue-400 (Z2 fondo)
  "#34D399", // emerald-400 (Z3 tempo)
  "#F59E0B", // amber-500 (Z4 umbral)
  "#EF4444", // red-500 (Z5 VO2)
] as const;

export const POWER_ZONE_COLORS = [
  "#94A3B8",
  "#60A5FA",
  "#22D3EE",
  "#34D399",
  "#F59E0B",
  "#F97316",
  "#EF4444",
] as const;

/**
 * Devuelve el índice de zona (0-based) para un valor bpm/W dado.
 * Si no encaja en ninguna, devuelve -1.
 */
export function zoneIndexFor(
  value: number,
  zones: ZoneRange[],
): number {
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const upper = z.max === -1 ? Infinity : z.max;
    if (value >= z.min && value < upper) return i;
  }
  // Último bucket inclusivo arriba
  const last = zones[zones.length - 1];
  if (last && value >= last.min) return zones.length - 1;
  return -1;
}

/** Suma total de tiempo de un listado de buckets. */
export function totalZoneTime(buckets: ZoneBucket[] | null | undefined): number {
  if (!buckets) return 0;
  return buckets.reduce((s, b) => s + (b.time ?? 0), 0);
}

/* -------------------------------------------------------------------------- */
/* Zonas de potencia derivadas de un umbral (FTP / potencia crítica)          */
/* -------------------------------------------------------------------------- */

/**
 * Límites inferiores de las 7 zonas de potencia como fracción del umbral (FTP),
 * modelo clásico de Coggan. La zona 1 arranca en 0; la zona 7 es abierta.
 *   Z1 <55% · Z2 55–75% · Z3 75–90% · Z4 90–105% · Z5 105–120% · Z6 120–150% · Z7 >150%
 *
 * Strava NO expone `power_zone_buckets` para carrera (solo ciclismo), así que
 * cuando el atleta corre con potenciómetro (p. ej. Stryd) reconstruimos el
 * tiempo-en-zona a partir del stream de vatios anclando estas fracciones a un
 * umbral MEDIDO (la potencia crítica de su curva). Son zonas *estimadas*, no las
 * que Strava calcula, y deben etiquetarse como tales en la UI.
 */
export const POWER_ZONE_FTP_BOUNDS = [
  0.55, 0.75, 0.9, 1.05, 1.2, 1.5,
] as const;

interface WattsStream {
  watts: number[];
  bucket_s: number;
}

/**
 * Reconstruye los 7 buckets de tiempo-en-zona de potencia a partir de uno o
 * varios streams de vatios ya resampleados (ver `lib/strava/detail.ts`) y de un
 * umbral `ftp` (W). Cada muestra finita aporta `bucket_s` segundos a su zona.
 *
 * Devuelve `[]` si `ftp` no es positivo (sin ancla no hay zonas honestas).
 * Las muestras NaN (buckets vacíos del resampler) se ignoran.
 */
export function buildPowerZoneBuckets(
  streams: WattsStream[] | null | undefined,
  ftp: number,
): ZoneBucket[] {
  if (!streams || streams.length === 0 || !(ftp > 0)) return [];

  const bounds = POWER_ZONE_FTP_BOUNDS;
  const mins = [0, ...bounds.map((b) => Math.round(b * ftp))];
  const maxs = [...bounds.map((b) => Math.round(b * ftp)), -1];
  const time = new Array<number>(mins.length).fill(0);

  for (const s of streams) {
    if (!Array.isArray(s.watts) || !(s.bucket_s > 0)) continue;
    for (const w of s.watts) {
      if (!Number.isFinite(w)) continue;
      const frac = w / ftp;
      let zi: number = bounds.length; // por defecto la última zona (abierta)
      for (let i = 0; i < bounds.length; i++) {
        if (frac < bounds[i]) {
          zi = i;
          break;
        }
      }
      time[zi] += s.bucket_s;
    }
  }

  return mins.map((min, i) => ({ min, max: maxs[i], time: Math.round(time[i]) }));
}
