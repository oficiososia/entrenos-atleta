import { describe, expect, it } from "vitest";

import {
  componenteEnContraKmh,
  puntuarRumboPorViento,
  PARAMETROS_VIENTO_POR_DEFECTO,
  type VientoEnRuta,
} from "./viento";

const RUMBOS = [0, 90, 180, 270] as const;

describe("componenteEnContraKmh", () => {
  it("de cara al 100%: salir hacia de donde viene el viento", () => {
    const viento: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 90 };
    expect(componenteEnContraKmh(90, viento)).toBeCloseTo(20, 6);
  });

  it("a favor al 100%: salir en la dirección opuesta", () => {
    const viento: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 90 };
    expect(componenteEnContraKmh(270, viento)).toBeCloseTo(-20, 6);
  });

  it("de costado: componente frontal nula", () => {
    const viento: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 90 };
    expect(componenteEnContraKmh(0, viento)).toBeCloseTo(0, 6);
    expect(componenteEnContraKmh(180, viento)).toBeCloseTo(0, 6);
  });

  it("caso Madrid: 6,7 km/h desde 234° — el mejor de los 4 rumbos captura el 81%", () => {
    // Viento real de Madrid medido el 2026-08-14 (ver docstring de bucles.ts).
    const viento: VientoEnRuta = { velocidadKmh: 6.7, direccionGrados: 234 };

    const porRumbo = RUMBOS.map((rumbo) => componenteEnContraKmh(rumbo, viento));
    const mejor = Math.max(...porRumbo);

    // 270° es el rumbo más cercano a 234° (36° de diferencia) de los cuatro.
    expect(RUMBOS[porRumbo.indexOf(mejor)]).toBe(270);
    // cos(36°) ≈ 0,809 → el mejor de los 4 capta ~81% del rumbo ideal.
    expect(mejor / viento.velocidadKmh).toBeCloseTo(0.809, 2);
  });
});

describe("puntuarRumboPorViento", () => {
  it("los 4 rumbos con un viento conocido: de cara primero, a favor último", () => {
    // Viento fuerte y por encima del umbral, viniendo del norte.
    const viento: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 0 };

    const puntuados = RUMBOS.map((rumbo) => ({
      rumbo,
      puntos: puntuarRumboPorViento(rumbo, viento),
    })).sort((a, b) => b.puntos - a.puntos);

    // 0° sale derecho hacia de donde viene el viento: el mejor, con diferencia.
    expect(puntuados[0].rumbo).toBe(0);
    // 180° sale con el viento en la espalda todo el tramo: el peor.
    expect(puntuados[3].rumbo).toBe(180);
    // 90° y 270° son viento de costado puro: empatan entre sí...
    const costados = new Set([puntuados[1].rumbo, puntuados[2].rumbo]);
    expect(costados).toEqual(new Set([90, 270]));
    // ...y quedan estrictamente entre el de cara y el de espaldas.
    expect(puntuados[1].puntos).toBeLessThan(puntuados[0].puntos);
    expect(puntuados[1].puntos).toBeGreaterThan(puntuados[3].puntos);
  });

  it("viento perfectamente lateral: NO sale gratis (no puntúa igual que sin viento)", () => {
    const lateral: VientoEnRuta = { velocidadKmh: 20, direccionGrados: 90 };
    // Rumbo 0 es perpendicular a un viento que viene de 90°: componente
    // frontal nula, pero el aire relativo (v_aire) sigue siendo mayor que la
    // velocidad de referencia, así que el coste NO puede ser 0.
    expect(componenteEnContraKmh(0, lateral)).toBeCloseTo(0, 6);
    expect(puntuarRumboPorViento(0, lateral)).toBeGreaterThan(0);
  });

  it("viento por debajo del umbral: no corrige ningún rumbo (no cambia el orden)", () => {
    const flojo: VientoEnRuta = { velocidadKmh: 5, direccionGrados: 0 };
    expect(flojo.velocidadKmh).toBeLessThan(PARAMETROS_VIENTO_POR_DEFECTO.umbralVientoKmh);

    for (const rumbo of RUMBOS) {
      expect(puntuarRumboPorViento(rumbo, flojo)).toBe(0);
    }
  });

  it("el umbral es el parámetro configurable, no una constante fija", () => {
    const flojoParaElDefecto: VientoEnRuta = { velocidadKmh: 10, direccionGrados: 0 };
    expect(puntuarRumboPorViento(0, flojoParaElDefecto)).toBe(0);

    // Con un umbral más bajo, el mismo viento SÍ se corrige.
    const puntos = puntuarRumboPorViento(0, flojoParaElDefecto, {
      ...PARAMETROS_VIENTO_POR_DEFECTO,
      umbralVientoKmh: 5,
    });
    expect(puntos).toBeGreaterThan(0);
  });

  it("caso Madrid (6,7 km/h) queda por debajo del umbral por defecto: sin corrección", () => {
    const viento: VientoEnRuta = { velocidadKmh: 6.7, direccionGrados: 234 };
    for (const rumbo of RUMBOS) {
      expect(puntuarRumboPorViento(rumbo, viento)).toBe(0);
    }
  });
});
