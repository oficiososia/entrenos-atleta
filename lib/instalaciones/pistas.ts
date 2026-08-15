import { distanciaHaversineM, type Punto } from "@/lib/geo";

import type { Instalacion } from "./tipos";
import pistasEspana from "./__fixtures__/pistas-atletismo-espana.json";

/**
 * Las pistas de atletismo de TODA España, empotradas.
 *
 * No salen de Overpass en vivo como los gimnasios y las piscinas, y hay dos
 * razones para tratarlas distinto:
 *
 *  1. **Caben.** Son 1.430 en todo el país (una consulta de 11 s que se hizo
 *     una vez), 205 KB. Los gimnasios son 3.329 y las piscinas 417.093: esos
 *     no caben y hay que preguntarlos por zona.
 *  2. **La instancia pública de Overpass da DOS consultas concurrentes por IP**
 *     y Vercel usa IPs compartidas. Cada tipo que se pueda servir sin salir a
 *     la red es una lotería menos. Pedir solo pistas ahora no hace ni una
 *     llamada: se resuelve en memoria.
 *
 * Y no cambian: una pista de atletismo se construye una vez cada treinta años.
 * Refrescar el fichero una vez al año sobra.
 *
 * Datos de OpenStreetMap bajo ODbL — la atribución es obligatoria y ya está en
 * la pantalla.
 */

type PistaEmpotrada = {
  id: string;
  lat: number;
  lon: number;
  nombre: string | null;
  /** Polideportivo que la contiene, cuando la pista no tiene nombre propio. */
  centro: string | null;
  superficie: string | null;
  calles: number | null;
  acceso: Instalacion["acceso"];
};

const PISTAS = pistasEspana as PistaEmpotrada[];

/** Cuándo se descargó el fichero. Va en la procedencia de cada resultado. */
const LEIDO_EN = "2026-08-14T00:00:00.000Z";

/**
 * De las 1.430, solo 175 tienen nombre propio en OSM y otras 97 lo heredan del
 * polideportivo que las contiene: 272 identificables, un 19%.
 *
 * El 81% restante sale como «Pista de atletismo» a secas, y eso es lo honesto:
 * la pista existe y está a esa distancia; lo que no consta es cómo se llama.
 * Inventarle un nombre a partir de la calle más cercana sería peor.
 */
function nombreDe(pista: PistaEmpotrada): string | null {
  if (pista.nombre) return pista.nombre;
  return pista.centro ? `Pista de ${pista.centro}` : null;
}

export function pistasCerca(origen: Punto, radioM: number): Instalacion[] {
  const cerca: Instalacion[] = [];

  // 1.430 haversines son microsegundos: no hace falta índice espacial. Si esto
  // creciera a toda la red viaria, eso YA no valdría y tocaría PostGIS.
  for (const pista of PISTAS) {
    const distanciaM = distanciaHaversineM(origen, pista);
    if (distanciaM > radioM) continue;

    cerca.push({
      id: `osm:${pista.id}`,
      tipo: "pista-atletismo",
      nombre: nombreDe(pista),
      lat: pista.lat,
      lon: pista.lon,
      distanciaM,
      acceso: pista.acceso,
      web: null,
      telefono: null,
      horario: null,
      vasos: [],
      superficie: pista.superficie,
      calles: pista.calles,
      fuentes: [{ origen: "osm", ref: pista.id, leidoEn: LEIDO_EN }],
    });
  }

  return cerca.sort((a, b) => a.distanciaM - b.distanciaM);
}
