/**
 * strength.ts — Los EJERCICIOS de una sesión de fuerza, del lado del atleta.
 *
 * QUÉ CAMBIA ESTO. Hasta hoy una sesión de fuerza llegaba aquí como una
 * asignación con `workout_id: null`, `session_id: null` y toda la prescripción
 * metida en `custom_description`. Sin disciplina, `fetchMyAssignments` caía al
 * fallback y el atleta veía una tarjeta titulada **"Entreno"** cuyo cuerpo
 * entero era `4 x 5 (10) ~80% 1RM. R:2m30`. Ni un nombre de ejercicio: no
 * existían en la base de datos (verificado el 2026-08-07: 0 filas de gimnasio
 * en `workouts`, y 3 textos distintos entre las 149 asignaciones de fuerza).
 *
 * El catálogo v2 del lado coach (`strength_exercises` +
 * `strength_session_items`) los crea. Aquí solo se leen y se pintan.
 *
 * Ver: entrenos-online/docs/specs/gym-fuerza/spec-v2-catalogo.md
 */

import { mediaDelEjercicio, type MediaDelEjercicio } from "@/lib/ejercicios/media";

/** Régimen de prescripción — decide qué campos tienen sentido en la línea. */
export type StrengthRegimen = "carga" | "reps" | "tiempo" | "contactos";

/** Una línea de la sesión, ya lista para pintar. */
export interface StrengthItem {
  /** `strength_session_items.id`: a esta línea se cuelgan sus series hechas (`strength_set_logs`). `null` si la consulta no lo trajo. */
  id: number | null;
  /** `strength_exercises.id`: para buscar «la última vez» del mismo ejercicio. */
  exercise_id: number | null;
  ord: number;
  name: string;
  regimen: StrengthRegimen;
  sets: number;
  /** `carga` | `reps` | `contactos`. `null` en `tiempo`. */
  reps: number | null;
  /** Solo `tiempo`. `null` en el resto. */
  duration_s: number | null;
  /**
   * SOLO régimen `carga`. `null` no es 0: una plancha «sin %» no es una
   * plancha «al 0 % de su 1RM». Si esto se pinta como "0%" el atleta lee una
   * prescripción que nadie le hizo.
   */
  pct_1rm: number | null;
  rest_s: number;
  /** El movimiento principal de la sesión. Se marca en la UI. */
  principal: boolean;
  /** Aviso de ejecución del entrenador. */
  note: string | null;
  /** Cómo se hace: vídeo o imagen del catálogo. `null` (o ausente) = sin demostración. */
  media?: MediaDelEjercicio | null;
}

/** Fila cruda tal y como vuelve del join de Supabase. */
export interface RawStrengthItem {
  id?: number | null;
  exercise_id?: number | null;
  ord: number;
  sets: number;
  reps: number | null;
  duration_s: number | null;
  pct_1rm: number | null;
  rest_s: number;
  principal: boolean;
  note: string | null;
  strength_exercises: {
    name: string;
    regimen: string;
    note: string | null;
    code?: string | null;
    media_url?: string | null;
  } | null;
}

const REGIMENS: StrengthRegimen[] = ["carga", "reps", "tiempo", "contactos"];

function asRegimen(value: string | null | undefined): StrengthRegimen {
  return value && (REGIMENS as string[]).includes(value)
    ? (value as StrengthRegimen)
    : "reps";
}

/**
 * Normaliza y ORDENA las líneas. Una sesión de fuerza es una lista: el orden
 * es la prescripción, no una preferencia de pintado.
 *
 * El aviso de ejecución de la línea gana al genérico del catálogo: si el coach
 * escribió algo para ESTE atleta, es lo que manda.
 */
export function toStrengthItems(raw: RawStrengthItem[] | null | undefined): StrengthItem[] {
  if (!raw || raw.length === 0) return [];
  return [...raw]
    .sort((a, b) => a.ord - b.ord)
    .map((r) => ({
      id: r.id ?? null,
      exercise_id: r.exercise_id ?? null,
      ord: r.ord,
      name: r.strength_exercises?.name ?? "Ejercicio",
      regimen: asRegimen(r.strength_exercises?.regimen),
      sets: r.sets,
      reps: r.reps,
      duration_s: r.duration_s,
      pct_1rm: r.pct_1rm,
      rest_s: r.rest_s,
      principal: r.principal,
      note: r.note ?? r.strength_exercises?.note ?? null,
      media: mediaDelEjercicio(r.strength_exercises),
    }));
}

/**
 * Descanso en la notación del entrenador: 90 → `1m30`, 120 → `2m`, 45 → `45s`.
 * Mismo formato que `formatStrengthRest` del lado coach — el atleta y el coach
 * tienen que leer lo mismo.
 */
export function formatRest(restS: number): string {
  const total = Math.max(0, Math.round(restS));
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m === 0) return `${s}s`;
  return s === 0 ? `${m}m` : `${m}m${String(s).padStart(2, "0")}`;
}

/**
 * La DOSIS de una línea, sin el nombre. El `%1RM` solo aparece cuando existe.
 *
 * @example
 * "4 x 5 · 80% 1RM"   (carga)
 * "3 x 45s"           (tiempo)
 * "4 x 6"             (contactos / peso corporal)
 */
export function formatStrengthDose(item: StrengthItem): string {
  if (item.regimen === "tiempo" && item.duration_s != null) {
    return `${item.sets} x ${item.duration_s}s`;
  }
  const base = `${item.sets} x ${item.reps ?? "?"}`;
  return item.pct_1rm != null ? `${base} · ${item.pct_1rm}% 1RM` : base;
}
