import { esIdIntervals, esIdTp } from "./fusion";
import type { ClienteActividades, FilaConocida } from "./leer";

/**
 * DE QUIÉN es una actividad: una lectura mínima (una fila, dos o tres columnas,
 * por clave primaria) que la ficha hace ANTES de leer nada más.
 *
 * Por qué existe (23-dic-2026): la ruta `/actividades/[id]` se fiaba solo de
 * las políticas de la base. Con ellas, quien además de atleta es entrenador
 * puede leer las actividades de sus atletas, y la app del atleta le habría
 * enseñado el pulso, la potencia, el mapa y las notas de otra persona. La
 * ficha solo carga el detalle (series, vueltas, traza) si la actividad es de
 * quien la abre; de otra persona enseña lo que Grupo ya comparte
 * (`lib/grupo-social/privacidad.ts`) y no pide nada más.
 *
 * LA FILA QUE DEVUELVE (26-dic-2026) es la que de todos modos hay que leer: con
 * su día y la sesión con la que casó, la ficha puede empezar a la vez el plan,
 * la nota y los aplausos, y `leerActividad` no la pide otra vez (`conocida`).
 *
 * `athleteId: null` = no existe o la base no deja verla (un 404, como hasta
 * ahora); entonces tampoco hay `fila`.
 */
export async function leerDuenoDeLaActividad(
  supabase: ClienteActividades,
  id: string,
): Promise<{ ok: true; athleteId: string | null; fila: FilaConocida | null } | { ok: false; error: string }> {
  const deTp = esIdTp(id);
  if (!deTp && !esIdIntervals(id)) return { ok: true, athleteId: null, fila: null };
  const { data, error } = await supabase
    .from(deTp ? "trainingpeaks_activities" : "intervals_activities")
    .select(deTp ? "athlete_id, start_date_local, workout_day" : "athlete_id, start_date_local, matched_assignment_id")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[actividades.leerDuenoDeLaActividad]", error.message);
    return { ok: false, error: error.message };
  }
  const fila = (data as unknown as FilaConocida | null) ?? null;
  return { ok: true, athleteId: fila?.athlete_id ?? null, fila };
}
