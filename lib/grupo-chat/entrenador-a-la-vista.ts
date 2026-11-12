/**
 * Cómo ve el ATLETA al entrenador en el chat del grupo (`/grupo/chat` y los
 * anuncios de `/grupo`). La base manda el `display_name` crudo
 * (`entrenador_nombre`, `autor_nombre`), que a veces es el usuario o el email
 * («miguelbenito2003»; QA 12-nov): aquí pasa por LA regla del chat 1-a-1,
 * `lib/athlete/nombre-del-entrenador.ts` — no hay otra.
 *
 * Solo de Nexo: NO es espejo (`lib/grupo-chat/contrato.ts` sí lo es y sigue
 * crudo, porque la app del entrenador se ve a sí misma por su nombre). Lo usan
 * `components/grupo-chat/vista-del-chat.tsx` y
 * `components/grupo-social/anuncios-del-entrenador.tsx`.
 */

import { nombreDelEntrenador, nombreLegibleDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import type { MensajeDelChat } from "@/lib/grupo-chat/contrato";

/** El autor de una burbuja: «Tú», el entrenador por la regla, o el compañero. */
export function autorDelMensaje(m: Pick<MensajeDelChat, "esMio" | "autorNombre" | "autorEsEntrenador">): string {
  if (m.esMio) return "Tú";
  if (m.autorEsEntrenador) return nombreDelEntrenador(m.autorNombre);
  return m.autorNombre ?? "Compañero";
}

/**
 * El autor del mensaje citado. La base no dice si era el entrenador: si el
 * nombre crudo es el del entrenador del grupo, pasa por la regla.
 */
export function autorDeLaCita(crudo: string | null, entrenadorCrudo: string): string | null {
  if (crudo === null) return null;
  return crudo === entrenadorCrudo ? nombreDelEntrenador(crudo) : crudo;
}

/** El autor de un anuncio fijado: siempre el entrenador. */
export function autorDelAnuncio(crudo: string | null | undefined): string {
  return nombreDelEntrenador(crudo);
}

/** La línea de la cabecera tras los miembros: «Entrenador: Ana» o «con tu entrenador». */
export function lineaDelEntrenador(crudo: string | null | undefined): string {
  const nombre = nombreLegibleDelEntrenador(crudo);
  return nombre ? `Entrenador: ${nombre}` : "con tu entrenador";
}
