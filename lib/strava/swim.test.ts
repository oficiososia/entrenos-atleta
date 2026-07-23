import { describe, it, expect } from "vitest";

import { isOpenWaterSwim, lapsToLengths } from "./swim";

/**
 * `isOpenWaterSwim`: aguas abiertas = natación + GPS + sin piscina.
 * Es el disparador de la vista de aguas abiertas (mapa + métricas GPS) frente a
 * la tabla de largos de piscina.
 */
describe("isOpenWaterSwim", () => {
  it("es aguas abiertas: natación con polyline y sin pool_length", () => {
    expect(
      isOpenWaterSwim({
        discipline: "natacion",
        poolLength: null,
        mapPolyline: "a{|~F~ps|U",
      }),
    ).toBe(true);
  });

  it("NO es aguas abiertas si tiene pool_length (piscina), aunque venga polyline", () => {
    expect(
      isOpenWaterSwim({
        discipline: "natacion",
        poolLength: 25,
        mapPolyline: "a{|~F~ps|U",
      }),
    ).toBe(false);
  });

  it("NO es aguas abiertas sin GPS (piscina normal)", () => {
    expect(
      isOpenWaterSwim({
        discipline: "natacion",
        poolLength: 50,
        mapPolyline: null,
      }),
    ).toBe(false);
  });

  it("NO es aguas abiertas si el polyline es una cadena vacía", () => {
    expect(
      isOpenWaterSwim({
        discipline: "natacion",
        poolLength: null,
        mapPolyline: "   ",
      }),
    ).toBe(false);
  });

  it("otras disciplinas nunca son aguas abiertas (aunque tengan GPS)", () => {
    expect(
      isOpenWaterSwim({
        discipline: "carrera",
        poolLength: null,
        mapPolyline: "a{|~F~ps|U",
      }),
    ).toBe(false);
    expect(
      isOpenWaterSwim({
        discipline: null,
        poolLength: null,
        mapPolyline: "a{|~F~ps|U",
      }),
    ).toBe(false);
  });
});

/** Contrato: en aguas abiertas (sin pool_length) no se generan largos. */
describe("lapsToLengths sin pool_length (aguas abiertas)", () => {
  it("devuelve [] cuando pool_length es null", () => {
    const laps = [
      { lap_index: 1, distance: 500, moving_time: 480, total_strokes: 300 },
    ];
    expect(lapsToLengths(laps, null)).toEqual([]);
  });
});
