import { describe, expect, it } from "vitest";

import {
  FRACCION_UMBRAL,
  RECORRIDO_RAPIDO,
  TOPE_SIN_ACCION,
  UMBRAL_MINIMO,
  VELOCIDAD_RAPIDA,
  accionDe,
  decidirAlSoltar,
  pasaElUmbral,
  progresoDe,
  seguirLaTarjeta,
  umbralDe,
  velocidadLateral,
} from "./deslizar-la-sesion";

const LAS_DOS = { hecho: true, saltar: true };
const ANCHO = 358; // la tarjeta del día a 390 px de pantalla

describe("deslizar la sesión", () => {
  it("a la derecha marca hecho; a la izquierda, salta", () => {
    expect(accionDe(40)).toBe("hecho");
    expect(accionDe(-40)).toBe("saltar");
  });

  it("el umbral es una fracción del ancho, con suelo", () => {
    expect(umbralDe(ANCHO)).toBeCloseTo(ANCHO * FRACCION_UMBRAL);
    expect(umbralDe(150)).toBe(UMBRAL_MINIMO);
    expect(pasaElUmbral(umbralDe(ANCHO) - 1, ANCHO)).toBe(false);
    expect(pasaElUmbral(-umbralDe(ANCHO), ANCHO)).toBe(true);
  });

  it("el progreso va de 0 a 1 y se queda en 1", () => {
    expect(progresoDe(0, ANCHO)).toBe(0);
    expect(progresoDe(umbralDe(ANCHO) / 2, ANCHO)).toBeCloseTo(0.5);
    expect(progresoDe(-900, ANCHO)).toBe(1);
  });

  it("la tarjeta va pegada al dedo hasta el umbral y luego se frena", () => {
    const u = umbralDe(ANCHO);
    expect(seguirLaTarjeta(0, ANCHO, LAS_DOS)).toBe(0);
    expect(seguirLaTarjeta(50, ANCHO, LAS_DOS)).toBe(50);
    expect(seguirLaTarjeta(-u, ANCHO, LAS_DOS)).toBeCloseTo(-u);
    expect(seguirLaTarjeta(u + 40, ANCHO, LAS_DOS)).toBeCloseTo(u + 20);
  });

  it("hacia un lado sin acción apenas se mueve", () => {
    const sinSaltar = { hecho: true, saltar: false };
    expect(Math.abs(seguirLaTarjeta(-300, ANCHO, sinSaltar))).toBeLessThan(TOPE_SIN_ACCION);
    expect(decidirAlSoltar({ dx: -300, dy: 0, ancho: ANCHO, velocidad: -2, permitidas: sinSaltar })).toBeNull();
  });

  it("confirma por recorrido, más de lado que en vertical", () => {
    const u = umbralDe(ANCHO);
    const soltar = (dx: number, dy = 0) =>
      decidirAlSoltar({ dx, dy, ancho: ANCHO, velocidad: 0, permitidas: LAS_DOS });
    expect(soltar(u)).toBe("hecho");
    expect(soltar(-u - 10, 20)).toBe("saltar");
    expect(soltar(u - 1)).toBeNull();
    expect(soltar(u, u)).toBeNull();
    expect(soltar(0)).toBeNull();
  });

  it("un gesto rápido confirma antes del umbral, pero no uno mínimo ni uno a la contra", () => {
    const soltar = (dx: number, velocidad: number) =>
      decidirAlSoltar({ dx, dy: 0, ancho: ANCHO, velocidad, permitidas: LAS_DOS });
    expect(soltar(RECORRIDO_RAPIDO, VELOCIDAD_RAPIDA)).toBe("hecho");
    expect(soltar(-RECORRIDO_RAPIDO, -VELOCIDAD_RAPIDA * 2)).toBe("saltar");
    expect(soltar(RECORRIDO_RAPIDO - 1, 3)).toBeNull();
    expect(soltar(RECORRIDO_RAPIDO + 20, VELOCIDAD_RAPIDA / 2)).toBeNull();
    // Iba a la derecha y al final volvía: no confirma.
    expect(soltar(RECORRIDO_RAPIDO + 20, -1)).toBeNull();
  });

  it("mide la velocidad lateral del final del gesto", () => {
    const muestras = [
      { t: 0, x: 0 },
      { t: 50, x: 10 },
      { t: 150, x: 110 },
    ];
    expect(velocidadLateral(muestras)).toBeCloseTo(1);
    expect(velocidadLateral([{ t: 0, x: 0 }])).toBe(0);
  });
});
