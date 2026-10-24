/**
 * Overlay del entreno planificado sobre los streams reales (TrainingPeaks
 * "Workout Overlay" / intervals.icu style).
 *
 * Aplana `WorkoutStructure` a una secuencia de `OverlaySpan` con tiempos
 * absolutos en segundos, estirados/comprimidos para encajar en la duración
 * real de la actividad. La forma del entreno se preserva por proporción,
 * aunque el atleta haya ido más rápido o más despacio de lo previsto.
 *
 * PURO: sin Supabase, sin server-only — se puede importar tanto del server
 * (carga de la página de detalle) como del cliente (chart SVG).
 *
 * Estrategia de tiempo (stretch proportional):
 *  1. Recorremos el árbol expandiendo `repeat`, calculando un "plannedWeight"
 *     por step:
 *       - si tiene `duration_s` → ese valor en segundos
 *       - si solo tiene `distance_m` → segundos estimados con un ritmo típico
 *         por disciplina (pseudo-segundos suficientes para preservar la forma)
 *       - `ramp` → 30s arbitrarios (consistente con profile.ts)
 *  2. Sumamos `plannedTotal` y calculamos `scale = totalDurationS / plannedTotal`.
 *  3. Cada span ocupa `weight * scale` segundos consecutivos.
 *
 * Si `plannedTotal ≈ 0` (estructura sin medidas), devuelve [] — no hay nada
 * que dibujar.
 */

import { zoneColor } from "@/lib/design/tokens";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import type {
  Step,
  Target,
  WorkoutStructure,
} from "@/lib/workouts/structure";

export interface OverlaySpan {
  startS: number;
  endS: number;
  kind: "interval" | "rest" | "ramp";
  /** "Z1".."Z7" o null si el step no tiene zona definida. */
  zone: string | null;
  /** Límite inferior del target (bpm / W / s_por_km). null si no hay. */
  targetMin: number | null;
  /** Límite superior del target (bpm / W / s_por_km). null si no hay. */
  targetMax: number | null;
  /** Etiqueta corta para tooltip / leyenda ("Z5 · 3'", "Rec", "Z2→Z4"). */
  label?: string;
}

/* -------------------------------------------------------------------------- */
/* Aplanado del árbol con peso planificado por leaf                            */
/* -------------------------------------------------------------------------- */

interface Leaf {
  kind: "interval" | "rest" | "ramp";
  step: Step;
  /** Pseudo-segundos planificados; se escalan luego a la duración real. */
  plannedWeight: number;
}

/** Pseudo-pace (s/m) por disciplina para convertir distancia a peso temporal. */
function pseudoPaceSPerM(discipline: DisciplineCode): number {
  switch (discipline) {
    case "natacion":
      // ≈ 1'40" /100m → 1.0 s/m
      return 1.0;
    case "ciclismo":
      // ≈ 30 km/h → 0.12 s/m
      return 0.12;
    case "carrera":
      // ≈ 5'00" /km → 0.30 s/m
      return 0.30;
  }
}

function leafWeight(step: Step, discipline: DisciplineCode): number {
  if (step.type === "interval" || step.type === "rest") {
    if (step.duration_s != null) return step.duration_s;
    if (step.distance_m != null) {
      return step.distance_m * pseudoPaceSPerM(discipline);
    }
    return 0;
  }
  if (step.type === "ramp") return 30;
  return 0;
}

function expandLeaves(steps: Step[], discipline: DisciplineCode): Leaf[] {
  const out: Leaf[] = [];
  for (const step of steps) {
    if (step.type === "repeat") {
      const reps = step.reps ?? 1;
      const inner = expandLeaves(step.children ?? [], discipline);
      for (let i = 0; i < reps; i++) out.push(...inner);
      continue;
    }
    if (step.type === "interval" || step.type === "rest" || step.type === "ramp") {
      const w = leafWeight(step, discipline);
      if (w > 0) {
        out.push({ kind: step.type, step, plannedWeight: w });
      }
      // send_off_s implica recuperación entre repeticiones (natación).
      if (step.type === "interval" && step.send_off_s != null) {
        // Recuperación estimada = send_off - tiempo del esfuerzo (mínimo 5s).
        const effort = step.duration_s ?? (step.distance_m ?? 0) * pseudoPaceSPerM(discipline);
        const rest = Math.max(step.send_off_s - effort, 5);
        out.push({
          kind: "rest",
          step: { type: "rest", duration_s: rest },
          plannedWeight: rest,
        });
      }
    }
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Target numérico (lectura amistosa de varias formas que puede tomar Target)  */
/* -------------------------------------------------------------------------- */

/**
 * Extrae bounds numéricos del Target. Soporta variantes:
 *   - target.value_min / value_max  (forma "oficial" si existe)
 *   - target.value                  (valor único)
 *   - target.pct_low / pct_high     (% de umbral; sin umbral aquí → null,
 *                                    queda como banda meramente visual)
 *
 * Los unidades dependen de la disciplina (bpm, W, s/km) y son responsabilidad
 * del consumidor (el chart conoce qué panel está pintando).
 */
function readTargetBounds(target: Target | undefined): {
  min: number | null;
  max: number | null;
} {
  if (!target) return { min: null, max: null };
  const t = target as Target & {
    value?: number;
    value_min?: number;
    value_max?: number;
  };
  if (typeof t.value_min === "number" || typeof t.value_max === "number") {
    return { min: t.value_min ?? null, max: t.value_max ?? null };
  }
  if (typeof t.value === "number") {
    return { min: t.value, max: t.value };
  }
  return { min: null, max: null };
}

/* -------------------------------------------------------------------------- */
/* Etiqueta corta                                                              */
/* -------------------------------------------------------------------------- */

function fmtShortSeconds(s: number): string {
  const r = Math.round(s);
  const m = Math.floor(r / 60);
  const sec = r % 60;
  if (m === 0) return `${sec}"`;
  if (sec === 0) return `${m}'`;
  return `${m}'${sec.toString().padStart(2, "0")}"`;
}

function shortLabel(leaf: Leaf): string {
  const { kind, step } = leaf;
  if (kind === "rest") return "Rec";
  if (kind === "ramp") {
    const from = step.ramp_from?.zone ?? "?";
    const to = step.ramp_to?.zone ?? "?";
    return `${from}→${to}`;
  }
  // interval
  const z = step.target?.zone;
  const dur =
    step.duration_s != null
      ? fmtShortSeconds(step.duration_s)
      : step.distance_m != null
        ? `${step.distance_m}m`
        : "";
  if (z && dur) return `${z} · ${dur}`;
  if (z) return z;
  return dur || "Interval";
}

/* -------------------------------------------------------------------------- */
/* API pública                                                                  */
/* -------------------------------------------------------------------------- */

export function buildOverlay(
  structure: WorkoutStructure | null | undefined,
  totalDurationS: number,
  discipline: DisciplineCode,
): OverlaySpan[] {
  if (!structure?.steps?.length) return [];
  if (!Number.isFinite(totalDurationS) || totalDurationS <= 0) return [];

  const leaves = expandLeaves(structure.steps, discipline);
  if (leaves.length === 0) return [];

  const plannedTotal = leaves.reduce((s, l) => s + l.plannedWeight, 0);
  if (plannedTotal <= 0) return [];

  const scale = totalDurationS / plannedTotal;

  const out: OverlaySpan[] = [];
  let cursor = 0;
  for (const leaf of leaves) {
    const span = leaf.plannedWeight * scale;
    const startS = cursor;
    const endS = cursor + span;

    let zone: string | null = null;
    let bounds: { min: number | null; max: number | null } = {
      min: null,
      max: null,
    };

    if (leaf.kind === "interval" || leaf.kind === "rest") {
      zone = leaf.step.target?.zone ?? null;
      bounds = readTargetBounds(leaf.step.target);
    } else if (leaf.kind === "ramp") {
      // Para ramp tomamos el rango entre ramp_from y ramp_to (zona "más alta"
      // como representativa, y los bounds combinados si existen).
      const fromB = readTargetBounds(leaf.step.ramp_from);
      const toB = readTargetBounds(leaf.step.ramp_to);
      zone = leaf.step.ramp_to?.zone ?? leaf.step.ramp_from?.zone ?? null;
      const mins = [fromB.min, toB.min].filter(
        (v): v is number => typeof v === "number",
      );
      const maxs = [fromB.max, toB.max].filter(
        (v): v is number => typeof v === "number",
      );
      bounds = {
        min: mins.length ? Math.min(...mins) : null,
        max: maxs.length ? Math.max(...maxs) : null,
      };
    }

    out.push({
      startS,
      endS,
      kind: leaf.kind,
      zone,
      targetMin: bounds.min,
      targetMax: bounds.max,
      label: shortLabel(leaf),
    });

    cursor = endS;
  }

  return out;
}

/* -------------------------------------------------------------------------- */
/* Helper opcional: rango Y "típico" por zona (0..1) cuando no hay bounds      */
/* numéricos. El chart puede multiplicarlo por (max - min) de su panel para    */
/* obtener una banda visual razonable.                                         */
/* -------------------------------------------------------------------------- */

export interface ZoneRatioBand {
  /** Ratio inferior (0..1) sobre el rango visible del panel. */
  lo: number;
  /** Ratio superior (0..1) sobre el rango visible del panel. */
  hi: number;
}

/**
 * Banda relativa típica por zona, consistente con `zoneHeight` de profile.ts.
 * Se usa SOLO como fallback visual cuando el step no trae value_min/max.
 */
export function zoneRatioBand(zone: string | null): ZoneRatioBand | null {
  if (!zone) return null;
  const n = parseInt(zone.replace(/[^0-9]/g, ""), 10);
  if (!Number.isFinite(n)) return null;
  switch (n) {
    case 1:
      return { lo: 0.0, hi: 0.3 };
    case 2:
      return { lo: 0.3, hi: 0.5 };
    case 3:
      return { lo: 0.5, hi: 0.65 };
    case 4:
      return { lo: 0.65, hi: 0.8 };
    case 5:
      return { lo: 0.8, hi: 0.92 };
    case 6:
      return { lo: 0.9, hi: 1.0 };
    case 7:
      return { lo: 0.95, hi: 1.0 };
    default:
      return null;
  }
}

/**
 * Color CSS por zona. Delega en la fuente única (`lib/design/tokens.ts`).
 *
 * Antes componía el nombre a mano —`var(--zone-${n})`, con tope en 7— contra
 * la paleta vieja de este repo. Al unificar las zonas con la app del entrenador
 * esos tokens dejaron de existir y la superposición del entreno se quedó SIN
 * color EN SILENCIO: `var(--zone-4)` no resuelve a nada y el navegador no
 * avisa de una variable inexistente. Componer nombres de variable por
 * concatenación es justo lo que impide que un renombrado se note; ahora pasa
 * por la función, que solo conoce zonas válidas (y ya son ocho, no siete).
 */
export function zoneCssVar(zone: string | null): string {
  if (!zone) return "var(--color-fg-subtle)";
  const n = parseInt(zone.replace(/[^0-9]/g, ""), 10);
  if (!Number.isFinite(n) || n < 1) return "var(--color-fg-subtle)";
  return zoneColor(`Z${Math.min(n, 8)}`);
}
