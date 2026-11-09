/**
 * QUÉ LE DECIMOS AL ATLETA CUANDO UNA PANTALLA FALLA (`app/(app)/error.tsx`).
 * Nunca el `error.message` crudo («Failed to load chunk /_next/static/…»,
 * «canceling statement due to statement timeout»): es técnico, no le sirve y
 * a veces enseña rutas internas (QA masivo 9-nov, MAS-01). Puro.
 */

/** ¿Es la carga de un trozo de código que falló (red cortada o despliegue nuevo)? Recargar lo arregla. */
export function esFalloDeCarga(error: { name?: string; message?: string } | null | undefined): boolean {
  const texto = `${error?.name ?? ""} ${error?.message ?? ""}`;
  return (
    /ChunkLoadError|Failed to load chunk|Loading chunk [\w-]+ failed|Loading CSS chunk|error loading dynamically imported module|Importing a module script failed|Failed to fetch dynamically imported module/i.test(texto) ||
    /Failed to fetch|NetworkError|Load failed/i.test(texto)
  );
}

/** El texto de la pantalla de error, en castellano y sin tecnicismos. */
export function mensajeDeError(error: { name?: string; message?: string } | null | undefined): string {
  if (esFalloDeCarga(error)) {
    return "Se ha cortado la conexión mientras se cargaba la pantalla. Recárgala para continuar.";
  }
  return "No hemos podido cargar esta pantalla. Vuelve a intentarlo; si sigue igual, avisa a tu entrenador.";
}
