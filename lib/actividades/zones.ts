// ESPEJO de entrenos-online/lib/actividades/zones.ts — adaptado: + totalZoneTime y buildPowerZoneBuckets, las zonas de potencia calculadas desde los streams. Un arreglo aquí debe llevarse allí (y al revés).
/**
 * Modelo y helpers para zonas (FC y potencia) — viene tanto de
 * /athlete/zones (las configuradas por el atleta) como de
 * /activities/{id}/zones (tiempo en cada zona dentro de una actividad).
 */

import { porSegundo } from "./serie";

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

/**
 * El COLOR de cada bucket NO vive aquí. Este módulo es el modelo de zonas de
 * la actividad (rangos, índices, reconstrucción de buckets); pintar es otro problema.
 * Para el color usa `bucketColor(index, total)` de `lib/design/tokens.ts`,
 * que traduce los 5 buckets de FC / 7 de potencia a las 8 zonas del entrenador
 * por SIGNIFICADO de intensidad.
 */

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
 * La actividad NO trae `power_zone_buckets` para carrera (solo ciclismo), así que
 * cuando el atleta corre con potenciómetro (p. ej. Stryd) reconstruimos el
 * tiempo-en-zona a partir del stream de vatios anclando estas fracciones a un
 * umbral MEDIDO (la potencia crítica de su curva). Son zonas *estimadas*, no las
 * que calcula la plataforma, y deben etiquetarse como tales en la UI.
 */
export const POWER_ZONE_FTP_BOUNDS = [
  0.55, 0.75, 0.9, 1.05, 1.2, 1.5,
] as const;

interface WattsStream {
  watts: number[];
  bucket_s: number;
  /** El segundo de cada muestra: con él, cada una cuenta lo que duró (`porSegundo`). */
  sampled_at_s?: number[];
}

/**
 * Reconstruye los 7 buckets de tiempo-en-zona de potencia a partir de uno o
 * varios streams de vatios ya resampleados (ver `lib/actividades/detail.ts`) y de un
 * umbral `ftp` (W). Cada muestra finita aporta `bucket_s` segundos a su zona;
 * con `sampled_at_s`, lo que duró de verdad (la «grabación inteligente» graba
 * cada 3-7 s: contarla como un cubo dejaba el tiempo en zona corto, 26-oct-2026).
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
    for (const w of porSegundo(s.watts, s.sampled_at_s, s.bucket_s)) {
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
