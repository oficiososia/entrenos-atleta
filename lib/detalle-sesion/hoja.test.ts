import { describe, expect, it } from "vitest";

import type { Step, WorkoutStructure } from "@/lib/workouts/structure";

import { hojaPorBloques } from "./hoja";

const nado = (zone: string, distance_m: number, extra: Partial<Step> = {}): Step => ({ type: "interval", distance_m, target: { zone }, ...extra });
const veces = (reps: number, ...children: Step[]): Step => ({ type: "repeat", reps, children });

const SERIES: WorkoutStructure = {
  version: 1,
  pool_length_m: 25,
  steps: [
    nado("Z1", 200),
    veces(4, nado("Z1", 50, { send_off_s: 70, mode: "tecnica" })),
    veces(10, nado("Z3", 100, { send_off_s: 110 })),
    veces(4, nado("Z2", 100, { send_off_s: 115, equipment: ["palas", "pull_buoy"] })),
    nado("Z1", 200),
  ],
};

describe("hojaPorBloques", () => {
  it("agrupa los pasos por su papel, con el subtotal de cada bloque", () => {
    const hoja = hojaPorBloques(SERIES, "natacion")!;
    expect(hoja.secciones.map((s) => [s.titulo, s.total, s.filas.length])).toEqual([
      ["Calentamiento", "400 m", 2],
      ["Serie principal", "1400 m", 2],
      ["Vuelta a la calma", null, 1],
    ]);
    expect(hoja.total).toBe("2000 m");
  });

  it("sin un bloque principal reconocible, o con un solo paso, no agrupa", () => {
    expect(hojaPorBloques({ version: 1, steps: [nado("Z1", 2000)] }, "natacion")).toBeNull();
    expect(hojaPorBloques({ version: 1, steps: [nado("Z1", 400), nado("Z1", 400)] }, "natacion")).toBeNull();
    expect(hojaPorBloques(null, "natacion")).toBeNull();
  });
});
