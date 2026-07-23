import { describe, it, expect } from "vitest";

import { computeVerdict, expectedZonesFromStructure } from "./match";
import type { WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneBucket } from "./zones";

/**
 * Tests de CONTRATO/BASELINE de `computeVerdict`.
 *
 * v1 (heurístico): solo mira buckets de FC (Z1..Z5). No usa potencia ni streams.
 * Por eso hay dos "imposibles por construcción" que documentamos como BASELINE y
 * se corregirán en F3 (veredicto por potencia y soporte de zonas > 5).
 */

/** 5 buckets de FC (Z1..Z5) con el tiempo repartido como se indique. */
function hrBuckets(times: [number, number, number, number, number]): ZoneBucket[] {
  const ranges: Array<[number, number]> = [
    [0, 120],
    [120, 140],
    [140, 160],
    [160, 175],
    [175, -1],
  ];
  return ranges.map(([min, max], i) => ({ min, max, time: times[i] }));
}

/* -------------------------------------------------------------------------- */
/* BASELINE F3 (a) — Z6 prescrita contra 5 buckets de FC → imposible          */
/* -------------------------------------------------------------------------- */

// Serie de sprints neuromusculares: la ÚNICA zona objetivo es Z6 (los descansos
// no llevan zona). El atleta solo tiene 5 zonas de FC (Z1..Z5), así que Z6 no
// tiene bucket donde caer.
const z6SprintWorkout: WorkoutStructure = {
  version: 1,
  steps: [
    {
      type: "repeat",
      reps: 8,
      children: [
        { type: "interval", duration_s: 15, target: { zone: "Z6" } },
        { type: "rest", duration_s: 165 }, // recuperación, sin zona
      ],
    },
  ],
};

describe("computeVerdict — BASELINE Z6 imposible con 5 buckets de FC", () => {
  it("la estructura pide exactamente Z6", () => {
    expect(expectedZonesFromStructure(z6SprintWorkout)).toEqual(["Z6"]);
  });

  it("BASELINE F3: con Z6 pedida y solo 5 zonas de FC devuelve HOY 'no cumple' aunque el atleta lo petase (se corrige en F3)", () => {
    // Aun metiendo TODO el tiempo en el bucket más alto (Z5), Z6 nunca puede
    // cumplirse: `meetsThreshold("Z6")` compara n=6 contra length=5 y sale false.
    // El motor de F3 (potencia / zonas > 5) resolverá este falso negativo.
    const verdict = computeVerdict({
      expectedStructure: z6SprintWorkout,
      expectedDiscipline: "ciclismo",
      actualDiscipline: "ciclismo",
      hrZoneBuckets: hrBuckets([0, 0, 0, 0, 3600]), // 1h entera en Z5
      actualMovingTime: 3600,
    });
    expect(verdict.kind).toBe("off");
    expect(verdict.label).toBe("No cumplido");
    expect(verdict.expectedZones).toEqual(["Z6"]);
  });
});

/* -------------------------------------------------------------------------- */
/* BASELINE F3 (b) — actividad con potencia pero sin FC → no-data             */
/* -------------------------------------------------------------------------- */

// Intervalos VO2 en Z5. El atleta lo hizo con potenciómetro y SIN pulsómetro, así
// que no hay buckets de FC. `computeVerdict` hoy solo mira FC → no puede juzgar.
const powerOnlyWorkout: WorkoutStructure = {
  version: 1,
  steps: [
    {
      type: "repeat",
      reps: 5,
      children: [
        { type: "interval", duration_s: 180, target: { zone: "Z5" } },
        { type: "rest", duration_s: 180, target: { zone: "Z1" } },
      ],
    },
  ],
};

describe("computeVerdict — BASELINE potencia sin FC", () => {
  it("BASELINE F3: sin buckets de FC (solo potencia) devuelve HOY 'no-data' aunque haya datos de potencia (se corrige en F3)", () => {
    const verdict = computeVerdict({
      expectedStructure: powerOnlyWorkout,
      expectedDiscipline: "ciclismo",
      actualDiscipline: "ciclismo",
      hrZoneBuckets: null, // atleta con potenciómetro, sin pulsómetro
      actualMovingTime: 1800,
    });
    expect(verdict.kind).toBe("no-data");
  });
});

/* -------------------------------------------------------------------------- */
/* CONTRATO estable — comportamiento correcto que NO cambia en F3             */
/* -------------------------------------------------------------------------- */

describe("computeVerdict — contrato estable", () => {
  it("disciplina distinta a lo pedido → mismatch", () => {
    const verdict = computeVerdict({
      expectedStructure: powerOnlyWorkout,
      expectedDiscipline: "natacion",
      actualDiscipline: "ciclismo",
      hrZoneBuckets: hrBuckets([100, 100, 100, 100, 100]),
      actualMovingTime: 500,
    });
    expect(verdict.kind).toBe("mismatch");
  });

  it("zona alcanzable (Z2) con tiempo significativo en su bucket → ok", () => {
    const z2Workout: WorkoutStructure = {
      version: 1,
      steps: [{ type: "interval", duration_s: 3600, target: { zone: "Z2" } }],
    };
    const verdict = computeVerdict({
      expectedStructure: z2Workout,
      expectedDiscipline: "ciclismo",
      actualDiscipline: "ciclismo",
      // casi toda la hora en el bucket Z2 (índice 1)
      hrZoneBuckets: hrBuckets([300, 3000, 200, 100, 0]),
      actualMovingTime: 3600,
    });
    expect(verdict.kind).toBe("ok");
    expect(verdict.expectedZones).toEqual(["Z2"]);
  });
});
