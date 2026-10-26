import { describe, expect, it } from "vitest";

import { CUESTA, describirBusqueda, interpretarBusqueda, LLANO } from "./interpretar-busqueda";

describe("interpretarBusqueda", () => {
  it("«6x1000 en llano»: seis de mil, llano, de umbral por defecto", () => {
    expect(interpretarBusqueda("6x1000 en llano")).toEqual({
      deporte: null,
      serie: { repeticiones: 6, metros: 1000, segundos: null, zona: "Z4", pendiente: LLANO },
      distanciaTotalM: null,
    });
  });

  it("minutos con comilla y con segundos", () => {
    expect(interpretarBusqueda("8x3' en cuesta")?.serie).toMatchObject({ segundos: 180, metros: null, pendiente: CUESTA });
    expect(interpretarBusqueda(`4x5'30" Z5`)?.serie).toMatchObject({ segundos: 330, zona: "Z5" });
    expect(interpretarBusqueda("6 x 4 min")?.serie?.segundos).toBe(240);
  });

  it("kilómetros con y sin unidad", () => {
    expect(interpretarBusqueda("5x2km")?.serie?.metros).toBe(2000);
    expect(interpretarBusqueda("5x2")?.serie?.metros).toBe(2000);
    expect(interpretarBusqueda("10×400")?.serie?.metros).toBe(400);
  });

  it("la pendiente explícita manda sobre «cuesta»", () => {
    expect(interpretarBusqueda("10x400 cuesta al 4-6%")?.serie?.pendiente).toEqual({ min: 4, max: 6 });
    expect(interpretarBusqueda("10x300 al 8%")?.serie?.pendiente).toEqual({ min: 7, max: 9 });
  });

  it("la distancia total es la que no es de la serie", () => {
    expect(interpretarBusqueda("rodaje de 12 km")).toEqual({ deporte: "carrera", serie: null, distanciaTotalM: 12_000 });
    const b = interpretarBusqueda("5x2km y 14 km en total");
    expect(b?.serie?.metros).toBe(2000);
    expect(b?.distanciaTotalM).toBe(14_000);
  });

  it("la bici se reconoce", () => {
    expect(interpretarBusqueda("60 km en bici")?.deporte).toBe("bici");
  });

  it("lo que no tiene medida no se adivina", () => {
    expect(interpretarBusqueda("cuestas")).toBeNull();
    expect(interpretarBusqueda("quiero ir a un sitio bonito")).toBeNull();
    expect(interpretarBusqueda("")).toBeNull();
    expect(interpretarBusqueda("3x30")).toBeNull();
  });
});

describe("describirBusqueda", () => {
  it("dice lo entendido", () => {
    expect(describirBusqueda(interpretarBusqueda("6x1000 en llano")!)).toBe("6×1 km en Z4 · llano");
    expect(describirBusqueda(interpretarBusqueda("8x3' cuesta, 10 km")!)).toBe(
      "8×3' en Z4 · cuesta del 3 al 12% · ruta de 10 km",
    );
  });
});
