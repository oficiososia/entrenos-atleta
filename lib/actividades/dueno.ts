import { esIdIntervals, esIdTp } from "./fusion";
import type { ClienteActividades } from "./leer";

/**
 * DE QUIÉN es una actividad: una lectura mínima (una fila, una columna, por
 * clave primaria) que la ficha hace ANTES de leer nada más.
 *
 * Por qué existe (23-dic-2026): la ruta `/actividades/[id]` se fiaba solo de
 * las políticas de la base. Con ellas, quien además de atleta es entrenador
 * puede leer las actividades de sus atletas, y la app del atleta le habría
 * enseñado el pulso, la potencia, el mapa y las notas de otra persona. La
 * ficha solo carga el detalle (series, vueltas, traza) si la actividad es de
 * quien la abre; de otra persona enseña lo que Grupo ya comparte
 * (`lib/grupo-social/privacidad.ts`) y no pide nada más.
 *
 * `athleteId: null` = no existe o la base no deja verla (un 404, como hasta
 * ahora).
 */
export async function leerDuenoDeLaActividad(
  supabase: ClienteActividades,
  id: string,
): Promise<{ ok: true; athleteId: string | null } | { ok: false; error: string }> {
  const deTp = esIdTp(id);
  if (!deTp && !esIdIntervals(id)) return { ok: true, athleteId: null };
  const { data, error } = await supabase
    .from(deTp ? "trainingpeaks_activities" : "intervals_activities")
    .select("athlete_id")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[actividades.leerDuenoDeLaActividad]", error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, athleteId: (data as { athlete_id: string } | null)?.athlete_id ?? null };
}
