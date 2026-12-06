/**
 * LA PUERTA DE LA PÁGINA PÚBLICA de «Preparar carrera» en el PROXY: un 404 DE
 * VERDAD antes de pintar nada. Dentro de la página no se puede: con
 * cacheComponents la respuesta ya va en streaming y un `notFound()` sale como
 * 200 con la pantalla de 404 (node_modules/next/dist/docs/01-app/02-guides/
 * streaming.md, «Status codes»; medido el 1-dic con `/preparar/no-existe/x`).
 *   · Sin el secreto de la base (`PREPARAR_CARRERA_DB_SECRET`), todo
 *     `/preparar/*` y su API: 404.
 *   · El formulario, `/preparar/<entrenador>/<carrera>` (y la información
 *     completa de sus datos, `/preparar/<entrenador>/privacidad`): se pregunta a la base
 *     si esa dirección está encendida (`informe_publico_entrenador`, la 49 de
 *     entrenos-online: SU interruptor, rol de entrenador y encargo vigente).
 *     Si no, o si no contesta, 404.
 *   · Lo de la ficha (`mis-datos`, `informe`, `baja`) y lo fijo
 *     (`condiciones`, `borrado`), solo el secreto.
 *   · (batería del 3-dic, NX-01) Lo que no tiene la FORMA de una de esas
 *     páginas (una ficha que no son 64 hex, una carrera con «.png», `/preparar`
 *     a secas, tramos de más): 404 sin preguntar a nadie. Antes pasaba y la
 *     página daba un 404 blando con 200.
 *   · (56) La guía pública, `/preparar/guia/<entrenador>/<carrera>`: solo el
 *     secreto y la FORMA (sin preguntar a la base: es un documento publicado en
 *     Storage; si no está, la ruta da su 404 de verdad, `guia-publica.ts`).
 *     Cualquier otra cosa bajo `/preparar/guia`, 404.
 *   · (NX-02) Las rutas de muestra (`/formulario-de-muestra`,
 *     `/enlace-de-muestra`): 404 salvo con la muestra encendida
 *     (`muestraEncendida`, el mismo criterio que `formularioDeMuestra`).
 * Las páginas lo vuelven a comprobar (`pagina-publica.ts`): esto es la puerta,
 * no la única barrera. Pura, sin `server-only`: el proxy la importa.
 */
import { FORMA_DE_LA_CLAVE, FORMA_DEL_ENTRENADOR, RPC_PREPARAR } from "./modelo";

/** La ficha del enlace personal: 64 hex en minúscula (la huella va a la base). */
export const FICHA = /^[0-9a-f]{64}$/;

/** El secreto de la base para estas RPC, o null si falta (entonces nada funciona: falla cerrado). */
export function secretoDePrepararCarrera(env: Record<string, string | undefined> = process.env): string | null {
  const s = env.PREPARAR_CARRERA_DB_SECRET?.trim();
  return s && s.length >= 24 ? s : null;
}

/** ¿Es una ruta de la página pública (`/preparar` y lo de debajo, y su API)? */
export function esRutaDeLaPaginaPublica(ruta: string): boolean {
  return /^\/(api\/)?preparar(\/|$)/.test(ruta);
}

/** Las rutas de dos tramos que NO son de un entrenador (la ficha; y `guia`, la guía pública de la 56, reservada en la base). */
const RUTAS_DE_LA_FICHA = new Set(["mis-datos", "informe", "baja", "guia"]);

/**
 * `/preparar/<entrenador>/<carrera>` y sus imágenes para compartir (`opengraph-image`, `historia.png` y las
 * cuatro del carrusel de Instagram, `carrusel/1.png`…`carrusel/4.png`): la misma puerta. `?o=` (el origen
 * del enlace, `visitas.ts`) no cuenta aquí: la puerta solo mira la ruta.
 */
const RUTA_DEL_FORMULARIO = /^\/preparar\/([^/]+)\/([^/]+)(?:\/(?:opengraph-image|historia\.png|carrusel\/[1-4]\.png))?\/?$/;

/** El entrenador de `/preparar/<entrenador>/<carrera>` (tal cual viene), o null si la ruta no es la del formulario. */
export function entrenadorDeLaRuta(ruta: string): string | null {
  const m = RUTA_DEL_FORMULARIO.exec(ruta);
  if (!m || RUTAS_DE_LA_FICHA.has(m[1]!)) return null;
  return m[1]!;
}

/** (56) La guía pública: `/preparar/guia/<entrenador>/<carrera>` (`guia-publica.ts`). */
const RUTA_DE_LA_GUIA = /^\/preparar\/guia\/([^/]+)\/([^/]+)\/?$/;

/**
 * ¿Pasa? `preguntar` contesta si la dirección está encendida (en el proxy,
 * `encendidoEnLaBase`). Una dirección sin forma ni pregunta.
 */
export async function puertaAbierta(ruta: string, secreto: string | null, preguntar: (entrenador: string, secreto: string) => Promise<boolean>): Promise<boolean> {
  if (!esRutaDeLaPaginaPublica(ruta)) return true;
  if (!secreto) return false;
  if (/^\/preparar\/guia(\/|$)/.test(ruta)) {
    const g = RUTA_DE_LA_GUIA.exec(ruta);
    return g !== null && FORMA_DEL_ENTRENADOR.test(g[1]!) && FORMA_DE_LA_CLAVE.test(g[2]!);
  }
  const entrenador = entrenadorDeLaRuta(ruta);
  if (entrenador === null) return conFormaDePagina(ruta);
  const carrera = RUTA_DEL_FORMULARIO.exec(ruta)![2]!;
  return FORMA_DEL_ENTRENADOR.test(entrenador) && FORMA_DE_LA_CLAVE.test(carrera) && (await preguntar(entrenador, secreto));
}

/** Las páginas fijas y las de la ficha (con una ficha con forma); lo demás de `/preparar`, ninguna (NX-01). */
function conFormaDePagina(ruta: string): boolean {
  const r = ruta.length > 1 ? ruta.replace(/\/$/, "") : ruta;
  if (r === "/preparar/condiciones" || r === "/preparar/borrado") return true;
  const m = /^\/preparar\/mis-datos\/([^/]+)(?:\/descargar|\/dia\.png|\/datos)?$/.exec(r) ?? /^\/preparar\/(?:informe|baja)\/([^/]+)$/.exec(r) ?? /^\/api\/preparar\/baja\/([^/]+)$/.exec(r);
  return m !== null && FICHA.test(m[1]!);
}

/**
 * ¿Está encendida la MUESTRA del formulario y del enlace personal? Solo con
 * `PREPARAR_DE_MUESTRA=1` y NUNCA en la producción de Vercel. UN sitio: lo usan
 * `formularioDeMuestra` (las páginas) y el proxy (`rutaDeMuestraAbierta`).
 */
export function muestraEncendida(env: Record<string, string | undefined> = process.env): boolean {
  return env.PREPARAR_DE_MUESTRA === "1" && env.VERCEL_ENV !== "production";
}

/** NX-02: `/formulario-de-muestra/*` y `/enlace-de-muestra/*` con la muestra apagada → false (el proxy da un 404 de verdad). */
export function rutaDeMuestraAbierta(ruta: string, env: Record<string, string | undefined> = process.env): boolean {
  return !/^\/(?:formulario|enlace)-de-muestra(?:\/|$)/.test(ruta) || muestraEncendida(env);
}

/** La pregunta a la base desde el proxy (PostgREST con la clave pública; la RPC pide el secreto). Falla cerrada. */
export async function encendidoEnLaBase(
  entrenador: string,
  secreto: string,
  env: Record<string, string | undefined> = process.env,
  pedir: typeof fetch = fetch,
): Promise<boolean> {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const clave = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !clave) return false;
  try {
    const r = await pedir(`${url}/rest/v1/rpc/${RPC_PREPARAR.entrenador}`, {
      method: "POST",
      headers: { apikey: clave, Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_secreto: secreto, p_entrenador: entrenador }),
      cache: "no-store",
    });
    return r.ok && (await r.json()) === true;
  } catch {
    return false;
  }
}
