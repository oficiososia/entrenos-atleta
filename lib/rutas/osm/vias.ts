/**
 * Qué vía de OpenStreetMap sirve para hacer series, y cuánto.
 *
 * Los números de los comentarios salen de medir 2.947 km de vías en 5 km
 * alrededor de la Puerta del Sol (2026-08-14), no de suponer.
 */

export type TagsOsm = Record<string, string>;

/**
 * Vías que NO se pisan, pase lo que pase.
 *
 * `steps` y `corridor` no son corribles; los `*_link` son enlaces de autovía;
 * `motorway`/`trunk`/`primary`/`secondary` son donde te atropellan.
 */
const HIGHWAY_VETADOS =
  /^(motorway|trunk|primary|secondary|motorway_link|trunk_link|primary_link|secondary_link|steps|corridor|elevator|construction|proposed|raceway|bus_guideway)$/;

/**
 * Peso de cada tipo de vía. NO es una lista plana, y esa es la lección más
 * cara de la medición:
 *
 *   `cycleway` son solo 96 km de 2.947 (3%) pero aportan los tramos más largos
 *   y limpios —141 m por way, el mejor ratio después de `track`—. `footway`
 *   tiene 1.565 km (53%) y es sobre todo acera fragmentada, con un bordillo
 *   cada 50 m.
 *
 * Ordenarlos por kilómetros disponibles daría exactamente la respuesta
 * contraria a la buena.
 */
const PESO_HIGHWAY: Record<string, number> = {
  cycleway: 1.0,
  track: 0.95,
  path: 0.85,
  pedestrian: 0.7,
  living_street: 0.65,
  residential: 0.6,
  footway: 0.45,
  service: 0.3,
  unclassified: 0.3,
  tertiary: 0.2,
};

/**
 * Superficies y su peso. `paving_stones` y `sett` —adoquín— se penalizan de
 * verdad: se puede correr, pero no series a ritmo sin torcerse un tobillo.
 *
 * El 31,4% de las vías NO trae `surface`. Ese hueco se trata como desconocido
 * y se puntúa por debajo de lo conocido-bueno, nunca como si fuera malo: dar
 * por asfaltado lo que no consta inventa, y descartarlo borraría un tercio del
 * mapa.
 */
const PESO_SURFACE: Record<string, number> = {
  asphalt: 1.0,
  concrete: 0.95,
  paved: 0.9,
  compacted: 0.9,
  fine_gravel: 0.85,
  dirt: 0.7,
  ground: 0.7,
  gravel: 0.6,
  paving_stones: 0.45,
  sett: 0.25,
  cobblestone: 0.2,
};

const SUPERFICIE_VETADA = /^(sand|mud|grass|pebblestone|snow|ice|woodchips)$/;
const PESO_SURFACE_DESCONOCIDA = 0.75;

export type Veto =
  | "tipo-de-via"
  | "acera"
  | "tunel"
  | "acceso-privado"
  | "superficie"
  | "es-un-area";

/**
 * `null` = la vía sirve. Si no, dice POR QUÉ se descarta, que es lo que
 * permite depurar el filtro sobre datos reales en vez de a ciegas.
 */
export function vetoDeVia(tags: TagsOsm): Veto | null {
  const highway = tags.highway ?? "";
  if (highway === "" || HIGHWAY_VETADOS.test(highway)) return "tipo-de-via";

  // Una acera pegada a la calzada no es un tramo: es un bordillo cada 50 m,
  // coches al lado y peatones parados.
  if (tags.footway === "sidewalk" || tags.cycleway === "crossing") return "acera";

  if (tags.tunnel === "yes" || tags.covered === "yes") return "tunel";

  if (tags.access === "private" || tags.access === "no") return "acceso-privado";
  if (tags.foot === "no" && tags.bicycle === "no") return "acceso-privado";

  if (tags.surface && SUPERFICIE_VETADA.test(tags.surface)) return "superficie";

  // Las plazas son polígonos: no tienen «largo» que recorrer.
  if (tags.area === "yes") return "es-un-area";

  return null;
}

/**
 * Cuánto vale la vía, de 0 a 1, ANTES de mirar su geometría o su pendiente.
 * Es solo la mitad «qué clase de sitio es»; el largo, la llaneza y los cruces
 * los pone `metricas.ts`.
 */
export function calidadDeVia(tags: TagsOsm): number {
  if (vetoDeVia(tags) !== null) return 0;

  const base = PESO_HIGHWAY[tags.highway ?? ""] ?? 0.3;
  const superficie = tags.surface
    ? (PESO_SURFACE[tags.surface] ?? PESO_SURFACE_DESCONOCIDA)
    : PESO_SURFACE_DESCONOCIDA;

  // Alumbrado: el 48% no lo declara. Solo premia cuando consta que SÍ, y
  // penaliza flojo cuando consta que no — correr de noche sin luz es peor,
  // pero de día da igual.
  const luz = tags.lit === "yes" || tags.lit === "24/7" ? 1.05 : tags.lit === "no" ? 0.9 : 1;

  return Math.min(1, base * superficie * luz);
}

/**
 * Filtro de Overpass para traer solo lo que puede llegar a servir.
 *
 * `secondary` y para arriba ni se piden: son 50.470 ways si no se filtra nada,
 * y pedir su geometría en 5 km devolvió un 504.
 */
export const HIGHWAY_CANDIDATOS =
  "footway|path|cycleway|track|pedestrian|residential|living_street|unclassified|service";
