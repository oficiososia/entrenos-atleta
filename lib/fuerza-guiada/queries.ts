import "server-only";

import { fetchMyAssignmentsOrThrow, type AthleteAssignment } from "@/lib/athlete/queries";
import { createClient } from "@/lib/supabase/server";

import { ultimaCargaPorEjercicio, type FilaDeUltimaVez } from "./plan";
import type { FilaDeSerie } from "./resumen";

/**
 * Lectura y escritura de la fuerza guiada.
 *
 * Las series hechas van a `strength_set_logs` (migración
 * `20261220210000_strength_set_logs.sql` de entrenos-online). Mientras esa
 * migración NO esté aplicada, la tabla no existe: aquí se detecta y se devuelve
 * `disponible: false`, la pantalla avisa de que las series aún no se guardan y
 * la sesión se cierra igual por `athlete_log_assignment` (RPE + comentario).
 */

/** La tabla no existe (migración sin aplicar): Postgres 42P01 o PostgREST PGRST205. */
export function esTablaQueFalta(error: { code?: string | null; message?: string | null } | null): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /could not find the table|does not exist/i.test(error.message ?? "");
}

export interface SesionDeFuerza {
  sesion: AthleteAssignment;
  /** exercise_id → kg de la última vez. */
  ultimas: Map<number, number>;
  /** ¿Existe `strength_set_logs`? */
  seriesDisponibles: boolean;
}

/** La sesión de fuerza del atleta (la RLS no deja leer la de otro); null si no es suya o no es de fuerza. */
export async function leerSesionDeFuerza(assignmentId: string): Promise<SesionDeFuerza | null> {
  const supabase = await createClient();
  const { data: fila, error } = await supabase
    .from("workout_assignments")
    .select("scheduled_date")
    .eq("id", assignmentId)
    .maybeSingle();
  if (error) throw error;
  if (!fila?.scheduled_date) return null;

  const delDia = await fetchMyAssignmentsOrThrow({ from: fila.scheduled_date, to: fila.scheduled_date });
  const sesion = delDia.find((a) => a.id === assignmentId);
  if (!sesion || sesion.strength.length === 0) return null;

  const ids = [...new Set(sesion.strength.flatMap((i) => (i.exercise_id == null ? [] : [i.exercise_id])))];
  if (ids.length === 0) return { sesion, ultimas: new Map(), seriesDisponibles: true };

  const { data, error: e2 } = await supabase
    .from("strength_set_logs")
    .select("load_kg, done_at, strength_session_items!inner(exercise_id)")
    .in("strength_session_items.exercise_id", ids)
    .neq("assignment_id", assignmentId)
    .not("load_kg", "is", null)
    .order("done_at", { ascending: false })
    .limit(200);
  if (e2) {
    if (esTablaQueFalta(e2)) return { sesion, ultimas: new Map(), seriesDisponibles: false };
    console.error("[leerSesionDeFuerza] última vez", e2.code ?? "");
    return { sesion, ultimas: new Map(), seriesDisponibles: true };
  }
  return {
    sesion,
    ultimas: ultimaCargaPorEjercicio((data ?? []) as unknown as FilaDeUltimaVez[]),
    seriesDisponibles: true,
  };
}

export type ResultadoDeSeries = { ok: true } | { ok: false; falta: true } | { ok: false; falta: false; error: string };

/** Guarda (o corrige) las series de una sesión: una fila por línea y número de serie. */
export async function guardarSeries(assignmentId: string, filas: readonly FilaDeSerie[]): Promise<ResultadoDeSeries> {
  if (filas.length === 0) return { ok: true };
  const supabase = await createClient();
  const { error } = await supabase
    .from("strength_set_logs")
    .upsert(
      filas.map((f) => ({ ...f, assignment_id: assignmentId })),
      { onConflict: "item_id,set_no" },
    );
  if (!error) return { ok: true };
  if (esTablaQueFalta(error)) return { ok: false, falta: true };
  console.error("[guardarSeries]", error.code ?? "");
  return { ok: false, falta: false, error: error.message };
}
