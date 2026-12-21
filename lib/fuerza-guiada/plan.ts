/**
 * plan.ts — La sesión de fuerza, LEÍDA para hacerla paso a paso.
 *
 * Parte de lo que ya llega al atleta (`StrengthItem`, de `strength_session_items`
 * + `strength_exercises`, ver `lib/athlete/strength.ts`): no inventa formato. Lo
 * único que añade es desplegar cada línea en sus series (4 × 5 → series 1..4) y
 * colgar de cada ejercicio «la última vez» (los kg que apuntó la vez anterior en
 * `strength_set_logs`).
 *
 * LA CARGA NO SE INVENTA. El entrenador prescribe un % 1RM (o nada) y en la base
 * no hay 1RM del atleta: no se convierte a kg. Se enseña el % y el campo de kg
 * queda para que el atleta apunte lo que levanta, sugerido con lo de la última
 * vez si existe.
 *
 * PURO: lo prueba `plan.test.ts`.
 */

import { formatRest, type StrengthItem, type StrengthRegimen } from "@/lib/athlete/strength";
import type { MediaDelEjercicio } from "@/lib/ejercicios/media";

export interface SerieDelPlan {
  /** Índice del ejercicio en el plan (0-based). */
  ejercicio: number;
  /** Número de serie dentro del ejercicio, 1-based (el `set_no` que se guarda). */
  numero: number;
}

export interface EjercicioDelPlan {
  indice: number;
  /** `strength_session_items.id`; sin él no se puede guardar lo hecho por serie. */
  itemId: number | null;
  exerciseId: number | null;
  nombre: string;
  regimen: StrengthRegimen;
  series: number;
  /** Reps pautadas por serie (`carga`, `reps`, `contactos`); null en `tiempo`. */
  repsPauta: number | null;
  /** Segundos pautados por serie (`tiempo`); null en el resto. */
  segundosPauta: number | null;
  pct1rm: number | null;
  descansoS: number;
  principal: boolean;
  nota: string | null;
  /** Kg de la última vez que hizo este ejercicio; null si no hay o no se pudo leer. */
  ultimaKg: number | null;
  /** «4 × 5», «3 × 30s». */
  dosis: string;
  /** «80 % 1RM»; null si no hay %. */
  carga: string | null;
  /** «2m30». */
  descanso: string;
  /** ¿Lleva kg? Solo si hay % o la última vez apuntó kg: una plancha no. */
  llevaKg: boolean;
  /** Cómo se hace (vídeo o imagen); null si el catálogo no tiene. */
  media: MediaDelEjercicio | null;
}

export interface PlanDeFuerza {
  ejercicios: EjercicioDelPlan[];
  totalSeries: number;
}

function formatoKg(kg: number): string {
  return String(Math.round(kg * 100) / 100).replace(".", ",");
}

export { formatoKg };

export function planDeLaSesion(
  items: StrengthItem[],
  ultimas: ReadonlyMap<number, number> = new Map(),
): PlanDeFuerza {
  const ordenados = [...items].sort((a, b) => a.ord - b.ord);
  const ejercicios = ordenados.map((it, indice): EjercicioDelPlan => {
    const tiempo = it.regimen === "tiempo";
    const segundosPauta = tiempo ? it.duration_s : null;
    const repsPauta = tiempo ? null : it.reps;
    const ultimaKg = it.exercise_id != null ? (ultimas.get(it.exercise_id) ?? null) : null;
    const series = Math.max(1, it.sets);
    const dosis = tiempo && segundosPauta != null ? `${series} × ${segundosPauta}s` : `${series} × ${repsPauta ?? "?"}`;
    return {
      indice,
      itemId: it.id,
      exerciseId: it.exercise_id,
      nombre: it.name,
      regimen: it.regimen,
      series,
      repsPauta,
      segundosPauta,
      pct1rm: it.regimen === "carga" ? it.pct_1rm : null,
      descansoS: Math.max(0, it.rest_s),
      principal: it.principal,
      nota: it.note,
      ultimaKg,
      dosis,
      carga: it.regimen === "carga" && it.pct_1rm != null ? `${it.pct_1rm} % 1RM` : null,
      descanso: formatRest(it.rest_s),
      llevaKg: !tiempo && (it.regimen === "carga" || ultimaKg != null),
      media: it.media ?? null,
    };
  });
  return { ejercicios, totalSeries: ejercicios.reduce((s, e) => s + e.series, 0) };
}

/** Todas las series del plan, en el orden en que se hacen. */
export function seriesEnOrden(plan: PlanDeFuerza): SerieDelPlan[] {
  const out: SerieDelPlan[] = [];
  for (const e of plan.ejercicios) {
    for (let n = 1; n <= e.series; n++) out.push({ ejercicio: e.indice, numero: n });
  }
  return out;
}

/** Una fila de `strength_set_logs` tal y como vuelve con su línea embebida. */
export interface FilaDeUltimaVez {
  load_kg: number | string | null;
  done_at: string;
  strength_session_items: { exercise_id: number | null } | null;
}

/**
 * «La última vez»: para cada ejercicio, los kg MÁS ALTOS de la sesión más
 * reciente en la que apuntó kg. Más alto y no la última serie: si la última se
 * le quedó corta y bajó peso, la referencia es con lo que trabajó.
 */
export function ultimaCargaPorEjercicio(filas: readonly FilaDeUltimaVez[]): Map<number, number> {
  const porEjercicio = new Map<number, { dia: string; kg: number }>();
  for (const f of filas) {
    const ex = f.strength_session_items?.exercise_id;
    const kg = f.load_kg == null ? null : Number(f.load_kg);
    if (ex == null || kg == null || !Number.isFinite(kg) || kg <= 0) continue;
    const dia = f.done_at.slice(0, 10);
    const previa = porEjercicio.get(ex);
    if (!previa || dia > previa.dia) porEjercicio.set(ex, { dia, kg });
    else if (dia === previa.dia && kg > previa.kg) previa.kg = kg;
  }
  return new Map([...porEjercicio].map(([ex, v]) => [ex, v.kg]));
}
