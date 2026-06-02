/**
 * describeSteps — convierte una WorkoutStructure en líneas humanas para
 * pintarla como "checklist de pasos" en el Hero (Agenda + Foco).
 *
 * Portado del prototipo /tmp/design-h9yv/.../app/data.jsx::describeSteps.
 * NO usa server-only (lo necesita el hero, que se renderiza en server pero
 * sus utilidades viven en código compartido). Mantén puro: sin Date, sin DB.
 */

import type { Step, WorkoutStructure } from "@/lib/workouts/structure";

export interface DescribedStep {
  /** Si el step raíz es un `repeat`, número de repeticiones. Si no, null. */
  reps: number | null;
  /** Texto humano: "5×3' Z5 · 2' rec", "30' Z2", "Recuperación 10'", etc. */
  label: string;
  /** Zona "principal" del paso (para colorear el dot). */
  zone: string | null;
  /** Tipo nominal del paso raíz. */
  kind: "repeat" | "interval" | "rest" | "ramp";
}

function formatSeconds(total: number): string {
  const s = Math.round(total);
  const min = Math.floor(s / 60);
  const sec = s % 60;
  if (min === 0) return `${sec}"`;
  if (sec === 0) return `${min}'`;
  return `${min}'${sec}"`;
}

function amount(step: Step): string {
  if (step.distance_m != null) {
    if (step.distance_m >= 1000) {
      const km = step.distance_m / 1000;
      return `${km.toFixed(km % 1 === 0 ? 0 : 1)} km`;
    }
    return `${step.distance_m} m`;
  }
  if (step.duration_s != null) return formatSeconds(step.duration_s);
  return "";
}

function zoneOf(step: Step): string {
  return step.target?.zone ?? "";
}

export function describeSteps(
  structure: WorkoutStructure | null | undefined,
): DescribedStep[] {
  if (!structure?.steps?.length) return [];
  const out: DescribedStep[] = [];
  for (const st of structure.steps) {
    if (st.type === "repeat") {
      const children = st.children ?? [];
      const parts = children.map((c) => {
        if (c.type === "rest") return `${amount(c)} rec`.trim();
        const z = zoneOf(c);
        return `${amount(c)}${z ? ` ${z}` : ""}`.trim();
      });
      out.push({
        reps: st.reps ?? null,
        label: parts.filter(Boolean).join(" · "),
        zone: (children[0] && zoneOf(children[0])) || null,
        kind: "repeat",
      });
    } else if (st.type === "rest") {
      out.push({
        reps: null,
        label: `Recuperación ${amount(st)}`.trim(),
        zone: zoneOf(st) || null,
        kind: "rest",
      });
    } else if (st.type === "interval") {
      const z = zoneOf(st) || "Continuo";
      out.push({
        reps: null,
        label: `${amount(st)} ${z}`.trim(),
        zone: zoneOf(st) || null,
        kind: "interval",
      });
    } else if (st.type === "ramp") {
      const from = st.ramp_from?.zone ?? "";
      const to = st.ramp_to?.zone ?? "";
      out.push({
        reps: null,
        label: `Progresivo ${from} → ${to}`.trim(),
        zone: to || from || null,
        kind: "ramp",
      });
    }
  }
  return out;
}
