/**
 * destinos.ts — A DÓNDE LLEVA CADA AVISO, y cómo sabe el destino que se vino
 * de «Avisos». PURO.
 *
 * Cada aviso abre el sitio exacto: la ficha de esa sesión, el chat, tus
 * insignias, tu carrera. Las pantallas que tienen «volver» reciben
 * `?desde=avisos` para que su vuelta diga «Avisos» y traiga aquí. Es la misma
 * convención que la ficha de la sesión usa con «Hoy»
 * (`lib/detalle-sesion/enlace.ts`: `?sesion=<id>&desde=hoy`).
 *
 * `vueltaDesde(desde)` es EL sitio que traduce un `?desde=` a lo que pinta el
 * botón de volver (a dónde va y qué dice). El destino hace:
 *
 *   const vuelta = vueltaDesde(searchParams.desde) ?? laDeSiempre;
 *
 * Es el ÚNICO mapa de `?desde=` de la app. Conoce «avisos», «hoy» (el origen
 * que ya usaba la ficha de la sesión, `lib/detalle-sesion/enlace.ts`),
 * «mensajes» (la lista de conversaciones de Grupo, `lib/chat/conversaciones.ts`),
 * «grupo», «chat» (la tarjeta de una sesión citada en la conversación con el
 * entrenador), «calendario» (una actividad abierta desde la ficha del día) y
 * «semana» (una sesión abierta desde la Semana del Calendario).
 * Lo usan la ficha de la sesión, la de la actividad, los dos chats (`/coach`,
 * `/grupo/chat`) y «Preparar carrera». Un origen nuevo se añade en `VUELTAS`.
 */

/** El valor de `?desde=` que dice «vengo de Avisos». */
export const DESDE_AVISOS = "avisos";

/** La vuelta que pinta un destino abierto desde un aviso. */
export const VUELTA_A_AVISOS = { href: "/avisos", texto: "Avisos" } as const;

/** El valor de `?desde=` que dice «vengo de Hoy» (la ficha de la sesión). */
export const DESDE_HOY = "hoy";

/**
 * La vuelta a «Hoy». Su `href` es el de hoy mismo: la ficha de la sesión lo
 * cambia por el día que se miraba allí (`volverAHoy`).
 */
export const VUELTA_A_HOY = { href: "/", texto: "Hoy" } as const;

/** El valor de `?desde=` que dice «vengo de la lista Mensajes de Grupo». */
export const DESDE_MENSAJES = "mensajes";

/** La vuelta a la lista «Mensajes» (`components/chat/lista-de-conversaciones.tsx`). */
export const VUELTA_A_MENSAJES = { href: "/grupo/mensajes", texto: "Mensajes" } as const;

/** El valor de `?desde=` que dice «vengo de Grupo». */
export const DESDE_GRUPO = "grupo";

/** La vuelta a la pestaña Grupo: la de siempre del chat del grupo. */
export const VUELTA_A_GRUPO = { href: "/grupo", texto: "Grupo" } as const;

/** El valor de `?desde=` que dice «vengo del chat con el entrenador» (una sesión citada). */
export const DESDE_CHAT = "chat";

/** La vuelta al chat con el entrenador: se llama como su entrada del menú. */
export const VUELTA_A_CHAT = { href: "/coach", texto: "Chat" } as const;

/** El valor de `?desde=` que dice «vengo del Calendario» (la ficha del día, `hrefDeLaActividad`). */
export const DESDE_CALENDARIO = "calendario";

/** La vuelta al Calendario. La ficha de la actividad le pone su día (`vueltaDeLaFicha`). */
export const VUELTA_A_CALENDARIO = { href: "/calendario", texto: "Calendario" } as const;

/** El valor de `?desde=` que dice «vengo de la Semana del Calendario» (la ficha de la sesión). */
export const DESDE_SEMANA = "semana";

/** La vuelta a la Semana. La ficha de la sesión le pone la suya (`hrefSemanaDeLaAgenda`). */
export const VUELTA_A_SEMANA = { href: "/calendario?vista=semana", texto: "Calendario" } as const;

/** Lo que pinta un botón de volver: a dónde lleva y qué dice. */
export interface Vuelta {
  readonly href: string;
  readonly texto: string;
}

/** `?desde=` tal cual llega de la dirección (Next lo da suelto, repetido o no lo da). */
export type Desde = string | readonly string[] | null | undefined;

/** Cada origen conocido y su vuelta. Un origen nuevo se añade AQUÍ. */
const VUELTAS: Readonly<Record<string, Vuelta>> = {
  [DESDE_AVISOS]: VUELTA_A_AVISOS,
  [DESDE_HOY]: VUELTA_A_HOY,
  [DESDE_MENSAJES]: VUELTA_A_MENSAJES,
  [DESDE_GRUPO]: VUELTA_A_GRUPO,
  [DESDE_CHAT]: VUELTA_A_CHAT,
  [DESDE_CALENDARIO]: VUELTA_A_CALENDARIO,
  [DESDE_SEMANA]: VUELTA_A_SEMANA,
};

/**
 * La vuelta que corresponde a `?desde=`, o `null` si no dice nada conocido (el
 * destino pinta entonces la suya de siempre). Un valor repetido o inventado
 * es `null`: de la dirección no sale nunca un `href`.
 */
export function vueltaDesde(desde: Desde): Vuelta | null {
  return typeof desde === "string" && Object.hasOwn(VUELTAS, desde) ? VUELTAS[desde] : null;
}

/** ¿Se vino de Avisos? */
export function vuelveAAvisos(desde: Desde): boolean {
  return vueltaDesde(desde) === VUELTA_A_AVISOS;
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

/** El chat: solo para un comentario cuya sesión ya no está en el plan. */
export const HREF_DEL_CHAT = conOrigen("/coach");
/** La vitrina de insignias, dentro de la pestaña Grupo. */
export const HREF_DE_LAS_INSIGNIAS = "/grupo#grupo-insignias";
export const HREF_DE_LA_CARRERA = conOrigen("/preparar-carrera");
