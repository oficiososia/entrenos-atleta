import type { Punto } from "@/lib/geo";

import { vetoDeVia, type TagsOsm } from "./vias";

/**
 * Cose los `way` de OpenStreetMap en TRAMOS continuos.
 *
 * Un `way` no es un tramo: OSM lo parte en cada cruce y en cada cambio de
 * atributo. Medido en 3 km alrededor de Sol el 2026-08-14 sobre 14.251 ways
 * candidatos, su mediana es de **28 metros** y solo 67 (**0,47%**) llegan a los
 * 780 m que pide una serie de 3' en Z4. Sin coser, esto no sirve de nada.
 *
 * La operación se llama contracción de nodos de grado 2: si por un punto solo
 * pasan dos vías y una es continuación natural de la otra, ese punto no es un
 * cruce y las dos son el mismo tramo.
 *
 * Honestidad sobre lo que aporta: pasa de 67 a 94 tramos largos. Es necesario
 * pero no milagroso — en ciudad densa el troceado es real (cruces de verdad),
 * no un artefacto del formato.
 */

export type NodoOsm = { id: number; lat: number; lon: number };
export type WayOsm = { id: number; nodes: number[]; tags: TagsOsm };

export type TramoOsm = {
  /** `osm:w4346295+w4346296` — se puede volver a cada pieza original. */
  id: string;
  nombre: string | null;
  /** Los `way` que se cosieron, en orden. */
  wayIds: number[];
  /** Geometría del tramo, en orden de recorrido. */
  coords: Punto[];
  /** Nodos atravesados, para poder contar los obstáculos que caen encima. */
  nodos: number[];
  /** Tags del primer way: por construcción todos los cosidos comparten los que importan. */
  tags: TagsOsm;
};

/**
 * Cuándo dos vías son «la misma calle que sigue».
 *
 * Se exige que coincidan tipo, superficie y nombre. Sin esa condición se
 * coserían una acera con un carril bici en un tramo de 800 m que en el mundo
 * real no existe, y el atleta se plantaría en un sitio donde no puede correr
 * la mitad de lo prometido.
 *
 * Un valor ausente solo casa con otro ausente: si una declara `surface` y la
 * otra no, no se sabe si son iguales, y no saberlo no es que lo sean.
 */
function sonContinuacion(a: TagsOsm, b: TagsOsm): boolean {
  return (
    a.highway === b.highway &&
    (a.surface ?? null) === (b.surface ?? null) &&
    (a.name ?? null) === (b.name ?? null)
  );
}

/** Qué vías tocan cada nodo. Es el grafo, y Overpass no lo sabe dar hecho. */
export function indiceDeNodos(ways: readonly WayOsm[]): Map<number, number[]> {
  const indice = new Map<number, number[]>();
  for (const way of ways) {
    for (const nodo of way.nodes) {
      const lista = indice.get(nodo);
      if (lista) {
        // Un way que pasa dos veces por el mismo nodo (bucle) no lo convierte
        // en cruce: solo cuenta una vez por vía.
        if (!lista.includes(way.id)) lista.push(way.id);
      } else {
        indice.set(nodo, [way.id]);
      }
    }
  }
  return indice;
}

/**
 * Un nodo corta el tramo si por él pasan más de dos vías (es un cruce) o si
 * lleva encima un obstáculo: un semáforo o un paso de peatones parten la serie
 * igual de bien que una bifurcación.
 */
function esCorte(
  nodo: number,
  indice: Map<number, number[]>,
  obstaculos: ReadonlySet<number>,
): boolean {
  return (indice.get(nodo)?.length ?? 0) > 2 || obstaculos.has(nodo);
}

/**
 * Busca la vía que continúa por `nodo`, si es que hay exactamente una y encaja.
 * `null` cuando el tramo se acaba ahí.
 */
function siguiente(
  nodo: number,
  desdeWay: number,
  indice: Map<number, number[]>,
  porId: Map<number, WayOsm>,
  usados: ReadonlySet<number>,
  tags: TagsOsm,
): WayOsm | null {
  const tocan = indice.get(nodo) ?? [];
  if (tocan.length !== 2) return null;

  const otroId = tocan.find((id) => id !== desdeWay);
  if (otroId === undefined || usados.has(otroId)) return null;

  const otro = porId.get(otroId);
  if (!otro) return null;

  // Solo se cose por los EXTREMOS del vecino. Si el nodo cae en su interior,
  // el vecino sigue de largo y esto es una T, no una continuación.
  const esExtremo = otro.nodes[0] === nodo || otro.nodes.at(-1) === nodo;
  if (!esExtremo) return null;

  return sonContinuacion(tags, otro.tags) ? otro : null;
}

export function contraerTramos(
  ways: readonly WayOsm[],
  nodos: ReadonlyMap<number, NodoOsm>,
  obstaculos: ReadonlySet<number> = new Set(),
): TramoOsm[] {
  // Las vías vetadas no entran ni al grafo: si entraran, una acera podría hacer
  // de puente entre dos calles buenas y falsearía el grado de los nodos.
  const candidatos = ways.filter((w) => vetoDeVia(w.tags) === null && w.nodes.length >= 2);
  const indice = indiceDeNodos(candidatos);
  const porId = new Map(candidatos.map((w) => [w.id, w]));

  const usados = new Set<number>();
  const tramos: TramoOsm[] = [];

  for (const semilla of candidatos) {
    if (usados.has(semilla.id)) continue;

    usados.add(semilla.id);
    let cadena: WayOsm[] = [semilla];
    let secuencia = [...semilla.nodes];

    // Hacia adelante, desde el último nodo.
    for (;;) {
      const punta = secuencia.at(-1)!;
      if (esCorte(punta, indice, obstaculos)) break;

      const vecino = siguiente(punta, cadena.at(-1)!.id, indice, porId, usados, semilla.tags);
      if (!vecino) break;

      usados.add(vecino.id);
      cadena.push(vecino);
      const trozo = vecino.nodes[0] === punta ? vecino.nodes : [...vecino.nodes].reverse();
      secuencia = [...secuencia, ...trozo.slice(1)];
    }

    // Y hacia atrás, desde el primero.
    for (;;) {
      const punta = secuencia[0];
      if (esCorte(punta, indice, obstaculos)) break;

      const vecino = siguiente(punta, cadena[0].id, indice, porId, usados, semilla.tags);
      if (!vecino) break;

      usados.add(vecino.id);
      cadena = [vecino, ...cadena];
      const trozo = vecino.nodes.at(-1) === punta ? vecino.nodes : [...vecino.nodes].reverse();
      secuencia = [...trozo.slice(0, -1), ...secuencia];
    }

    const coords: Punto[] = [];
    for (const id of secuencia) {
      const n = nodos.get(id);
      if (n) coords.push({ lat: n.lat, lon: n.lon });
    }
    // Sin geometría no hay tramo que medir ni que dibujar.
    if (coords.length < 2) continue;

    tramos.push({
      id: `osm:${cadena.map((w) => `w${w.id}`).join("+")}`,
      nombre: semilla.tags.name ?? null,
      wayIds: cadena.map((w) => w.id),
      coords,
      nodos: secuencia,
      tags: semilla.tags,
    });
  }

  return tramos;
}
