/**
 * «MI HOTEL» DESDE EL FORMULARIO PÚBLICO, en el servidor (INTERACTIVO desde el 1-dic):
 *   · `buscarCandidatosDelFormulario`: los candidatos de lo escrito
 *     (`hotel/geocodificar.ts` → `buscarCandidatos`, espejo del entrenador) con UNA
 *     búsqueda por segundo como mucho en esta instancia (`conUnaPorSegundo`), lo que
 *     pide la política de Nominatim (operations.osmfoundation.org/policies/nominatim),
 *     y sin colas de más de 10 s (`filaLlena`, NX-06).
 *     Un punto o un enlace de mapa escrito no espera: no pregunta a nadie. Lo escrito
 *     no se registra;
 *   · `planosDelHotelDeLaCarrera`: el mapita para confirmar y ajustar, de la base
 *     PROPIA de la carrera (`mapa_base`, solo SELECT con el cliente de quien llama):
 *     sin teselas de terceros;
 *   · `limiteDeBusquedasPorIp`: cuántas veces puede buscar una misma IP (su HUELLA,
 *     nunca la IP) en una ventana, en la memoria de esta instancia.
 * Lo usan `buscar-hotel-publico.ts` y las acciones de `app/preparar/acciones.ts`, solo
 * con `HOTEL_EN_EL_FORMULARIO_PUBLICO` encendido (y la muestra local).
 */
import "server-only";

import type { ClienteDelCatalogo } from "./catalogo-queries";
import { buscarCandidatos, conUnaPorSegundo, filaLlena, MENSAJE_DE_FILA_LLENA, type CandidatosDelHotel } from "./hotel/geocodificar";
import { planosParaElHotel } from "./hotel/mapa-del-hotel";
import { leerPuntoEscrito } from "./hotel/respuesta";
import { leerLoDelMapa } from "./mapa/mapa-base-queries";
import type { PlanoParaPintar } from "./mapa/plano";
import type { EntradaDelCatalogo } from "./modelo";
import type { CarreraDePedir } from "./pedir-publico";

const FILA = { siguiente: 0 };

/** `fila` y `pedir` solo cambian en las pruebas. Con la fila llena (NX-06), «prueba en unos segundos» sin buscar. */
export function buscarCandidatosDelFormulario(texto: string, carrera: CarreraDePedir, fila = FILA, pedir: typeof fetch = fetch): Promise<CandidatosDelHotel> {
  if (leerPuntoEscrito(texto)) return buscarCandidatos(texto, carrera, pedir);
  if (filaLlena(fila)) return Promise.resolve({ ok: false, error: MENSAJE_DE_FILA_LLENA });
  return conUnaPorSegundo(() => buscarCandidatos(texto, carrera, pedir), fila);
}

/** Los planos para situar el hotel en ESTA carrera (del más cerca al más lejos); ninguno sin base o con un fallo. */
export async function planosDelHotelDeLaCarrera(cliente: ClienteDelCatalogo, e: Pick<EntradaDelCatalogo, "clave" | "edicion" | "deporte" | "logistica">): Promise<PlanoParaPintar[]> {
  try {
    const r = await leerLoDelMapa(cliente, e.clave, e.edicion);
    if (r.error || !r.mapaBase) return [];
    return planosParaElHotel({ extra: r.extra, mapaBase: r.mapaBase, triatlon: e.deporte === "triathlon", logistica: e.logistica });
  } catch {
    return [];
  }
}

/** Búsquedas por huella de IP en la ventana (una persona prueba dos o tres formas de escribirlo). */
export const BUSQUEDAS_POR_IP = 10;
export const VENTANA_DE_BUSQUEDAS_MS = 10 * 60_000;
/** Huellas que se recuerdan como mucho (las más viejas se olvidan antes). */
const HUELLAS_MAXIMAS = 5_000;

/**
 * El tope de búsquedas por huella de IP, en memoria (por instancia: en Vercel cada
 * instancia lleva el suyo; lo que pase de aquí lo para BotID y la fila de 1/s).
 * `permitir` cuenta la búsqueda si cabe.
 */
export function limiteDeBusquedasPorIp(maximo = BUSQUEDAS_POR_IP, ventanaMs = VENTANA_DE_BUSQUEDAS_MS) {
  const vistas = new Map<string, number[]>();
  return {
    permitir(huella: string, ahoraMs: number): boolean {
      const recientes = (vistas.get(huella) ?? []).filter((t) => ahoraMs - t < ventanaMs);
      if (recientes.length >= maximo) {
        vistas.set(huella, recientes);
        return false;
      }
      recientes.push(ahoraMs);
      vistas.delete(huella);
      vistas.set(huella, recientes);
      if (vistas.size > HUELLAS_MAXIMAS) vistas.delete(vistas.keys().next().value!);
      return true;
    },
  };
}
