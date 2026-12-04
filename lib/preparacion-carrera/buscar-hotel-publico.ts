/**
 * «BUSCAR» MI HOTEL DESDE LA PÁGINA PÚBLICA (1-dic-2026, la búsqueda INTERACTIVA; lo
 * que hace la acción `buscarHotelPublico` de `app/preparar/acciones.ts`, que solo pone
 * la configuración y las cabeceras). SOLO al pulsar el botón (nunca al teclear: la
 * política de Nominatim prohíbe autocompletar), con la MISMA barrera que pedir el plan:
 *   1. la barrera propia: campo trampa y hora firmada (`anti-bots.ts`);
 *   2. la IP (sin IP no se busca) y su HUELLA con un tope por ventana
 *      (`limiteDeBusquedasPorIp`): nunca la IP en claro;
 *   3. el proveedor (BotID en Vercel: la acción se llama con un POST a
 *      `/preparar/<entrenador>/<clave>`, que `proteccion-bots.tsx` protege);
 *   4. la carrera (para acotar la búsqueda a ~15 km de ella) y la búsqueda, en la fila
 *      de 1 por segundo (`hotel-del-formulario.ts`).
 * Si la barrera, la IP o el proveedor dicen que no, el error de BUSCAR
 * (`MENSAJE_BUSQUEDA_FALLIDA`), nunca el de enviar la petición.
 * Devuelve hasta cinco candidatos con el punto YA redondeado; lo escrito no se
 * registra, no se guarda y no se devuelve. Lo legal: VALIDACION-DATOS.md §13.8.
 *
 * EL MAPITA (`atenderPlanosDelHotel`, la acción `planosDelHotelPublico`): la MISMA
 * barrera (pasos 1–3, `barreraDelHotel`) antes de leer los planos de la base. Antes
 * no tenía ninguna y cada llamada costaba 4 consultas (batería del 3-dic, NX-05). Si
 * no pasa, sin mapa (el punto se elige igual).
 */
import "server-only";

import type { ComprobadorDeBots } from "./anti-bots";
import { pareceUnBot } from "./anti-bots";
import type { CandidatosDelHotel } from "./hotel/geocodificar";
import { MENSAJE_BUSQUEDA_FALLIDA } from "./formulario";
import type { PlanoParaPintar } from "./mapa/plano";
import { FORMA_DE_LA_CLAVE } from "./modelo";
import { MENSAJES_DEL_FORMULARIO, type CarreraDePedir } from "./pedir-publico";
import { huellaDeIp, ipDeLaPeticion } from "./solicitud-publica";

/** El campo de la búsqueda: viaja SOLO en el POST de «Buscar», nunca con la petición. */
export const CAMPO_BUSCAR_HOTEL = "buscar_hotel";

export const MENSAJE_DEMASIADAS_BUSQUEDAS = "Has buscado muchas veces seguidas. Espera unos minutos o pega un punto o un enlace del mapa.";

/** Lo que necesita la barrera común de «Buscar» y del mapita. */
export interface BarreraDelHotel {
  config: { secreto: string; contacto: string };
  cabeceras: Headers;
  ahoraMs: number;
  comprobador: ComprobadorDeBots;
  /** ¿Cabe otra llamada de esta huella de IP? (y la cuenta). */
  permitir: (huella: string, ahoraMs: number) => boolean;
}

export interface DependenciasDeBuscarHotel extends BarreraDelHotel {
  leerCarrera(clave: string): Promise<CarreraDePedir | null>;
  buscar(texto: string, carrera: CarreraDePedir): Promise<CandidatosDelHotel>;
}

/** Pasos 1–3: la trampa y la hora firmada de ESA clave, la IP (su huella) con su tope y el proveedor. null = pasa. */
async function barreraDelHotel(d: BarreraDelHotel, f: FormData, clave: string): Promise<"caducado" | "bot" | "demasiadas" | null> {
  // 1. La barrera propia.
  const motivo = pareceUnBot(f, d.ahoraMs, d.config.secreto, clave);
  if (motivo === "caducado") return "caducado";
  if (motivo) return "bot";

  // 2. La IP, solo su huella, con su tope.
  const ip = ipDeLaPeticion(d.cabeceras);
  if (!ip) return "bot";
  const huella = huellaDeIp(ip, d.config.secreto);
  if (!d.permitir(huella, d.ahoraMs)) return "demasiadas";

  // 3. El proveedor.
  const bots = await d.comprobador.comprobar({ ficha: null, ipHuella: huella });
  return !bots.ok || bots.fallo ? "bot" : null;
}

export async function atenderBusquedaDelHotel(d: DependenciasDeBuscarHotel, f: FormData): Promise<CandidatosDelHotel> {
  const clave = String(f.get("clave") ?? "");
  const texto = String(f.get(CAMPO_BUSCAR_HOTEL) ?? "");

  // 1–3. La barrera.
  const no = await barreraDelHotel(d, f, clave);
  if (no === "caducado") return { ok: false, error: MENSAJES_DEL_FORMULARIO.caducado! };
  if (no === "demasiadas") return { ok: false, error: MENSAJE_DEMASIADAS_BUSQUEDAS };
  if (no) return { ok: false, error: MENSAJE_BUSQUEDA_FALLIDA };

  // 4. La carrera y la búsqueda.
  const carrera = await d.leerCarrera(clave);
  if (!carrera) return { ok: false, error: MENSAJES_DEL_FORMULARIO.carrera_no_disponible! };
  return d.buscar(texto, carrera);
}

export interface DependenciasDePlanosDelHotel extends BarreraDelHotel {
  /** Los planos de la carrera visible de esa clave (de la base PROPIA); ninguno si no está. */
  leerPlanos(clave: string): Promise<PlanoParaPintar[]>;
}

/** El mapita para confirmar el punto (NX-05): la clave con forma, la barrera de «Buscar» y, si pasa, los planos. Nunca lanza por la barrera. */
export async function atenderPlanosDelHotel(d: DependenciasDePlanosDelHotel, f: FormData): Promise<PlanoParaPintar[]> {
  const clave = String(f.get("clave") ?? "");
  if (!FORMA_DE_LA_CLAVE.test(clave)) return [];
  if ((await barreraDelHotel(d, f, clave)) !== null) return [];
  return d.leerPlanos(clave);
}
