/**
 * LA GUÍA DE CARRERA PÚBLICA en Nexo, `/preparar/guia/<entrenador>/<carrera>`
 * (la 56 de entrenos-online): la guía genérica, igual para todos y sin datos
 * de nadie, que el entrenador publica con `scripts/guia-carrera/generar.ts
 * --publicar` en el bucket PÚBLICO `guias` de Supabase
 * (`<entrenador>/<carrera>/guia.html`, con `movil.pdf` y `a4.pdf` al lado).
 * Rutas estables sin versión: el enlace no cambia al publicar otra versión.
 *
 * Por qué se sirve desde aquí y no desde Storage: Supabase sirve el HTML de un
 * bucket como texto plano (a propósito). Aquí se lee `guia.html` en el
 * servidor y se devuelve tal cual con su tipo y una CSP ESTRICTA: ningún
 * script (la guía no lleva ninguno), estilos e imágenes en línea, `data:` y
 * https, letra solo `data:`, sin formularios ni marcos. Además `nosniff`,
 * `noindex` y caché corta (60 s, la misma que la de los objetos).
 *
 * 404 DE VERDAD (un `Response` con su estado; nunca `notFound()`, que en esta
 * app sale con 200: ver `interruptor.ts`) si falta el secreto de la página
 * pública (todo `/preparar` cae cerrado, como el resto), si la dirección o la
 * clave no tienen forma, o si el objeto no está. Si Storage no contesta, 503
 * sin caché (no es que no exista).
 *
 * Espejo de la forma de las rutas: `lib/preparacion-carrera/guia-publica.ts`
 * de entrenos-online (quien publica). La llama `app/preparar/guia/[entrenador]/[carrera]/route.ts`.
 */
import "server-only";

import { secretoDePrepararCarrera } from "./interruptor";
import { FORMA_DE_LA_CLAVE, FORMA_DEL_ENTRENADOR } from "./modelo";

/** El bucket público de las guías (la 56). */
export const BUCKET_DE_GUIAS = "guias";

/** La CSP de la guía publicada: sin scripts; estilos e imágenes en línea, `data:` y https; letra `data:`. */
export const CSP_DE_LA_GUIA = [
  "default-src 'none'",
  "script-src 'none'",
  "style-src 'unsafe-inline' data: https:",
  "img-src data: https:",
  "font-src data:",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

/** Caché corta: una versión nueva se ve al minuto. */
export const CACHE_DE_LA_GUIA = "public, max-age=60, s-maxage=60";

/** La ruta de `guia.html` dentro del bucket (`borja/media-sevilla/guia.html`), o null si la dirección o la clave no tienen forma. */
export function objetoDeLaGuia(entrenador: string, carrera: string): string | null {
  if (!FORMA_DEL_ENTRENADOR.test(entrenador) || !FORMA_DE_LA_CLAVE.test(carrera)) return null;
  return `${entrenador}/${carrera}/guia.html`;
}

function sinGuia(status: 404 | 503): Response {
  return new Response(status === 404 ? "Not Found" : "Service Unavailable", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" },
  });
}

/**
 * La URL pública de `guia.html` en Storage, o null si falta la base o la forma
 * no vale. UN sitio: la sirve la guía (abajo) y la lee el carrusel de
 * Instagram (`compartir/carrusel-datos.ts`).
 */
export function urlDeLaGuia(entrenador: string, carrera: string, env: Record<string, string | undefined> = process.env): string | null {
  const objeto = objetoDeLaGuia(entrenador, carrera);
  const base = env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  return objeto && base ? `${base}/storage/v1/object/public/${BUCKET_DE_GUIAS}/${objeto}` : null;
}

/**
 * La respuesta de `/preparar/guia/<entrenador>/<carrera>`: el HTML publicado
 * con sus cabeceras, o un 404 (o un 503 si Storage falla) de verdad. `env` y
 * `pedir` entran para probarla sin red.
 */
export async function respuestaDeLaGuia(
  entrenador: string,
  carrera: string,
  env: Record<string, string | undefined> = process.env,
  pedir: typeof fetch = fetch,
): Promise<Response> {
  if (!secretoDePrepararCarrera(env)) return sinGuia(404);
  const url = urlDeLaGuia(entrenador, carrera, env);
  if (!url) return sinGuia(404);
  let r: Response;
  try {
    r = await pedir(url, { cache: "no-store" });
  } catch {
    return sinGuia(503);
  }
  // Storage contesta 400 o 404 a un objeto que no está (según la versión): los dos son «no hay guía».
  if (r.status >= 400 && r.status < 500) return sinGuia(404);
  if (!r.ok || !r.body) return sinGuia(503);
  return new Response(r.body, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CSP_DE_LA_GUIA,
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Cache-Control": CACHE_DE_LA_GUIA,
    },
  });
}
