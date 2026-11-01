import "server-only";

import { cookies } from "next/headers";

import { getCurrentAthlete } from "@/lib/auth";

import { localidadGuardada, type Localidad } from "./localidad";
import { leerPunto } from "./posicion-del-dispositivo";
import { textoDelSitio } from "./tiempo-de-la-sesion";

/**
 * DE DÓNDE ES EL TIEMPO QUE SE ENSEÑA — UNA respuesta para todas las
 * pantallas del tiempo («Hoy», su cabecera, «Próximos días», el detalle del
 * día, la semana del calendario y `/tiempo`):
 *   · la localidad GUARDADA (`athletes.weather_*`), por defecto;
 *   · la posición del DISPOSITIVO si el atleta concedió «usar mi ubicación»
 *     en este dispositivo y está lejos de la guardada. Esa decisión la toma el
 *     vigía del cliente (`components/meteo/vigia-de-la-ubicacion.tsx`, con
 *     `lib/meteo/posicion-del-dispositivo.ts`) y la deja aquí con una action
 *     (`components/meteo/tiempo-actions.ts`) en una cookie de corta vida, con
 *     la posición ya a 2 decimales. Viaja en el CUERPO de la action, nunca en
 *     la URL; la cookie es `httpOnly` y no sale de nuestro dominio.
 * Sin localidad guardada no hay tiempo (sale la invitación), aunque haya
 * cookie: la posición del dispositivo solo SUSTITUYE a la guardada.
 */

export const COOKIE_POSICION_DEL_DISPOSITIVO = "nexo_tiempo_donde";

/** Lo que dura la posición del dispositivo sin volver a mirarla (el vigía la renueva al abrir la app). */
export const VIDA_POSICION_S = 30 * 60;

export interface PosicionDelTiempo {
  lat: number;
  lon: number;
  /** «En Alcobendas» · «Donde estás». */
  sitio: string;
  origen: "guardada" | "dispositivo";
  guardada: Localidad;
}

/** La posición del dispositivo que se está usando, o `null`. */
export async function posicionDelDispositivo(): Promise<{ lat: number; lon: number } | null> {
  return leerPunto((await cookies()).get(COOKIE_POSICION_DEL_DISPOSITIVO)?.value);
}

/** De dónde es el tiempo; `null` sin localidad guardada. */
export async function posicionDelTiempo(): Promise<PosicionDelTiempo | null> {
  const guardada = localidadGuardada(await getCurrentAthlete());
  if (!guardada) return null;
  const dispositivo = await posicionDelDispositivo();
  return dispositivo
    ? { ...dispositivo, sitio: textoDelSitio(null), origen: "dispositivo", guardada }
    : { lat: guardada.lat, lon: guardada.lon, sitio: textoDelSitio(guardada.nombre), origen: "guardada", guardada };
}
