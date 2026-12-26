/**
 * ¿SE HA CAÍDO LA RED EN MITAD DE UN ENVÍO? Una acción de servidor es un
 * `fetch`: si la petición no sale o la respuesta no llega, el navegador lo
 * rechaza con un `TypeError` («Failed to fetch» en Chrome, «NetworkError
 * when attempting to fetch resource.» en Firefox, «Load failed» en Safari).
 *
 * Solo eso cuenta como corte. Lo que el servidor responde (un 500, una
 * redirección, un «no encontrado») NO es un corte y sigue su camino de
 * siempre. Puro.
 */
export function esCorteDeRed(error: unknown, sinConexion = false): boolean {
  if (!(error instanceof TypeError)) return false;
  // El navegador ya sabe que no hay red: cualquier `TypeError` del envío es eso.
  if (sinConexion) return true;
  return /Failed to fetch|NetworkError|Load failed|network connection was lost|Network request failed/i.test(error.message);
}

/** Lo que se dice junto al botón. Lo escrito sigue en el formulario. */
export const SIN_CONEXION = "No hay conexión. Vuelve a intentarlo.";
