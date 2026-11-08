/**
 * «Borrar mi cuenta» de Nexo: la confirmación fuerte. El atleta escribe
 * `PALABRA_DE_CONFIRMACION` para que el botón se encienda, y el servidor lo
 * vuelve a comprobar (`app/(app)/ajustes/borrar-cuenta/actions.ts`). El borrado
 * en sí es `lib/rgpd/borrado-de-atleta.ts`, el mismo que usa el entrenador.
 *
 * Puro: lo importan el formulario (navegador) y la action.
 */

export const PALABRA_DE_CONFIRMACION = "BORRAR";

/**
 * ¿Ha escrito la palabra EXACTA, en mayúsculas? Solo se ignoran los espacios
 * de los lados. Antes «borrar» valía aunque la pantalla pide «BORRAR» (QA
 * 8-nov, N-17): borrar la cuenta no tiene vuelta atrás y la palabra es la
 * única fricción, así que vale lo que la pantalla pide. El campo pone el
 * teclado del móvil en mayúsculas (`autoCapitalize="characters"`) para que
 * no cueste.
 */
export function confirmacionValida(texto: unknown): boolean {
  return typeof texto === "string" && texto.trim() === PALABRA_DE_CONFIRMACION;
}
