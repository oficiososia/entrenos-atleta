import { describe, it, expect } from "vitest";

import { buildPowerZoneBuckets } from "./zones";

/**
 * `buildPowerZoneBuckets`: reconstruye el tiempo-en-zona de potencia de carrera
 * desde el stream de vatios y un umbral (mFTP), porque la actividad NO trae zonas de
 * potencia para carrera. Modelo Coggan: 55/75/90/105/120/150 % del umbral.
 *
 * Con ftp=200 los límites (W) quedan:
 *   Z1 0–110 · Z2 110–150 · Z3 150–180 · Z4 180–210 · Z5 210–240 · Z6 240–300 · Z7 300+
 */
describe("buildPowerZoneBuckets", () => {
  it("clasifica cada muestra en su zona y respeta los límites (borde inferior inclusivo)", () => {
    const buckets = buildPowerZoneBuckets(
      // 110W (=55% justo) cae en Z2, no en Z1; NaN se ignora.
      [{ watts: [100, 130, 165, 200, 220, 260, 320, NaN, 110], bucket_s: 1 }],
      200,
    );

    expect(buckets).toEqual([
      { min: 0, max: 110, time: 1 }, // 100
      { min: 110, max: 150, time: 2 }, // 130 + 110
      { min: 150, max: 180, time: 1 }, // 165
      { min: 180, max: 210, time: 1 }, // 200
      { min: 210, max: 240, time: 1 }, // 220
      { min: 240, max: 300, time: 1 }, // 260
      { min: 300, max: -1, time: 1 }, // 320
    ]);
  });

  it("suma el tiempo entre varios streams respetando su bucket_s", () => {
    const buckets = buildPowerZoneBuckets(
      [
        { watts: [100], bucket_s: 1 },
        { watts: [100, 100], bucket_s: 2 },
      ],
      200,
    );
    // Z1 = 1×1 + 2×2 = 5 s; el resto 0.
    expect(buckets[0]).toEqual({ min: 0, max: 110, time: 5 });
    expect(buckets.slice(1).every((b) => b.time === 0)).toBe(true);
  });

  it("devuelve [] sin umbral válido (no inventa zonas)", () => {
    expect(buildPowerZoneBuckets([{ watts: [200], bucket_s: 1 }], 0)).toEqual([]);
    expect(buildPowerZoneBuckets([{ watts: [200], bucket_s: 1 }], -50)).toEqual(
      [],
    );
  });

  it("devuelve [] si no hay streams", () => {
    expect(buildPowerZoneBuckets([], 200)).toEqual([]);
    expect(buildPowerZoneBuckets(null, 200)).toEqual([]);
  });

  it("con la «grabación inteligente» cada muestra cuenta lo que duró, no 1 s (26-oct-2026)", () => {
    // Una muestra cada 4 s: 3 en Z3 (165 W) y 2 en Z6 (260 W).
    const [, , z3, , , z6] = buildPowerZoneBuckets(
      [{ watts: [165, 165, 165, 260, 260], bucket_s: 1, sampled_at_s: [0, 4, 8, 12, 16] }],
      200,
    );
    expect(z3!.time).toBe(9); // la primera cuenta 1 s; las otras dos, 4 s cada una
    expect(z6!.time).toBe(8);
  });
});
