"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { MOTIVO_TOPE_SERVICIOS_EXTERNOS, permitirServicioExterno } from "@/lib/seguridad/limite-servicios-externos";
import { BUCLE_MAX_M, BUCLE_MIN_M, PERFIL } from "@/lib/rutas/bucles";
import { consultarBrouter } from "@/lib/rutas/brouter-consulta";
import {
  buscarRutasAPuertos,
  puertoPorNombre,
  puertosAlcanzables,
  rutasQueCuadran,
  type Puerto,
  type RutaAlPuerto,
} from "@/lib/rutas/puertos";
import { puertosCerca } from "@/lib/rutas/puertos-queries";

/**
 * Rutas en bici a un puerto: o el que el atleta nombra («subir la Morcuera»),
 * o los que cuadran con la distancia que pide («80 km con puerto», y también
 * debajo del círculo de «80 km en bici»). Fina a propósito: lo que piensa vive
 * en `lib/rutas/puertos.ts`, y las llamadas en `puertos-queries.ts` (Overpass)
 * y `brouter-consulta.ts`.
 *
 * La ubicación no se guarda. A Overpass le llega el centro de una casilla de
 * ~5,5 km y a BRouter la salida redondeada a 55 m.
 */
const Entrada = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  objetivoM: z.number().int().min(BUCLE_MIN_M).max(BUCLE_MAX_M.riding).nullable(),
  nombre: z.string().trim().min(1).max(80).nullable(),
  /** Cuántos puertos: 3 si es lo único que se busca, 2 si van debajo del círculo. */
  max: z.number().int().min(1).max(3),
});

export type ResultadoRutasAPuertos =
  | { estado: "ok"; rutas: RutaAlPuerto[] }
  /** No es un fallo: no hay puerto en carretera a esa distancia, o con ese nombre. */
  | { estado: "ninguno"; motivo: string }
  | { estado: "error"; motivo: string };

export async function buscarRutasAPuertosCerca(entrada: unknown): Promise<ResultadoRutasAPuertos> {
  const athlete = await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  // Tope por atleta al proxy de un servicio gratuito (auditoría 13-dic).
  if (!permitirServicioExterno("puertos", athlete.id)) return { estado: "error", motivo: MOTIVO_TOPE_SERVICIOS_EXTERNOS };
  const { lat, lon, objetivoM, nombre, max } = parseada.data;
  const origen = { lat, lon };

  const cerca = await puertosCerca(origen);
  if (cerca.estado === "error") return cerca;

  let elegidos: Puerto[];
  if (nombre) {
    const puerto = puertoPorNombre(origen, cerca.datos, nombre);
    if (!puerto) {
      return {
        estado: "ninguno",
        motivo: `No encuentro «${nombre}» entre los puertos en carretera a menos de 90 km de ti.`,
      };
    }
    elegidos = [puerto];
  } else if (objetivoM) {
    elegidos = puertosAlcanzables(origen, cerca.datos, objetivoM, max);
    if (elegidos.length === 0) {
      return {
        estado: "ninguno",
        motivo: "No hay ningún puerto en carretera que cuadre con esa distancia desde aquí.",
      };
    }
  } else {
    return { estado: "error", motivo: "Dime el puerto o la distancia de la salida." };
  }

  const r = await buscarRutasAPuertos({
    origen,
    puertos: elegidos,
    objetivoM,
    perfil: PERFIL.riding,
    consultar: consultarBrouter,
    concurrencia: 2,
  });
  if (r.estado === "error" || nombre) return r;

  // Elegidos por la distancia: lo que luego no cuadra con ella no se propone.
  const cuadran = rutasQueCuadran(r.rutas);
  return cuadran.length > 0
    ? { estado: "ok", rutas: cuadran }
    : { estado: "ninguno", motivo: "Los puertos que hay cerca no cuadran con esa distancia por carreteras tranquilas." };
}
