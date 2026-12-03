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
 * Las páginas lo vuelven a comprobar (`pagina-publica.ts`): esto es la puerta,
 * no la única barrera. Pura, sin `server-only`: el proxy la importa.
 */
import { FORMA_DEL_ENTRENADOR, RPC_PREPARAR } from "./modelo";

/** El secreto de la base para estas RPC, o null si falta (entonces nada funciona: falla cerrado). */
export function secretoDePrepararCarrera(env: Record<string, string | undefined> = process.env): string | null {
  const s = env.PREPARAR_CARRERA_DB_SECRET?.trim();
  return s && s.length >= 24 ? s : null;
}

/** ¿Es una ruta de la página pública (`/preparar` y lo de debajo, y su API)? */
export function esRutaDeLaPaginaPublica(ruta: string): boolean {
  return /^\/(api\/)?preparar(\/|$)/.test(ruta);
}

/** Las rutas de dos tramos que NO son de un entrenador (la ficha). */
const RUTAS_DE_LA_FICHA = new Set(["mis-datos", "informe", "baja"]);

/** El entrenador de `/preparar/<entrenador>/<carrera>` (tal cual viene), o null si la ruta no es la del formulario. */
export function entrenadorDeLaRuta(ruta: string): string | null {
  const m = /^\/preparar\/([^/]+)\/[^/]+\/?$/.exec(ruta);
  if (!m || RUTAS_DE_LA_FICHA.has(m[1]!)) return null;
  return m[1]!;
}

/**
 * ¿Pasa? `preguntar` contesta si la dirección está encendida (en el proxy,
 * `encendidoEnLaBase`). Una dirección sin forma ni pregunta.
 */
export async function puertaAbierta(ruta: string, secreto: string | null, preguntar: (entrenador: string, secreto: string) => Promise<boolean>): Promise<boolean> {
  if (!esRutaDeLaPaginaPublica(ruta)) return true;
  if (!secreto) return false;
  const entrenador = entrenadorDeLaRuta(ruta);
  if (entrenador === null) return true;
  return FORMA_DEL_ENTRENADOR.test(entrenador) && (await preguntar(entrenador, secreto));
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
