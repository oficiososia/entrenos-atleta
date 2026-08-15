import type { Punto } from "@/lib/geo";

import type { NodoOsm, WayOsm } from "./grafo";
import { HIGHWAY_CANDIDATOS } from "./vias";

/**
 * Trae de Overpass la red viaria alrededor del atleta, con su geometría y los
 * obstáculos que la parten.
 */

const ENDPOINT = "https://overpass-api.de/api/interpreter";
const TIMEOUT_S = 90;

/**
 * Radio por defecto: 3 km.
 *
 * No es una preferencia, es lo que cabe. Medido el 2026-08-14: a 3 km con este
 * filtro la respuesta son 8,6 MB en 6,2 s; a 5 km sube a 24,5 MB y 16,6 s, y
 * **sin filtrar por tipo de vía, 5 km devolvió un 504**. Tres kilómetros a pie
 * son ya media hora de trote hasta el punto de salida: de sobra.
 */
export const RADIO_POR_DEFECTO_M = 3_000;

/** Igual que en el resto: a un tercero no se le manda el portal de casa. */
const REJILLA_GRADOS = 0.001;
const MARGEN_REJILLA_M = 160;

const aRejilla = (g: number) => Math.round(g / REJILLA_GRADOS) * REJILLA_GRADOS;

/**
 * Nodos que parten un tramo. Los cruces de peatones son con diferencia los más
 * numerosos —4.660 de los 8.135 obstáculos que hay en 3 km de Madrid—, y son
 * exactamente lo que rompe una serie: te paras a mirar si viene un coche.
 */
const OBSTACULOS = "traffic_signals|crossing|stop|give_way|mini_roundabout";

/**
 * `out body` + `>` + `out skel qt`, y NO `out geom`.
 *
 * Parece al revés y está medido: `out geom` pesa 9,5 MB y tarda 14,9 s;
 * este pesa 8,6 MB y tarda 6,2 s — más pequeño Y 2,4× más rápido. El motivo es
 * que `out geom` repite las coordenadas dentro de cada way (77.725 referencias
 * sobre 55.312 nodos únicos), mientras que así los nodos van una sola vez.
 *
 * Y sobre todo: `out geom` NO da los IDs de nodo, que son justo lo que hace
 * falta para saber qué vías comparten un punto. Sin ellos no hay grafo, y sin
 * grafo no se pueden coser los tramos.
 */
export function construirConsultaTramos(centro: Punto, radioM: number): string {
  const lat = aRejilla(centro.lat).toFixed(3);
  const lon = aRejilla(centro.lon).toFixed(3);
  const r = radioM + MARGEN_REJILLA_M;

  return `[out:json][timeout:${TIMEOUT_S}];
way(around:${r},${lat},${lon})["highway"~"^(${HIGHWAY_CANDIDATOS})$"]->.vias;
.vias out body;
node(w.vias)->.n;
.n out skel qt;
node.n["highway"~"^(${OBSTACULOS})$"];
out ids;
node.n["barrier"];
out ids;`;
}

type ElementoCrudo = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string>;
};

export type RedViaria = {
  ways: WayOsm[];
  nodos: Map<number, NodoOsm>;
  obstaculos: Set<number>;
};

/**
 * Los obstáculos se distinguen por AUSENCIA de coordenada: salen de un
 * `out ids`, así que vienen sin `lat`. El mismo nodo aparece dos veces —una
 * con geometría y otra solo con su id— y esa segunda aparición es la que lo
 * marca. No es un truco: es lo que permite pedir las dos cosas en UNA consulta
 * en vez de dos.
 */
export function parsearRedViaria(datos: { elements?: ElementoCrudo[] }): RedViaria {
  const ways: WayOsm[] = [];
  const nodos = new Map<number, NodoOsm>();
  const obstaculos = new Set<number>();

  for (const el of datos.elements ?? []) {
    if (el.type === "way" && el.nodes) {
      ways.push({ id: el.id, nodes: el.nodes, tags: el.tags ?? {} });
      continue;
    }
    if (el.type !== "node") continue;

    if (typeof el.lat === "number" && typeof el.lon === "number") {
      nodos.set(el.id, { id: el.id, lat: el.lat, lon: el.lon });
    } else {
      obstaculos.add(el.id);
    }
  }

  return { ways, nodos, obstaculos };
}

export type ResultadoRed =
  | { estado: "ok"; red: RedViaria }
  | { estado: "error"; motivo: string };

export async function traerRedViaria(
  centro: Punto,
  radioM: number = RADIO_POR_DEFECTO_M,
): Promise<ResultadoRed> {
  const consulta = construirConsultaTramos(centro, radioM);

  let respuesta: Response;
  try {
    respuesta = await fetch(`${ENDPOINT}?data=${encodeURIComponent(consulta)}`, {
      headers: {
        // Sin esto Overpass responde 406. Costó una vuelta de depuración.
        "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)",
      },
      signal: AbortSignal.timeout(TIMEOUT_S * 1000),
      // El callejero no cambia de un día para otro, y la casilla de la rejilla
      // hace que todo el barrio comparta esta respuesta de 8 MB.
      next: { revalidate: 604_800 },
    });
  } catch (error) {
    return {
      estado: "error",
      motivo:
        error instanceof Error && error.name === "TimeoutError"
          ? "El mapa ha tardado demasiado en responder. Prueba en un minuto."
          : "No se ha podido contactar con el servicio de mapas.",
    };
  }

  if (!respuesta.ok) {
    return {
      estado: "error",
      motivo:
        respuesta.status === 429
          ? "El servicio de mapas está saturado ahora mismo. Prueba en un minuto."
          : `El servicio de mapas ha respondido ${respuesta.status}.`,
    };
  }

  try {
    return { estado: "ok", red: parsearRedViaria(await respuesta.json()) };
  } catch {
    return { estado: "error", motivo: "El servicio de mapas ha devuelto algo ilegible." };
  }
}
