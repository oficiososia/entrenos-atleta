import { describe, it, expect } from "vitest";

import { computePlannedTotals } from "./totals";
import type { WorkoutStructure } from "./structure";

/**
 * Tests de CONTRATO/BASELINE de `computePlannedTotals`.
 *
 * `computePlannedTotals` recorre el árbol de steps y suma `distance_m` y
 * `duration_s` (multiplicando por reps en los `repeat`). No convierte distancia
 * a tiempo ni al revés: cada step aporta solo la magnitud que tiene puesta.
 */

/* -------------------------------------------------------------------------- */
/* BASELINE F0 — natación en METROS → duration_s === 0                        */
/* -------------------------------------------------------------------------- */

// Sesión de natación 100% en METROS (calentamiento + 8x100 c/1'45" + vuelta a
// la calma). Ningún step lleva `duration_s`: el descanso va implícito en el
// send-off, como en la notación real de piscina.
const swimInMeters: WorkoutStructure = {
  version: 1,
  steps: [
    { type: "interval", distance_m: 400, target: { zone: "Z1" } }, // calentamiento
    {
      type: "repeat",
      reps: 8,
      children: [
        {
          type: "interval",
          distance_m: 100,
          target: { zone: "Z3" },
          send_off_s: 105, // c/1'45"
        },
      ],
    },
    { type: "interval", distance_m: 200, target: { zone: "Z1" } }, // vuelta a la calma
  ],
};

describe("computePlannedTotals — BASELINE natación en metros", () => {
  it("suma la distancia real (1400 m) recorriendo repeats", () => {
    const totals = computePlannedTotals(swimInMeters);
    expect(totals).not.toBeNull();
    // 400 + 8*100 + 200
    expect(totals!.distance_m).toBe(1400);
  });

  it("BASELINE F0: una sesión de natación en metros da HOY duration_s === 0 (se volteará en F1)", () => {
    // El motor aún no convierte distancia→tiempo con un ritmo, así que una
    // sesión medida solo en metros reporta 0 s de duración planificada.
    // En F1 esto pasará a estimar la duración a partir del ritmo/zona.
    const totals = computePlannedTotals(swimInMeters);
    expect(totals!.duration_s).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/* CONTRATO estable — comportamiento correcto que NO cambia en F1             */
/* -------------------------------------------------------------------------- */

describe("computePlannedTotals — contrato estable", () => {
  it("estructura nula o sin steps → null", () => {
    expect(computePlannedTotals(null)).toBeNull();
    expect(computePlannedTotals(undefined)).toBeNull();
    expect(computePlannedTotals({ version: 1, steps: [] })).toBeNull();
  });

  it("una sesión medida en TIEMPO (ciclismo) sí acumula duration_s y deja distance_m en 0", () => {
    // 10' calentamiento + 5x(3' Z4 + 3' Z1) = 600 + 5*(180+180) = 2400 s
    const bikeInSeconds: WorkoutStructure = {
      version: 1,
      steps: [
        { type: "interval", duration_s: 600, target: { zone: "Z2" } },
        {
          type: "repeat",
          reps: 5,
          children: [
            { type: "interval", duration_s: 180, target: { zone: "Z4" } },
            { type: "rest", duration_s: 180, target: { zone: "Z1" } },
          ],
        },
      ],
    };
    const totals = computePlannedTotals(bikeInSeconds);
    expect(totals).not.toBeNull();
    expect(totals!.duration_s).toBe(2400);
    expect(totals!.distance_m).toBe(0);
  });

  it("multiplica por reps también en repeats anidados", () => {
    // 3x( 2x(100m) ) = 3*2*100 = 600 m
    const nested: WorkoutStructure = {
      version: 1,
      steps: [
        {
          type: "repeat",
          reps: 3,
          children: [
            {
              type: "repeat",
              reps: 2,
              children: [{ type: "interval", distance_m: 100, target: { zone: "Z3" } }],
            },
          ],
        },
      ],
    };
    const totals = computePlannedTotals(nested);
    expect(totals!.distance_m).toBe(600);
    expect(totals!.duration_s).toBe(0);
  });
});

describe("computePlannedTotals — metros con pausas en segundos (M-02)", () => {
  const mixta: WorkoutStructure = {
    version: 1,
    steps: [
      { type: "repeat", reps: 6, children: [
        { type: "interval", distance_m: 300, target: { zone: "Z2" } },
        { type: "rest", duration_s: 20 },
      ] },
      { type: "interval", distance_m: 300, target: { zone: "Z1" } },
    ],
  };
  it("no da como duración la suma de las pausas: 2 min para 2100 m es un tiempo a medias", () => {
    const t = computePlannedTotals(mixta);
    expect(t!.distance_m).toBe(2100);
    expect(t!.duration_s).toBe(0);
  });
  it("si todos los pasos con distancia traen su tiempo, se suma entero", () => {
    const t = computePlannedTotals({ version: 1, steps: [{ type: "interval", distance_m: 400, duration_s: 120 }, { type: "rest", duration_s: 30 }] });
    expect(t).toEqual({ distance_m: 400, duration_s: 150 });
  });
});
