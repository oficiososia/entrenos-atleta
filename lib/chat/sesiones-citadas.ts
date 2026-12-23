import "server-only";

import { createClient } from "@/lib/supabase/server";

/**
 * LAS SESIONES QUE CITA UN MENSAJE del canal con el entrenador
 * (`coach_athlete_messages.assignment_id`): lo justo para pintar su tarjeta
 * (título, duración, día) y enlazarla a su día del calendario.
 *
 * Una sola consulta por página del hilo, solo por los ids que esa página
 * cita, y bajo la RLS del atleta (solo ve sus asignaciones). Si falla o no
 * hay fila, el mensaje se queda con la etiqueta «Sesión de tu plan», sin
 * tarjeta: nunca se inventa un título.
 */

export interface SesionCitada {
  id: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** El nombre que le puso el entrenador, si lo tiene. */
  titulo: string | null;
  /** Duración prevista, en segundos. */
  duracionS: number | null;
}

interface Fila {
  id: string;
  scheduled_date: string | null;
  planned_duration_s: number | null;
  workout_sessions: { name: string | null } | { name: string | null }[] | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function leerSesionesCitadas(ids: readonly (string | null | undefined)[]): Promise<Record<string, SesionCitada>> {
  const unicos = [...new Set(ids.filter((x): x is string => typeof x === "string" && UUID.test(x)))].slice(0, 60);
  if (unicos.length === 0) return {};

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_assignments")
    .select("id, scheduled_date, planned_duration_s, workout_sessions!workout_assignments_session_id_fkey ( name )")
    .in("id", unicos);
  if (error || !data) {
    if (error) console.error("[leerSesionesCitadas]", error.message);
    return {};
  }

  const sesiones: Record<string, SesionCitada> = {};
  for (const f of data as unknown as Fila[]) {
    if (!f?.id || !f.scheduled_date) continue;
    const sesion = Array.isArray(f.workout_sessions) ? f.workout_sessions[0] : f.workout_sessions;
    sesiones[f.id] = {
      id: f.id,
      fecha: f.scheduled_date,
      titulo: sesion?.name?.trim() || null,
      duracionS: typeof f.planned_duration_s === "number" && f.planned_duration_s > 0 ? f.planned_duration_s : null,
    };
  }
  return sesiones;
}
