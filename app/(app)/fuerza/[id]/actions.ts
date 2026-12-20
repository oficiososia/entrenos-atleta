"use server";

import { revalidatePath } from "next/cache";

import { LIMITE_NOTA } from "@/lib/athlete/limites";
import { logAssignment } from "@/lib/athlete/queries";
import { guardarSeries } from "@/lib/fuerza-guiada/queries";
import type { FilaDeSerie } from "@/lib/fuerza-guiada/resumen";

export interface EntradaDeFuerza {
  assignmentId: string;
  filas: FilaDeSerie[];
  rpe: number | null;
  nota: string;
  /** «Sentadilla: 5·5·4 × 70 kg; …», por si las series no se pueden guardar aparte. */
  resumenTexto: string;
}

export type ResultadoDeFuerza =
  | { ok: true; seriesGuardadas: boolean }
  | { ok: false; error: string };

function entero(n: unknown, min: number, max: number): number | null {
  return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

function filaValida(f: unknown): FilaDeSerie | null {
  if (!f || typeof f !== "object") return null;
  const r = f as Record<string, unknown>;
  const item_id = entero(r.item_id, 1, Number.MAX_SAFE_INTEGER);
  const set_no = entero(r.set_no, 1, 50);
  const reps_done = r.reps_done == null ? null : entero(r.reps_done, 0, 500);
  const duration_s = r.duration_s == null ? null : entero(r.duration_s, 0, 7200);
  const kg = r.load_kg;
  const load_kg = kg == null ? null : typeof kg === "number" && kg >= 0 && kg <= 1000 ? Math.round(kg * 100) / 100 : undefined;
  const done_at = typeof r.done_at === "string" && !Number.isNaN(Date.parse(r.done_at)) ? r.done_at : null;
  if (item_id == null || set_no == null || load_kg === undefined || !done_at) return null;
  if ((r.reps_done != null && reps_done == null) || (r.duration_s != null && duration_s == null)) return null;
  if (reps_done == null && load_kg == null && duration_s == null) return null;
  return { item_id, set_no, reps_done, load_kg, duration_s, done_at };
}

/**
 * Cierra una sesión de fuerza guiada: guarda las series (si la tabla existe) y
 * la marca hecha con su RPE y comentario por `athlete_log_assignment`, el mismo
 * camino que «Marcar hecho». Si `strength_set_logs` aún no existe (migración
 * sin aplicar), el resumen de las series va al comentario para que el
 * entrenador lo vea igual, y se devuelve `seriesGuardadas: false`.
 */
export async function terminarFuerzaGuiada(entrada: EntradaDeFuerza): Promise<ResultadoDeFuerza> {
  const id = typeof entrada?.assignmentId === "string" ? entrada.assignmentId.trim() : "";
  if (!id) return { ok: false, error: "No se ha podido identificar la sesión." };

  const rpe = entrada.rpe == null ? null : entero(entrada.rpe, 0, 10);
  if (entrada.rpe != null && rpe == null) return { ok: false, error: "El RPE debe ser un número del 0 al 10." };

  const crudas = Array.isArray(entrada.filas) ? entrada.filas : [];
  if (crudas.length > 400) return { ok: false, error: "Demasiadas series." };
  const filas = crudas.map(filaValida);
  if (filas.some((f) => f == null)) return { ok: false, error: "Hay una serie con datos no válidos." };

  const series = await guardarSeries(id, filas as FilaDeSerie[]);
  if (!series.ok && !series.falta) {
    return { ok: false, error: "No se han podido guardar las series. Inténtalo de nuevo en un rato." };
  }
  const seriesGuardadas = series.ok;

  const nota = typeof entrada.nota === "string" ? entrada.nota.trim() : "";
  const resumen = typeof entrada.resumenTexto === "string" ? entrada.resumenTexto.trim() : "";
  const conResumen = !seriesGuardadas && resumen ? [nota, `Series: ${resumen}`].filter(Boolean).join("\n\n") : nota;
  const feedback = conResumen.slice(0, LIMITE_NOTA) || null;

  const r = await logAssignment(id, { status: "completed", rpe, feedback });
  if (!r.ok) return { ok: false, error: "No se ha podido marcar la sesión como hecha. Inténtalo de nuevo en un rato." };

  revalidatePath("/");
  revalidatePath("/calendario");
  return { ok: true, seriesGuardadas };
}
