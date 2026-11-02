/**
 * «Borrar mi cuenta» de Nexo: la confirmación fuerte. El atleta escribe
 * `PALABRA_DE_CONFIRMACION` para que el botón se encienda, y el servidor lo
 * vuelve a comprobar (`app/(app)/ajustes/borrar-cuenta/actions.ts`). El borrado
 * en sí es `lib/rgpd/borrado-de-atleta.ts`, el mismo que usa el entrenador.
 *
 * Puro: lo importan el formulario (navegador) y la action.
 */

export const PALABRA_DE_CONFIRMACION = "BORRAR";

/** ¿Ha escrito la palabra? Sin distinguir mayúsculas ni espacios de los lados. */
export function confirmacionValida(texto: unknown): boolean {
  return typeof texto === "string" && texto.trim().toUpperCase() === PALABRA_DE_CONFIRMACION;
}
