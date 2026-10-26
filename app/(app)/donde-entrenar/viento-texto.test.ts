import { describe, expect, it } from "vitest";

import { PARAMETROS_VIENTO_POR_DEFECTO, type VientoEnRuta } from "@/lib/rutas/viento";

import { cardinalDe, describirViento } from "./viento-texto";

describe("cardinalDe", () => {
  it("los 8 puntos cardinales exactos", () => {
    expect(cardinalDe(0)).toBe("norte");
    expect(cardinalDe(45)).toBe("noreste");
    expect(cardinalDe(90)).toBe("este");
    expect(cardinalDe(135)).toBe("sureste");
    expect(cardinalDe(180)).toBe("sur");
    expect(cardinalDe(225)).toBe("suroeste");
    expect(cardinalDe(270)).toBe("oeste");
    expect(cardinalDe(315)).toBe("noroeste");
  });

  it("234° redondea a suroeste, el caso real de Madrid citado en viento.ts", () => {
    expect(cardinalDe(234)).toBe("suroeste");
  });

  it("envuelve alrededor de 360°: 350° cae en norte, no fuera de la tabla", () => {
    expect(cardinalDe(350)).toBe("norte");
  });

  it("negativos también normalizan", () => {
    expect(cardinalDe(-10)).toBe("norte");
  });
});

describe("describirViento", () => {
  it("sin viento: no hay nada que decir", () => {
    expect(describirViento(null, 0)).toBeNull();
  });

  it("por debajo del umbral: no hay nada que decir (regla dura del atleta)", () => {
    const flojo: VientoEnRuta = { velocidadKmh: 10, direccionGrados: 225 };
    expect(flojo.velocidadKmh).toBeLessThan(PARAMETROS_VIENTO_POR_DEFECTO.umbralVientoKmh);
    expect(describirViento(flojo, 0)).toBeNull();
  });

  it("justo en el umbral: SÍ se muestra (el corte es estrictamente por debajo)", () => {
    const enElUmbral: VientoEnRuta = {
      velocidadKmh: PARAMETROS_VIENTO_POR_DEFECTO.umbralVientoKmh,
      direccionGrados: 225,
    };
    expect(describirViento(enElUmbral, null)).not.toBeNull();
  });

  it("por encima del umbral: frase con cardinal y velocidad redondeada", () => {
    const viento: VientoEnRuta = { velocidadKmh: 18.4, direccionGrados: 225 };
    const resumen = describirViento(viento, null);
    expect(resumen).not.toBeNull();
    expect(resumen?.frase).toBe("Viento del suroeste, 18 km/h");
  });

  it("rumbo de salida de cara: explica por qué la ruta sale así", () => {
    // Viento viniendo del norte (0°); salir hacia 0° es ir derecho hacia la fuente: de cara.
    const viento: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 0 };
    const resumen = describirViento(viento, 0);
    expect(resumen?.explicacionSalida).toContain("sale de cara y vuelve a favor");
  });

  it("rumbo de salida a favor: NO se explica nada de cara/favor", () => {
    // Salir hacia 180° con viento del norte es llevarlo en la espalda: a favor.
    const viento: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 0 };
    const resumen = describirViento(viento, 180);
    expect(resumen?.explicacionSalida).toBeNull();
  });

  it("sin rumbo de salida conocido: solo la frase, sin explicación", () => {
    const viento: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 0 };
    const resumen = describirViento(viento, null);
    expect(resumen?.frase).toBeTruthy();
    expect(resumen?.explicacionSalida).toBeNull();
  });

  it("umbral configurable: un viento que hoy no se muestra, se mostraría con umbral más bajo", () => {
    const viento: VientoEnRuta = { velocidadKmh: 10, direccionGrados: 0 };
    expect(describirViento(viento, null)).toBeNull();
    expect(
      describirViento(viento, null, { ...PARAMETROS_VIENTO_POR_DEFECTO, umbralVientoKmh: 5 }),
    ).not.toBeNull();
  });
});

describe("describirViento — no promete lo que la ruta no cumple", () => {
  const viento = { velocidadKmh: 20, direccionGrados: 0 }; // del norte

  it("un rumbo casi de costado NO cuenta como salir de cara", () => {
    // 85° del viento: el atleta lo sentiría en la oreja, no en la cara.
    expect(describirViento(viento, 85)?.explicacionSalida).toBeNull();
  });

  it("pero 45° sí: es el peor caso posible con 4 rumbos, y es de cara de verdad", () => {
    expect(describirViento(viento, 45)?.explicacionSalida).not.toBeNull();
  });

  it("de frente, obviamente", () => {
    expect(describirViento(viento, 0)?.explicacionSalida).not.toBeNull();
  });

  it("a favor, jamás", () => {
    expect(describirViento(viento, 180)?.explicacionSalida).toBeNull();
  });
});
