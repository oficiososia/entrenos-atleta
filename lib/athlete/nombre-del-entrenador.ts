/**
 * El nombre con el que el atleta ve a su entrenador. `profiles.display_name`
 * a veces trae el usuario o el email en vez de un nombre («miguelbenito2003»,
 * «ana@club.es»; QA 8-nov): eso no es un nombre y suena a que el entrenador es
 * un bot o el propio atleta. Lo usan `app/(app)/coach/page.tsx`,
 * `lib/athlete/nota-del-entrenador-queries.ts` y, para el chat del grupo,
 * `lib/grupo-chat/entrenador-a-la-vista.ts`.
 */

export const ENTRENADOR_SIN_NOMBRE = "Tu entrenador";

/**
 * Un nombre de persona, o `null`. No vale lo que lleva «@», ni una sola palabra
 * con cifras (un usuario), ni una sola palabra larga toda en minúsculas y sin
 * tildes que parece un identificador (más de 14 letras).
 */
export function nombreLegibleDelEntrenador(crudo: string | null | undefined): string | null {
  const nombre = (crudo ?? "").trim().replace(/\s+/g, " ");
  if (!nombre) return null;
  if (nombre.includes("@")) return null;
  const unaPalabra = !nombre.includes(" ");
  if (unaPalabra && /\d/.test(nombre)) return null;
  if (unaPalabra && /^[a-z._-]{15,}$/.test(nombre)) return null;
  return nombre;
}

/** El nombre a enseñar: el real si lo parece; si no, «Tu entrenador». */
export function nombreDelEntrenador(crudo: string | null | undefined): string {
  return nombreLegibleDelEntrenador(crudo) ?? ENTRENADOR_SIN_NOMBRE;
}
