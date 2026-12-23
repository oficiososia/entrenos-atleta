/**
 * destinos.ts — A DÓNDE LLEVA CADA AVISO, y cómo sabe el destino que se vino
 * de «Avisos». PURO.
 *
 * Cada aviso abre el sitio exacto: la ficha de esa sesión, el chat, tus
 * insignias, tu carrera. Las pantallas que tienen «volver» reciben
 * `?desde=avisos` para que su vuelta diga «Avisos» y traiga aquí. Es la misma
 * convención que la ficha de la sesión usa con «Hoy»
 * (`lib/detalle-sesion/enlace.ts`: `?sesion=<id>&desde=hoy`); el destino solo
 * tiene que preguntar `vuelveAAvisos(desde)` y, si es que sí, pintar
 * `VUELTA_A_AVISOS`.
 */

/** El valor de `?desde=` que dice «vengo de Avisos». */
export const DESDE_AVISOS = "avisos";

/** La vuelta que pinta un destino abierto desde un aviso. */
export const VUELTA_A_AVISOS = { href: "/avisos", texto: "Avisos" } as const;

/** `?desde=` tal cual llega de la dirección: ¿se vino de Avisos? */
export function vuelveAAvisos(desde: string | readonly string[] | null | undefined): boolean {
  return desde === DESDE_AVISOS;
}

/** `href` con `desde=avisos`, respetando lo que ya lleve (consulta y ancla). */
export function conOrigen(href: string): string {
  const [sinAncla, ancla] = href.split("#", 2);
  const [ruta, consulta = ""] = sinAncla.split("?", 2);
  const q = new URLSearchParams(consulta);
  q.set("desde", DESDE_AVISOS);
  return `${ruta}?${q.toString()}${ancla ? `#${ancla}` : ""}`;
}

/** La ficha de una sesión: el día y cuál de sus sesiones. */
export function hrefDeLaSesion(fecha: string, sesionId: string): string {
  return conOrigen(`/calendario/dia/${fecha}?sesion=${sesionId}`);
}

/** El calendario en el mes y el día de `fecha` (pestaña: no tiene «volver»). */
export function hrefDelCalendario(fecha: string): string {
  return `/calendario?ym=${fecha.slice(0, 7)}&dia=${fecha}`;
}

export const HREF_DEL_CHAT = conOrigen("/coach");
/** La vitrina de insignias, dentro de la pestaña Grupo. */
export const HREF_DE_LAS_INSIGNIAS = "/grupo#grupo-insignias";
export const HREF_DE_LA_CARRERA = conOrigen("/preparar-carrera");
