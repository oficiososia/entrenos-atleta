import { describe, expect, it } from "vitest";

import { CUESTA, describirBusqueda, interpretarBusqueda, LLANO } from "./interpretar-busqueda";

describe("interpretarBusqueda", () => {
  it("«6x1000 en llano»: seis de mil, llano, de umbral por defecto", () => {
    expect(interpretarBusqueda("6x1000 en llano")).toEqual({
      deporte: null,
      serie: { repeticiones: 6, metros: 1000, segundos: null, zona: "Z4", pendiente: LLANO },
      distanciaTotalM: null,
      duracionTotal: null,
      puerto: null,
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
    expect(interpretarBusqueda("rodaje de 12 km")).toEqual({
      deporte: "carrera",
      serie: null,
      distanciaTotalM: 12_000,
      duracionTotal: null,
      puerto: null,
    });
    const b = interpretarBusqueda("5x2km y 14 km en total");
    expect(b?.serie?.metros).toBe(2000);
    expect(b?.distanciaTotalM).toBe(14_000);
  });

  it("la bici se reconoce", () => {
    expect(interpretarBusqueda("60 km en bici")?.deporte).toBe("bici");
    expect(interpretarBusqueda("salida en bicicleta de 50 km")?.deporte).toBe("bici");
    expect(interpretarBusqueda("rodaje de 40 km con la gravel")?.deporte).toBe("bici");
  });

  it("lo que no tiene medida no se adivina", () => {
    expect(interpretarBusqueda("cuestas")).toBeNull();
    expect(interpretarBusqueda("quiero ir a un sitio bonito")).toBeNull();
    expect(interpretarBusqueda("")).toBeNull();
    expect(interpretarBusqueda("3x30")).toBeNull();
  });
});

describe("la bici", () => {
  it("«60 km en bici»: la ruta de 60 km, sin serie", () => {
    expect(interpretarBusqueda("60 km en bici")).toEqual({
      deporte: "bici",
      serie: null,
      distanciaTotalM: 60_000,
      duracionTotal: null,
      puerto: null,
    });
  });

  it("«salida de 2 h en bici»: se entiende la duración, no se inventa la distancia", () => {
    expect(interpretarBusqueda("salida de 2 h en bici")).toEqual({
      deporte: "bici",
      serie: null,
      distanciaTotalM: null,
      duracionTotal: { segundos: 7_200, zona: null },
      puerto: null,
    });
    expect(interpretarBusqueda("2h30 en bici")?.duracionTotal?.segundos).toBe(9_000);
    expect(interpretarBusqueda("bici 2 horas y media")?.duracionTotal?.segundos).toBe(9_000);
    expect(interpretarBusqueda("1,5 horas de bici")?.duracionTotal?.segundos).toBe(5_400);
  });

  it("con distancia, la duración es un comentario: manda la distancia", () => {
    const b = interpretarBusqueda("salida de 2 h en bici, unos 60 km");
    expect(b?.distanciaTotalM).toBe(60_000);
    expect(b?.duracionTotal).toBeNull();
  });

  it("una velocidad no es una distancia", () => {
    const b = interpretarBusqueda("2 h en bici a 30 km/h");
    expect(b?.distanciaTotalM).toBeNull();
    expect(b?.duracionTotal?.segundos).toBe(7_200);
  });

  it("«4x8' en subida en bici»: serie en minutos y en cuesta (la acción dice que no se mide)", () => {
    expect(interpretarBusqueda("4x8' en subida en bici")).toEqual({
      deporte: "bici",
      serie: { repeticiones: 4, metros: null, segundos: 480, zona: "Z4", pendiente: CUESTA },
      distanciaTotalM: null,
      duracionTotal: null,
      puerto: null,
    });
  });

  it("«4x8' en subida en bici, 50 km»: la serie no se mide, pero la ruta sí sale", () => {
    const b = interpretarBusqueda("4x8' en subida en bici, 50 km");
    expect(b?.serie?.segundos).toBe(480);
    expect(b?.distanciaTotalM).toBe(50_000);
  });

  it("«puerto de 6 km»: UNA subida de 6 km, que no es la distancia de la ruta", () => {
    expect(interpretarBusqueda("puerto de 6 km")).toEqual({
      deporte: null,
      serie: { repeticiones: 1, metros: 6_000, segundos: null, zona: "Z4", pendiente: CUESTA },
      distanciaTotalM: null,
      duracionTotal: null,
      puerto: null,
    });
  });

  it("la subida suelta lleva su pendiente y convive con la ruta", () => {
    expect(interpretarBusqueda("subida de 800 m al 6%")?.serie).toMatchObject({
      repeticiones: 1,
      metros: 800,
      pendiente: { min: 5, max: 7 },
    });
    const b = interpretarBusqueda("70 km en bici con un puerto de 8 km");
    expect(b?.serie?.metros).toBe(8_000);
    expect(b?.distanciaTotalM).toBe(70_000);
  });

  it("«6 cuestas de 400 m»: seis repeticiones aunque no haya «x»", () => {
    expect(interpretarBusqueda("6 cuestas de 400 m")?.serie).toMatchObject({
      repeticiones: 6,
      metros: 400,
      pendiente: CUESTA,
    });
  });

  it("«4x2 km en subida en bici»: la serie en km sí se puede buscar", () => {
    expect(interpretarBusqueda("4x2 km en subida en bici")?.serie).toMatchObject({
      repeticiones: 4,
      metros: 2_000,
      pendiente: CUESTA,
    });
  });
});

describe("los puertos", () => {
  it("«80 km en bici con puerto»: la salida de 80 km, con puertos que cuadren", () => {
    expect(interpretarBusqueda("80 km en bici con puerto")).toEqual({
      deporte: "bici",
      serie: null,
      distanciaTotalM: 80_000,
      duracionTotal: null,
      puerto: { nombre: null },
    });
  });

  it("«subir la Morcuera»: el puerto por su nombre, en bici aunque no lo diga, sin distancia", () => {
    expect(interpretarBusqueda("subir la Morcuera")).toEqual({
      deporte: "bici",
      serie: null,
      distanciaTotalM: null,
      duracionTotal: null,
      puerto: { nombre: "Morcuera" },
    });
  });

  it("el nombre se corta donde deja de serlo", () => {
    expect(interpretarBusqueda("puerto de Navacerrada en bici")?.puerto).toEqual({ nombre: "Navacerrada" });
    expect(interpretarBusqueda("subir el puerto de la Morcuera")?.puerto).toEqual({ nombre: "Morcuera" });
    expect(interpretarBusqueda("subir al alto del León con la bici")?.puerto).toEqual({ nombre: "León" });
    expect(interpretarBusqueda("subir Cruz Verde, unos 70 km")).toMatchObject({
      puerto: { nombre: "Cruz Verde" },
      distanciaTotalM: 70_000,
    });
  });

  it("«puerto de 6 km» sigue siendo una subida para buscar tramos, no una salida a un puerto", () => {
    expect(interpretarBusqueda("puerto de 6 km")?.puerto).toBeNull();
    expect(interpretarBusqueda("70 km en bici con un puerto de 8 km")?.puerto).toBeNull();
  });

  it("con una serie no hay puerto: «para subir el ritmo» no es un puerto llamado «ritmo»", () => {
    expect(interpretarBusqueda("6x1000 para subir el ritmo")?.puerto).toBeNull();
    expect(interpretarBusqueda("4x2 km en subida en bici, puerto")?.puerto).toBeNull();
  });

  it("a pie no hay puertos", () => {
    const b = interpretarBusqueda("rodaje de 20 km por el puerto de Canencia");
    expect(b?.deporte).toBe("carrera");
    expect(b?.puerto).toBeNull();
  });

  it("«con puerto» sin distancia ni nombre no tiene medida: no se adivina", () => {
    expect(interpretarBusqueda("en bici con puerto")).toBeNull();
    expect(interpretarBusqueda("subir cuestas")).toBeNull();
  });

  it("se describe", () => {
    expect(describirBusqueda(interpretarBusqueda("subir la Morcuera")!)).toBe("subir Morcuera");
    expect(describirBusqueda(interpretarBusqueda("80 km en bici con puerto")!)).toBe("con puerto · ruta de 80 km");
  });
});

describe("la duración en carrera", () => {
  it("la zona solo se toma si la frase la dice", () => {
    expect(interpretarBusqueda("rodaje de 1 h en Z2")?.duracionTotal).toEqual({ segundos: 3_600, zona: "Z2" });
    expect(interpretarBusqueda("rodaje de 50 min")?.duracionTotal).toEqual({ segundos: 3_000, zona: null });
  });
});

describe("describirBusqueda", () => {
  it("dice lo entendido", () => {
    expect(describirBusqueda(interpretarBusqueda("6x1000 en llano")!)).toBe("6×1 km en Z4 · llano");
    expect(describirBusqueda(interpretarBusqueda("8x3' cuesta, 10 km")!)).toBe(
      "8×3' en Z4 · cuesta del 3 al 12% · ruta de 10 km",
    );
    expect(describirBusqueda(interpretarBusqueda("puerto de 6 km")!)).toBe("subida de 6 km · del 3 al 12%");
    expect(describirBusqueda(interpretarBusqueda("salida de 2h30 en bici")!)).toBe("salida de 2 h 30 min");
    expect(describirBusqueda(interpretarBusqueda("rodaje de 1 h en Z2")!)).toBe("salida de 1 h en Z2");
  });
});
