import { describe, expect, it } from "vitest";

import { umbralDePulso, zonasDePulsoDeLaSerie } from "./zonas-de-pulso";

const serie = (heartrate: number[], sampled_at_s = heartrate.map((_, i) => i)) => ({ heartrate, sampled_at_s, bucket_s: 1 });
const LTHR = { thresholdHr: 170, maxHr: 190 };

describe("zonasDePulsoDeLaSerie", () => {
  it("cinco zonas desde el umbral, a pie", () => {
    // 85 % = 145, 90 % = 153, 95 % = 162, 100 % = 170.
    const z = zonasDePulsoDeLaSerie(serie([120, 144, 145, 153, 161, 162, 170, 185]), LTHR, "carrera")!;
    expect(z.map((b) => b.time)).toEqual([2, 1, 2, 1, 2]);
    expect(z.map((b) => [b.min, b.max])).toEqual([[0, 145], [145, 153], [153, 162], [162, 170], [170, -1]]);
  });
  it("en bici empiezan más abajo", () => {
    expect(zonasDePulsoDeLaSerie(serie([140]), LTHR, "ciclismo")!.map((b) => b.time)).toEqual([0, 1, 0, 0, 0]);
    expect(zonasDePulsoDeLaSerie(serie([140]), LTHR, "carrera")!.map((b) => b.time)).toEqual([1, 0, 0, 0, 0]);
  });
  it("cada muestra cuenta lo que duró (grabación inteligente) y los ceros no cuentan", () => {
    const z = zonasDePulsoDeLaSerie(serie([120, 120, 0, 175], [0, 5, 6, 10]), LTHR, "carrera")!;
    expect(z.map((b) => b.time)).toEqual([6, 0, 0, 0, 4]);
  });
  it("en la piscina, una muestra por largo cuenta el largo entero; el descanso largo, no", () => {
    const z = zonasDePulsoDeLaSerie(serie([120, 120, 150, 150, 150], [0, 25, 50, 75, 675]), LTHR, "natacion")!;
    expect(z.map((b) => b.time)).toEqual([26, 51, 0, 0, 0]);
  });
  it("sin umbral, el estimado del máximo; sin nada, no hay zonas", () => {
    expect(umbralDePulso({ thresholdHr: null, maxHr: 190 })).toBe(173);
    expect(zonasDePulsoDeLaSerie(serie([120]), { thresholdHr: null, maxHr: null }, "carrera")).toBeNull();
    expect(zonasDePulsoDeLaSerie(null, LTHR, "carrera")).toBeNull();
    expect(zonasDePulsoDeLaSerie(serie([Number.NaN, 0]), LTHR, "carrera")).toBeNull();
  });
});
