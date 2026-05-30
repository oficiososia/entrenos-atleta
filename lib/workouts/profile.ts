/**
 * Aplana la estructura del entreno a una secuencia lineal de bloques
 * (expandiendo `repeat` × reps) para pintar el "workout profile thumbnail"
 * — esos mini-gráficos de barras que muestran la forma del entreno.
 */

import type { Step, WorkoutStructure } from "./structure";

export interface ProfileBlock {
  kind: "interval" | "rest" | "ramp";
  /** Etiqueta corta (Z1..Z7) o null si no hay zona. */
  zone: string | null;
  /** Peso relativo: duracion_s o distance_m del paso (lo que esté). */
  weight: number;
}

function blockOfLeaf(step: Step): ProfileBlock | null {
  if (step.type === "interval" || step.type === "rest") {
    const weight = step.duration_s ?? step.distance_m ?? 0;
    if (weight <= 0) return null;
    return {
      kind: step.type,
      zone: step.target?.zone ?? null,
      weight,
    };
  }
  if (step.type === "ramp") {
    // sin distancia/tiempo conocidos → asumimos un peso pequeño solo para mostrarlo
    return {
      kind: "ramp",
      zone: step.ramp_to?.zone ?? step.ramp_from?.zone ?? null,
      weight: 30,
    };
  }
  return null;
}

function expand(steps: Step[]): ProfileBlock[] {
  const out: ProfileBlock[] = [];
  for (const step of steps) {
    if (step.type === "repeat") {
      const inner = expand(step.children ?? []);
      const reps = step.reps ?? 1;
      for (let i = 0; i < reps; i++) out.push(...inner);
    } else {
      const b = blockOfLeaf(step);
      if (b) out.push(b);
    }
  }
  return out;
}

export function flattenStructure(
  structure: WorkoutStructure | null | undefined,
): ProfileBlock[] {
  if (!structure?.steps?.length) return [];
  return expand(structure.steps);
}

/**
 * Altura relativa (0..1) de un bloque según su zona — sirve como proxy
 * visual de intensidad para pintar las barras del thumbnail.
 */
export function zoneHeight(zone: string | null): number {
  if (!zone) return 0.2;
  const n = parseInt(zone.replace(/[^0-9]/g, ""), 10);
  if (!Number.isFinite(n)) return 0.3;
  switch (n) {
    case 1:
      return 0.25;
    case 2:
      return 0.4;
    case 3:
      return 0.55;
    case 4:
      return 0.72;
    case 5:
      return 0.85;
    case 6:
      return 0.95;
    case 7:
      return 1.0;
    default:
      return 0.3;
  }
}

/** Color por zona (consistente con HR_ZONE_COLORS de strava/zones.ts). */
export const ZONE_COLORS: Record<string, string> = {
  Z1: "#94A3B8",
  Z2: "#60A5FA",
  Z3: "#34D399",
  Z4: "#F59E0B",
  Z5: "#EF4444",
  Z6: "#F97316",
  Z7: "#EF4444",
};

export function zoneColor(zone: string | null, kind: ProfileBlock["kind"]): string {
  if (kind === "rest") return "#CBD5E1";
  if (!zone) return "#94A3B8";
  return ZONE_COLORS[zone] ?? "#94A3B8";
}
