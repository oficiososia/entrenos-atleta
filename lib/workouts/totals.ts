/**
 * Totales planificados a partir de la estructura del entreno (suma de
 * distancia y duración recorriendo el árbol de steps, multiplicando por reps).
 */

import type { Step, WorkoutStructure } from "./structure";

export interface PlannedTotals {
  distance_m: number;
  duration_s: number;
}

interface Acumulado extends PlannedTotals {
  /** Hay pasos con distancia y SIN tiempo: la suma de tiempos es parcial (solo las pausas). */
  tiempoParcial: boolean;
}

function totalsOfSteps(steps: Step[]): Acumulado {
  let distance_m = 0;
  let duration_s = 0;
  let tiempoParcial = false;
  for (const step of steps) {
    if (step.type === "repeat") {
      const inner = totalsOfSteps(step.children ?? []);
      const reps = step.reps ?? 1;
      distance_m += inner.distance_m * reps;
      duration_s += inner.duration_s * reps;
      if (inner.tiempoParcial) tiempoParcial = true;
    } else if (step.type === "interval" || step.type === "rest") {
      if (step.distance_m != null) distance_m += step.distance_m;
      if (step.duration_s != null) duration_s += step.duration_s;
      else if (step.distance_m != null) tiempoParcial = true;
    }
    // ramp: sin distancia/tiempo (ignorado en totales)
  }
  return { distance_m, duration_s, tiempoParcial };
}

export function computePlannedTotals(
  structure: WorkoutStructure | null | undefined,
): PlannedTotals | null {
  if (!structure || !structure.steps?.length) return null;
  const { tiempoParcial, ...t } = totalsOfSteps(structure.steps);
  // Una sesión en metros con pausas en segundos («2100 m» + 6×20 s) sumaba solo
  // las pausas y salía «0:02» de duración. Un tiempo a medias no es un tiempo:
  // se deja en 0 («no lo sé») y quien muestra usa la duración de la fila
  // (`plannedConFila`, `lib/workouts/libre.ts`).
  if (tiempoParcial) t.duration_s = 0;
  if (t.distance_m === 0 && t.duration_s === 0) return null;
  return t;
}
