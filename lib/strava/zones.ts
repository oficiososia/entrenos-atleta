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
