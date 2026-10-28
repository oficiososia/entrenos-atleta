/**
 * Aplana la estructura del entreno a una secuencia lineal de bloques
 * (expandiendo `repeat` × reps) para pintar el "workout profile thumbnail"
 * — esos mini-gráficos de barras que muestran la forma del entreno.
 *
 * Diseñado para parecerse a cómo lo muestran TrainingPeaks e intervals.icu:
 *   - Cada interval es una barra colorida con altura proporcional a la zona.
 *   - Los send-off de natación (c/X'XX") se convierten en una barra-rest
 *     gris a la derecha del interval, representando la recuperación.
 *   - Entre iteraciones de un repeat externo se mete un "spacer" para que
 *     visualmente se distinga 3x(5x...) como 3 grupos en vez de un bloque.
 *   - Los rest explicitos (R=...) se renderizan como barra-rest gris.
 */

import { zoneColor as zoneTokenColor } from "@/lib/design/tokens";

import type { Step, WorkoutStructure } from "./structure";

export type BlockKind = "interval" | "rest" | "ramp" | "spacer";

export interface ProfileBlock {
  kind: BlockKind;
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
    return {
      kind: "ramp",
      zone: step.ramp_to?.zone ?? step.ramp_from?.zone ?? null,
      // Lo que dure, como cualquier tramo. Los 30 fijos quedan solo para la
      // rampa que no trae ni duración ni distancia: antes los llevaban TODAS,
      // y un progresivo de 5' se dibujaba más estrecho que un 1' a su lado.
      weight: step.duration_s ?? step.distance_m ?? 30,
    };
  }
  return null;
}

/**
 * Estima el "peso" de una recuperación implícita de send-off para visualizar
 * el descanso entre intervals dentro de un set de natación.
 *
 * `5x50Z6 c/1'30"` → tras cada 50m hay una pausa hasta cumplir 1'30".
 * Para un nadador entrenado, 50m Z6 ≈ 40-50s → rest ≈ 40-50s también.
 * Como heurística visual usamos rest_weight ≈ 0.5 × interval_weight: queda
 * un descanso claramente visible sin dominar el dibujo.
 */
function sendOffRestWeight(step: Step): number {
  const base = step.distance_m ?? step.duration_s ?? 50;
  return Math.max(base * 0.5, 10);
}

function expand(steps: Step[]): ProfileBlock[] {
  const out: ProfileBlock[] = [];

  for (const step of steps) {
    if (step.type === "repeat") {
      const reps = step.reps ?? 1;
      const inner = expand(step.children ?? []);
      const innerWeight = inner.reduce((s, b) => s + b.weight, 0);
      for (let i = 0; i < reps; i++) {
        out.push(...inner);
        // Separador visual entre iteraciones (excepto tras la última).
        if (i < reps - 1) {
          out.push({
            kind: "spacer",
            zone: null,
            weight: Math.max(innerWeight * 0.04, 6),
          });
        }
      }
    } else if (step.type === "interval") {
      const block = blockOfLeaf(step);
      if (block) out.push(block);
      // send_off_s → recuperación implícita entre repeticiones.
      if (step.send_off_s != null) {
        out.push({
          kind: "rest",
          zone: null,
          weight: sendOffRestWeight(step),
        });
      }
    } else if (step.type === "rest" || step.type === "ramp") {
      const block = blockOfLeaf(step);
      if (block) out.push(block);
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
    case 8:
      // La silueta SATURA aquí: por encima de VO2 la altura ya no distingue
      // nada útil, y quien separa Z7 de Z8 es el COLOR (rojo claro contra
      // rosa), no el alto. Z8 caía antes al `default` de 0.3 y se dibujaba
      // como un muñón MÁS BAJO que un Z1 de recuperación: la zona más dura
      // del plan parecía la más suave. Mismo origen que el resto del bug de
      // zonas — el modelo de este repo solo tenía siete.
      return 1.0;
    default:
      return 0.3;
  }
}

/**
 * Color de un bloque del perfil. Delega en `lib/design/tokens.ts` (fuente
 * única) y solo añade lo que es propio de este dibujo: un bloque `rest` no es
 * una zona, es la ausencia de esfuerzo, así que se pinta con el neutro del
 * sistema en vez de con un color de intensidad.
 */
export function zoneColor(zone: string | null, kind: ProfileBlock["kind"]): string {
  if (kind === "rest") return "var(--color-border)";
  return zoneTokenColor(zone);
}
