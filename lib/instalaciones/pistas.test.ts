import { describe, expect, it } from "vitest";

import { necesitanOverpass } from "./overpass";
import { pistasCerca } from "./pistas";

const SOL = { lat: 40.4169, lon: -3.7035 };
/** Plaza del Ayuntamiento de Valencia. */
const VALENCIA = { lat: 39.4699, lon: -0.3763 };
/** Mitad del Atlántico: no hay pistas de atletismo. */
const OCEANO = { lat: 35.0, lon: -25.0 };

describe("pistasCerca", () => {
  it("encuentra pistas alrededor de Madrid", () => {
    const p = pistasCerca(SOL, 10_000);
    expect(p.length).toBeGreaterThan(3);
    expect(p.every((x) => x.tipo === "pista-atletismo")).toBe(true);
  });

  it("también en Valencia — el fichero es de toda España, no de Madrid", () => {
    expect(pistasCerca(VALENCIA, 10_000).length).toBeGreaterThan(0);
  });

  it("vienen ordenadas por cercanía y ninguna se pasa del radio", () => {
    const p = pistasCerca(SOL, 5_000);
    expect(p.map((x) => x.distanciaM)).toEqual([...p.map((x) => x.distanciaM)].sort((a, b) => a - b));
    expect(p.every((x) => x.distanciaM <= 5_000)).toBe(true);
  });

  it("en mitad del Atlántico no hay ninguna, y eso NO es un error", () => {
    expect(pistasCerca(OCEANO, 20_000)).toEqual([]);
  });

  it("deja constancia de la fuente para poder volver al objeto de OSM", () => {
    const p = pistasCerca(SOL, 20_000)[0];
    expect(p.fuentes).toHaveLength(1);
    expect(p.fuentes[0].origen).toBe("osm");
    expect(p.id).toMatch(/^osm:(way|node|relation)\/\d+$/);
  });

  it("la pista sin nombre propio hereda el del polideportivo, con su prefijo", () => {
    // 175 de 1.430 tienen nombre propio y 97 lo heredan. El resto sale con
    // `nombre: null`, que la interfaz pinta como «Sin nombre en el mapa»: la
    // pista existe, lo que no consta es cómo se llama.
    const todas = pistasCerca(SOL, 400_000);
    const heredadas = todas.filter((p) => p.nombre?.startsWith("Pista de "));
    expect(heredadas.length).toBeGreaterThan(0);
  });
});

describe("necesitanOverpass", () => {
  it("las pistas NO salen a la red: van empotradas", () => {
    expect(necesitanOverpass(["pista-atletismo"])).toEqual([]);
  });

  it("gimnasios y piscinas sí", () => {
    expect(necesitanOverpass(["gimnasio", "piscina"])).toEqual(["gimnasio", "piscina"]);
  });

  it("mezclando, solo pasa lo que hace falta preguntar", () => {
    expect(necesitanOverpass(["pista-atletismo", "piscina"])).toEqual(["piscina"]);
  });
});
