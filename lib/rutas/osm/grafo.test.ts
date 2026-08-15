import { describe, expect, it } from "vitest";

import { contraerTramos, indiceDeNodos, type NodoOsm, type WayOsm } from "./grafo";
import type { TagsOsm } from "./vias";

/** Nodos en fila hacia el este, uno cada ~0,001° (~85 m en Madrid). */
const NODOS = new Map<number, NodoOsm>(
  Array.from({ length: 10 }, (_, i): [number, NodoOsm] => [
    i + 1,
    { id: i + 1, lat: 40.4169, lon: -3.7035 + i * 0.001 },
  ]),
);

const CALLE: TagsOsm = { highway: "residential", surface: "asphalt", name: "Calle Larga" };

function way(id: number, nodes: number[], tags: TagsOsm = CALLE): WayOsm {
  return { id, nodes, tags };
}

describe("indiceDeNodos", () => {
  it("dice qué vías tocan cada nodo", () => {
    const i = indiceDeNodos([way(1, [1, 2, 3]), way(2, [3, 4])]);
    expect(i.get(2)).toEqual([1]);
    expect(i.get(3)).toEqual([1, 2]);
  });

  it("una vía que pasa dos veces por un nodo no lo convierte en cruce", () => {
    // Un bucle cerrado: el nodo 1 aparece al principio y al final del MISMO way.
    expect(indiceDeNodos([way(1, [1, 2, 3, 1])]).get(1)).toEqual([1]);
  });
});

describe("contraerTramos — lo que une", () => {
  it("dos vías iguales que se tocan son UN tramo", () => {
    const t = contraerTramos([way(1, [1, 2, 3]), way(2, [3, 4, 5])], NODOS);

    expect(t).toHaveLength(1);
    expect(t[0].nodos).toEqual([1, 2, 3, 4, 5]);
    expect(t[0].wayIds).toEqual([1, 2]);
    expect(t[0].id).toBe("osm:w1+w2");
  });

  it("cose también hacia atrás, no solo hacia delante", () => {
    // La semilla es la del medio: hay que crecer por los dos lados.
    const t = contraerTramos([way(2, [3, 4, 5]), way(1, [1, 2, 3]), way(3, [5, 6])], NODOS);

    expect(t).toHaveLength(1);
    expect(t[0].nodos).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("da la vuelta al vecino cuando viene dibujado al revés", () => {
    // El way 2 TERMINA en el nodo 3, donde el way 1 empieza a continuar.
    const t = contraerTramos([way(1, [1, 2, 3]), way(2, [5, 4, 3])], NODOS);

    expect(t).toHaveLength(1);
    expect(t[0].nodos).toEqual([1, 2, 3, 4, 5]);
  });

  it("la geometría sale en orden de recorrido", () => {
    const t = contraerTramos([way(1, [1, 2, 3]), way(2, [3, 4, 5])], NODOS);
    const lons = t[0].coords.map((c) => c.lon);

    expect(lons).toEqual([...lons].sort((a, b) => a - b));
    expect(t[0].coords).toHaveLength(5);
  });
});

describe("contraerTramos — lo que NO une, y por qué", () => {
  it("un cruce de tres vías corta el tramo", () => {
    const t = contraerTramos(
      [way(1, [1, 2, 3]), way(2, [3, 4, 5]), way(3, [3, 8])],
      NODOS,
    );

    // Tres tramos sueltos: por el nodo 3 pasan tres calles, es un cruce de verdad.
    expect(t).toHaveLength(3);
  });

  it("un semáforo encima del empalme corta igual que una bifurcación", () => {
    const t = contraerTramos([way(1, [1, 2, 3]), way(2, [3, 4, 5])], NODOS, new Set([3]));
    expect(t).toHaveLength(2);
  });

  it("no cose una acera con una calle: no son la misma vía", () => {
    const t = contraerTramos(
      [way(1, [1, 2, 3]), way(2, [3, 4, 5], { highway: "footway", surface: "asphalt" })],
      NODOS,
    );
    expect(t).toHaveLength(2);
  });

  it("no cose asfalto con adoquín aunque sean la misma calle", () => {
    const t = contraerTramos(
      [way(1, [1, 2, 3]), way(2, [3, 4, 5], { ...CALLE, surface: "sett" })],
      NODOS,
    );
    // Prometer 800 m de asfalto y que la mitad sea adoquín es mentir.
    expect(t).toHaveLength(2);
  });

  it("«no consta» no es lo mismo que «igual»", () => {
    const sinSurface: TagsOsm = { highway: "residential", name: "Calle Larga" };
    const t = contraerTramos([way(1, [1, 2, 3]), way(2, [3, 4, 5], sinSurface)], NODOS);
    expect(t).toHaveLength(2);
  });

  it("una T no se cose: el nodo cae en el INTERIOR del vecino", () => {
    // El way 2 pasa de largo por el nodo 3; el way 1 muere ahí.
    const t = contraerTramos([way(1, [1, 2, 3]), way(2, [7, 3, 9])], NODOS);
    expect(t).toHaveLength(2);
  });
});

describe("contraerTramos — lo que ni entra", () => {
  it("las vías vetadas no llegan al grafo", () => {
    const t = contraerTramos(
      [
        way(1, [1, 2, 3]),
        way(2, [3, 4, 5], { highway: "motorway" }),
        way(3, [5, 6], { highway: "steps" }),
      ],
      NODOS,
    );

    expect(t).toHaveLength(1);
    expect(t[0].wayIds).toEqual([1]);
  });

  it("una autovía en medio NO hace de puente entre dos calles buenas", () => {
    // Si entrara al grafo, el nodo 3 tendría grado 2 y cosería 1 con la autovía.
    const t = contraerTramos(
      [way(1, [1, 2, 3]), way(2, [3, 4], { highway: "trunk" }), way(3, [4, 5])],
      NODOS,
    );

    expect(t).toHaveLength(2);
    expect(t.every((x) => x.wayIds.length === 1)).toBe(true);
  });

  it("sin geometría conocida no hay tramo", () => {
    expect(contraerTramos([way(1, [900, 901])], NODOS)).toHaveLength(0);
  });
});
