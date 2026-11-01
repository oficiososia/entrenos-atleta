import "server-only";

import { cookies } from "next/headers";

import { leerPunto } from "./posicion-del-dispositivo";
import { leerMisSitios } from "./sitios-queries";
import { principalDe, type SitioGuardado } from "./sitios";
import { textoDelSitio } from "./tiempo-de-la-sesion";

/**
 * DE DÓNDE ES EL TIEMPO QUE SE ENSEÑA — UNA respuesta para todas las
 * pantallas del tiempo:
 *   · el sitio PRINCIPAL de los guardados (`athlete_weather_places`), por
 *     defecto: «Hoy», su cabecera, «Próximos días», el detalle del día, la
 *     semana del calendario y la mejor hora;
 *   · la posición del DISPOSITIVO si el atleta concedió «usar mi ubicación»
 *     en este dispositivo y está lejos del principal (encargo 4). La decide el
 *     vigía del cliente (`components/meteo/vigia-de-la-ubicacion.tsx`) y la
 *     deja una action (`components/meteo/tiempo-actions.ts`) en una cookie
 *     `httpOnly` de corta vida, ya a 2 decimales;
 *   · y SOLO en la vista «El tiempo» (`posicionParaLaVista`): otro sitio
 *     guardado (`?sitio=<id>`: en la URL va el id, nunca coordenadas) o uno
 *     BUSCADO y no guardado (`?sitio=buscado`; su nombre y sus coordenadas,
 *     en otra cookie `httpOnly` que deja la action del buscador).
 * Sin sitios guardados no hay tiempo (sale la invitación), aunque haya
 * cookies: la posición del dispositivo solo SUSTITUYE al principal.
 */

export const COOKIE_POSICION_DEL_DISPOSITIVO = "nexo_tiempo_donde";
export const COOKIE_SITIO_BUSCADO = "nexo_tiempo_buscado";

/** Lo que dura la posición del dispositivo sin volver a mirarla (el vigía la renueva al abrir la app). */
export const VIDA_POSICION_S = 30 * 60;
/** Lo que dura el sitio buscado en la vista «El tiempo». */
export const VIDA_BUSCADO_S = 2 * 60 * 60;

export interface PosicionDelTiempo {
  lat: number;
  lon: number;
  /** El pie: «En Alcobendas» · «Donde estás». */
  sitio: string;
  /** El nombre corto (la cabecera, el selector): «Alcobendas» · «Donde estás». */
  nombre: string;
  origen: "principal" | "guardado" | "dispositivo" | "buscado";
  /** El id del sitio guardado que se está viendo; `null` si es el dispositivo o uno buscado. */
  id: string | null;
  principal: SitioGuardado;
}

/** La posición del dispositivo que se está usando, o `null`. */
export async function posicionDelDispositivo(): Promise<{ lat: number; lon: number } | null> {
  return leerPunto((await cookies()).get(COOKIE_POSICION_DEL_DISPOSITIVO)?.value);
}

/** El sitio buscado (nombre y punto) que se está viendo en «El tiempo», o `null`. */
export async function sitioBuscado(): Promise<{ nombre: string; lat: number; lon: number } | null> {
  const valor = (await cookies()).get(COOKIE_SITIO_BUSCADO)?.value;
  if (!valor) return null;
  try {
    const o = JSON.parse(valor) as { n?: unknown; p?: unknown };
    const punto = leerPunto(typeof o.p === "string" ? o.p : null);
    const nombre = typeof o.n === "string" ? o.n.trim().slice(0, 120) : "";
    return punto && nombre ? { nombre, ...punto } : null;
  } catch {
    return null;
  }
}

const deGuardado = (s: SitioGuardado, principal: SitioGuardado): PosicionDelTiempo => ({
  lat: s.lat,
  lon: s.lon,
  sitio: textoDelSitio(s.nombre),
  nombre: s.nombre,
  origen: s.id === principal.id ? "principal" : "guardado",
  id: s.id,
  principal,
});

/** De dónde es el tiempo de «Hoy» y el resto; `null` sin sitios guardados. */
export async function posicionDelTiempo(): Promise<PosicionDelTiempo | null> {
  const principal = principalDe((await leerMisSitios()).sitios);
  if (!principal) return null;
  const dispositivo = await posicionDelDispositivo();
  return dispositivo
    ? { ...dispositivo, sitio: textoDelSitio(null), nombre: textoDelSitio(null), origen: "dispositivo", id: null, principal }
    : deGuardado(principal, principal);
}

/**
 * De dónde es el tiempo de la vista «El tiempo»: el sitio de `?sitio=` (un id
 * guardado, o `buscado`) si existe; si no, el de siempre (`posicionDelTiempo`).
 * `buscado` llega explícito cuando la action que lo abre acaba de dejar su
 * cookie (en la misma petición no se puede leer de vuelta).
 */
export async function posicionParaLaVista(
  sitio: string | null,
  buscado?: { nombre: string; lat: number; lon: number },
): Promise<PosicionDelTiempo | null> {
  const { sitios } = await leerMisSitios();
  const principal = principalDe(sitios);
  if (!principal) return null;
  if (sitio === "buscado") {
    const b = buscado ?? (await sitioBuscado());
    if (b) return { ...b, sitio: textoDelSitio(b.nombre), origen: "buscado", id: null, principal };
  } else if (sitio) {
    const s = sitios.find((x) => x.id === sitio);
    if (s) return deGuardado(s, principal);
  }
  return posicionDelTiempo();
}
