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
 */
import "server-only";

import type { ComprobadorDeBots } from "./anti-bots";
import { pareceUnBot } from "./anti-bots";
import type { CandidatosDelHotel } from "./hotel/geocodificar";
import { MENSAJE_BUSQUEDA_FALLIDA } from "./formulario";
import { MENSAJES_DEL_FORMULARIO, type CarreraDePedir } from "./pedir-publico";
import { huellaDeIp, ipDeLaPeticion } from "./solicitud-publica";

/** El campo de la búsqueda: viaja SOLO en el POST de «Buscar», nunca con la petición. */
export const CAMPO_BUSCAR_HOTEL = "buscar_hotel";

export const MENSAJE_DEMASIADAS_BUSQUEDAS = "Has buscado muchas veces seguidas. Espera unos minutos o pega un punto o un enlace del mapa.";

export interface DependenciasDeBuscarHotel {
  config: { secreto: string; contacto: string };
  cabeceras: Headers;
  ahoraMs: number;
  comprobador: ComprobadorDeBots;
  /** ¿Cabe otra búsqueda de esta huella de IP? (y la cuenta). */
  permitir: (huella: string, ahoraMs: number) => boolean;
  leerCarrera(clave: string): Promise<CarreraDePedir | null>;
  buscar(texto: string, carrera: CarreraDePedir): Promise<CandidatosDelHotel>;
}

export async function atenderBusquedaDelHotel(d: DependenciasDeBuscarHotel, f: FormData): Promise<CandidatosDelHotel> {
  const clave = String(f.get("clave") ?? "");
  const texto = String(f.get(CAMPO_BUSCAR_HOTEL) ?? "");

  // 1. La barrera propia.
  const motivo = pareceUnBot(f, d.ahoraMs, d.config.secreto, clave);
  if (motivo === "caducado") return { ok: false, error: MENSAJES_DEL_FORMULARIO.caducado! };
  if (motivo) return { ok: false, error: MENSAJE_BUSQUEDA_FALLIDA };

  // 2. La IP, solo su huella, con su tope.
  const ip = ipDeLaPeticion(d.cabeceras);
  if (!ip) return { ok: false, error: MENSAJE_BUSQUEDA_FALLIDA };
  const huella = huellaDeIp(ip, d.config.secreto);
  if (!d.permitir(huella, d.ahoraMs)) return { ok: false, error: MENSAJE_DEMASIADAS_BUSQUEDAS };

  // 3. El proveedor.
  const bots = await d.comprobador.comprobar({ ficha: null, ipHuella: huella });
  if (!bots.ok || bots.fallo) return { ok: false, error: MENSAJE_BUSQUEDA_FALLIDA };

  // 4. La carrera y la búsqueda.
  const carrera = await d.leerCarrera(clave);
  if (!carrera) return { ok: false, error: MENSAJES_DEL_FORMULARIO.carrera_no_disponible! };
  return d.buscar(texto, carrera);
}
