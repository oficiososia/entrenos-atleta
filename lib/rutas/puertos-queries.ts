import "server-only";

import type { Punto } from "@/lib/geo";
import { consultarOverpass, type ResultadoOverpass } from "@/lib/overpass";

import { consultaPuertosEnCarretera, parsearPuertos, type Puerto } from "./puertos";

/**
 * Los puertos en carretera alrededor del atleta, de Overpass (con el cliente
 * compartido de `lib/overpass.ts`). La parte pura está en `puertos.ts`; esto es
 * solo la llamada y su caché. Lo llama `acciones-puertos.ts`.
 *
 * LA CASILLA. No se pregunta alrededor del atleta sino del centro de una
 * casilla de 0,05° (~5,5 km), como hacen los tramos con sus zonas
 * (`osm/celdas.ts`): a Overpass no le llega dónde está nadie, y todos los de
 * la misma casilla comparten la MISMA URL y, con ella, la caché de Next.
 *
 * EL RADIO es fijo, 90 km, y sirve para todo: la salida más larga (200 km)
 * llega a puertos a ~65 km en línea recta (`KM_RUTA_POR_KM_RECTO`), y con el
 * margen y lo que se aparta el centro de la casilla, 90 los cubre. Uno fijo
 * hace que «80 km con puerto» y «subir la Morcuera» desde el mismo barrio sean
 * UNA consulta. Medido el 26-oct-2026: 1,3 s y 10 KB a 80 km de Madrid.
 *
 * Treinta días de caché: un puerto no se mueve.
 */

const CASILLA_GRADOS = 0.05;
const RADIO_M = 90_000;

export function centroDeCasilla(p: Punto): Punto {
  const a = (g: number) => Number((Math.round(g / CASILLA_GRADOS) * CASILLA_GRADOS).toFixed(4));
  return { lat: a(p.lat), lon: a(p.lon) };
}

export async function puertosCerca(origen: Punto): Promise<ResultadoOverpass<Puerto[]>> {
  const r = await consultarOverpass<Parameters<typeof parsearPuertos>[0]>(
    consultaPuertosEnCarretera(centroDeCasilla(origen), RADIO_M),
    { presupuestoMs: 20_000, intentoMs: 12_000, revalidateS: 2_592_000 },
  );
  if (r.estado === "error") return r;
  return { estado: "ok", datos: parsearPuertos(r.datos) };
}
