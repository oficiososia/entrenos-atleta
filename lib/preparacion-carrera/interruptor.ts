/**
 * EL INTERRUPTOR DE LA PÁGINA PÚBLICA de «Preparar carrera» en ESTE servidor,
 * el único sitio de la regla: apagada salvo `PREPARAR_CARRERA_PUBLICO=1`. Lo
 * leen `solicitud-publica.ts` (y con él `pagina-publica.ts`) y `proxy.ts`, que
 * con la página apagada contesta 404 a `/preparar/*` ANTES de pintar nada (con
 * cacheComponents, un `notFound()` dentro de la página sale como 200 con la
 * pantalla de 404). Puro, sin `server-only`: el proxy también lo importa.
 */
export function formularioPublicoEncendido(env: Record<string, string | undefined> = process.env): boolean {
  return env.PREPARAR_CARRERA_PUBLICO?.trim() === "1";
}

/** ¿Es una ruta de la página pública (`/preparar` y lo de debajo, y su API)? */
export function esRutaDeLaPaginaPublica(ruta: string): boolean {
  return /^\/(api\/)?preparar(\/|$)/.test(ruta);
}
