/**
 * CÓMO SE SINTIÓ EL ATLETA: los valores que admite la base (CHECK
 * `workout_assignments_feeling_chk`). La misma lista vale al leer y al guardar.
 *
 * Puro.
 */

export const SENSACIONES = ["very_bad", "bad", "normal", "good", "very_good"] as const;

export type AthleteFeeling = (typeof SENSACIONES)[number];

/**
 * Lo que venga de la base o de un formulario, o `null` si no es una sensación
 * conocida. Las pantallas buscan su texto por la clave: con otro valor, el texto
 * salía `undefined` y la página de la actividad se caía entera.
 */
export function sensacionValida(valor: unknown): AthleteFeeling | null {
  return SENSACIONES.find((s) => s === valor) ?? null;
}
