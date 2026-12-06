/**
 * LAS VISITAS POR ORIGEN de la guía pública y del formulario de «Preparar
 * carrera» (la 58 de entrenos-online, `private.preparar_visitas`): al abrir
 * `/preparar/guia/<entrenador>/<carrera>` o `/preparar/<entrenador>/<carrera>`
 * con `?o=ig` (la bio de Instagram), `?o=wa` (WhatsApp) o `?o=dm` (el mensaje
 * de ManyChat), se suma 1 a (página, entrenador, carrera, origen, día de
 * Madrid). Cualquier otro `?o=`, o ninguno, no cuenta.
 *
 * SOLO TOTALES: aquí no se lee ni se manda IP, cookie ni identificador. El
 * user-agent se MIRA (nunca se manda ni se guarda) solo para no contar los
 * robots que pintan la vista previa del enlace al pegarlo en WhatsApp o
 * Instagram (sin eso, cada enlace pegado sumaría una visita).
 *
 * Lo llama el PROXY (`proxy.ts`) DESPUÉS de la puerta (`interruptor.ts`: lo
 * que no pasa no cuenta) y en segundo plano (`event.waitUntil`): la respuesta
 * no espera. Va antes de la caché de la CDN, así que una guía servida de caché
 * cuenta igual, y `?o=` no cambia nada de la página (ninguna la lee). Si la
 * RPC no existe aún (la 58 sin pegar) o la base no contesta: nada, en
 * silencio. Pura salvo `contarVisita` (que solo hace el `fetch`); sin
 * `server-only`: el proxy la importa.
 */
import { FORMA_DE_LA_CLAVE, FORMA_DEL_ENTRENADOR, RPC_PREPARAR } from "./modelo";

export const ORIGENES = ["ig", "wa", "dm"] as const;
export type OrigenDeLaVisita = (typeof ORIGENES)[number];
export type PaginaDeLaVisita = "guia" | "formulario";

export interface Visita {
  pagina: PaginaDeLaVisita;
  entrenador: string;
  carrera: string;
  origen: OrigenDeLaVisita;
}

/** Las dos rutas que cuentan (sin las imágenes ni la privacidad). */
const DE_LA_GUIA = /^\/preparar\/guia\/([^/]+)\/([^/]+)\/?$/;
const DEL_FORMULARIO = /^\/preparar\/([^/]+)\/([^/]+)\/?$/;
/** Los tramos de dos que no son de un entrenador (la ficha y la guía; espejo de `RUTAS_DE_LA_FICHA`). */
const NO_SON_DE_UN_ENTRENADOR = new Set(["mis-datos", "informe", "baja", "guia"]);

/**
 * Los robots de las vistas previas y de los buscadores: piden la página al
 * pegar el enlace, no es una persona abriéndolo. Solo se mira, no se guarda.
 */
const ROBOT = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|telegram|preview|embedly|vkshare|skype|headless|lighthouse|curl|wget|python|node-fetch|undici|axios/i;

export function esRobot(userAgent: string | null | undefined): boolean {
  return !userAgent || ROBOT.test(userAgent);
}

/**
 * La visita que cuenta de esta petición, o null. Solo GET, solo las dos
 * páginas con su forma, solo `?o=` de la lista (en minúscula, exacto) y solo
 * si no es un robot.
 */
export function visitaQueCuenta(metodo: string, url: URL, userAgent: string | null | undefined): Visita | null {
  if (metodo !== "GET") return null;
  const o = url.searchParams.get("o");
  if (!o || !(ORIGENES as readonly string[]).includes(o)) return null;
  if (esRobot(userAgent)) return null;
  const ruta = url.pathname;
  const g = DE_LA_GUIA.exec(ruta);
  const f = g ? null : DEL_FORMULARIO.exec(ruta);
  const m = g ?? f;
  if (!m) return null;
  const [entrenador, carrera] = [m[1]!, m[2]!];
  if (f && (NO_SON_DE_UN_ENTRENADOR.has(entrenador) || carrera === "privacidad")) return null;
  if (!FORMA_DEL_ENTRENADOR.test(entrenador) || !FORMA_DE_LA_CLAVE.test(carrera)) return null;
  return { pagina: g ? "guia" : "formulario", entrenador, carrera, origen: o as OrigenDeLaVisita };
}

/**
 * Suma la visita en la base (PostgREST con la clave pública; la RPC pide el
 * secreto). NUNCA lanza: cualquier fallo (sin la 58, sin red, sin claves) se
 * traga aquí, porque contar no puede romper la página.
 */
export async function contarVisita(
  v: Visita,
  secreto: string,
  env: Record<string, string | undefined> = process.env,
  pedir: typeof fetch = fetch,
): Promise<void> {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const clave = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !clave) return;
  try {
    await pedir(`${url}/rest/v1/rpc/${RPC_PREPARAR.contarVisita}`, {
      method: "POST",
      headers: { apikey: clave, Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_secreto: secreto, p_pagina: v.pagina, p_entrenador: v.entrenador, p_carrera: v.carrera, p_origen: v.origen }),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // En silencio: sin contador, la página sale igual.
  }
}
