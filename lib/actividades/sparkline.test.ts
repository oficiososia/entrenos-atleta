import { describe, it, expect } from "vitest";

import {
  downsampleSeries,
  computeActivitySparkline,
  SPARKLINE_TARGET_POINTS,
} from "./sparkline";

describe("downsampleSeries", () => {
  it("reduce una serie larga a targetPoints promediando bloques contiguos", () => {
    const values = Array.from({ length: 100 }, (_, i) => i); // 0..99
    const out = downsampleSeries(values, 10);
    expect(out).not.toBeNull();
    expect(out!.length).toBe(10);
    // Primer bloque = media(0..9) = 4.5; último bloque = media(90..99) = 94.5.
    expect(out![0]).toBeCloseTo(4.5);
    expect(out![9]).toBeCloseTo(94.5);
  });

  it("si la serie ya es más corta que targetPoints, no inventa puntos de más", () => {
    expect(downsampleSeries([1, 2, 3], 24)).toEqual([1, 2, 3]);
  });

  it("ignora null dentro de un bloque en vez de contarlo como 0", () => {
    // 2 buckets de 2: [10, null] → 10; [null, 20] → 20 (no (10+0)/2 = 5).
    expect(downsampleSeries([10, null, null, 20], 2)).toEqual([10, 20]);
  });

  it("devuelve null si quedan menos de 2 puntos válidos", () => {
    expect(downsampleSeries([5, null, null, null], 4)).toBeNull();
    expect(downsampleSeries([NaN, NaN], 2)).toBeNull();
    expect(downsampleSeries([], 10)).toBeNull();
    expect(downsampleSeries(null, 10)).toBeNull();
    expect(downsampleSeries(undefined, 10)).toBeNull();
  });

  it("con un único punto válido devuelve null (no se puede trazar una línea)", () => {
    expect(downsampleSeries([42], 24)).toBeNull();
  });

  it("usa SPARKLINE_TARGET_POINTS como default", () => {
    const values = Array.from({ length: 1000 }, (_, i) => i);
    expect(downsampleSeries(values)!.length).toBe(SPARKLINE_TARGET_POINTS);
  });
});

describe("computeActivitySparkline", () => {
  it("prioriza frecuencia cardiaca cuando está disponible", () => {
    const result = computeActivitySparkline({
      heartrate: Array.from({ length: 30 }, (_, i) => 120 + i),
      watts: Array.from({ length: 30 }, (_, i) => 200 + i),
    });
    expect(result?.metric).toBe("heartrate");
  });

  it("cae a potencia cuando no hay FC (p. ej. bici sin pulsómetro)", () => {
    const result = computeActivitySparkline({
      watts: Array.from({ length: 30 }, (_, i) => 200 + i),
      velocity_smooth: Array.from({ length: 30 }, (_, i) => 5 + i * 0.01),
    });
    expect(result?.metric).toBe("watts");
  });

  it("cae a velocidad cuando no hay ni FC ni potencia (carrera/natación típica)", () => {
    const result = computeActivitySparkline({
      velocity_smooth: Array.from({ length: 30 }, (_, i) => 3 + i * 0.01),
    });
    expect(result?.metric).toBe("velocity_smooth");
  });

  it("salta a la siguiente serie si la prioritaria existe pero no tiene datos usables", () => {
    const result = computeActivitySparkline({
      heartrate: [null, null, null],
      watts: Array.from({ length: 10 }, (_, i) => 200 + i),
    });
    expect(result?.metric).toBe("watts");
  });

  it("reduce el resultado a un máximo de targetPoints puntos", () => {
    const result = computeActivitySparkline(
      { heartrate: Array.from({ length: 500 }, (_, i) => 120 + (i % 40)) },
      16,
    );
    expect(result?.points.length).toBe(16);
  });

  it("sin streams, o sin ninguna serie usable, no dibuja nada", () => {
    expect(computeActivitySparkline(null)).toBeNull();
    expect(computeActivitySparkline(undefined)).toBeNull();
    expect(computeActivitySparkline({})).toBeNull();
    expect(computeActivitySparkline({ heartrate: [1] })).toBeNull(); // 1 solo punto
  });
});
