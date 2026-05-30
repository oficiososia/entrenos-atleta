/**
 * Totales planificados a partir de la estructura del entreno (suma de
 * distancia y duración recorriendo el árbol de steps, multiplicando por reps).
 */

import type { Step, WorkoutStructure } from "./structure";

export interface PlannedTotals {
  distance_m: number;
  duration_s: number;
}

function totalsOfSteps(steps: Step[]): PlannedTotals {
  let distance_m = 0;
  let duration_s = 0;
  for (const step of steps) {
    if (step.type === "repeat") {
      const inner = totalsOfSteps(step.children ?? []);
      const reps = step.reps ?? 1;
      distance_m += inner.distance_m * reps;
      duration_s += inner.duration_s * reps;
    } else if (step.type === "interval" || step.type === "rest") {
      if (step.distance_m != null) distance_m += step.distance_m;
      if (step.duration_s != null) duration_s += step.duration_s;
    }
    // ramp: sin distancia/tiempo (ignorado en totales)
  }
  return { distance_m, duration_s };
}

export function computePlannedTotals(
  structure: WorkoutStructure | null | undefined,
): PlannedTotals | null {
  if (!structure || !structure.steps?.length) return null;
  const t = totalsOfSteps(structure.steps);
  if (t.distance_m === 0 && t.duration_s === 0) return null;
  return t;
}
