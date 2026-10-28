import { describe, expect, it } from "vitest";

import type { WorkoutStructure } from "@/lib/workouts/structure";

import { ALTO_DESCANSO, barrasDelPerfil } from "./perfil-de-zonas";

describe("barrasDelPerfil", () => {
  it("sin estructura no hay perfil", () => {
    expect(barrasDelPerfil(null)).toEqual([]);
    expect(barrasDelPerfil({ version: 1, steps: [] } as WorkoutStructure)).toEqual([]);
  });

  it("ancho por duración, color y alto por zona (Z1 28 %, Z2 46 %, Z4 100 %)", () => {
    const s = {
      version: 1,
      steps: [
        { type: "interval", duration_s: 600, target: { zone: "Z1" } },
        { type: "interval", duration_s: 1200, target: { zone: "Z2" } },
        { type: "interval", duration_s: 300, target: { zone: "Z4" } },
        { type: "interval", duration_s: 300, target: { zone: "Z3" } },
      ],
    } as WorkoutStructure;
    expect(barrasDelPerfil(s)).toEqual([
      { zona: 1, peso: 600, alto: 0.28, color: "var(--zone-z1)" },
      { zona: 2, peso: 1200, alto: 0.46, color: "var(--zone-z2)" },
      { zona: 4, peso: 300, alto: 1, color: "var(--zone-z4)" },
      { zona: 3, peso: 300, alto: 0.73, color: "var(--zone-z3)" },
    ]);
  });

  it("natación en metros: expande los repeat, el descanso sin zona es neutro y el R=…Z1 es Z1", () => {
    // «3x100Z4 r=10" · R=100Z1», tal cual viene de la biblioteca.
    const s = {
      version: 1,
      steps: [
        {
          type: "repeat",
          reps: 3,
          children: [
            { type: "interval", distance_m: 100, target: { zone: "Z4" } },
            { type: "rest", duration_s: 10 },
          ],
        },
        { type: "rest", distance_m: 100, target: { zone: "Z1" } },
      ],
    } as WorkoutStructure;
    const barras = barrasDelPerfil(s);
    // Sin los separadores entre reps: Z4, descanso, Z4, descanso, Z4, descanso, Z1.
    expect(barras.map((b) => b.zona)).toEqual([4, null, 4, null, 4, null, 1]);
    expect(barras[0].peso).toBe(100);
    expect(barras[1]).toMatchObject({ alto: ALTO_DESCANSO, color: "var(--color-border)" });
    expect(barras[6]).toMatchObject({ peso: 100, alto: 0.28 });
  });

  it("funde los tramos contiguos de la misma zona", () => {
    const s = {
      version: 1,
      steps: [
        { type: "interval", duration_s: 300, target: { zone: "Z2" } },
        { type: "interval", duration_s: 200, target: { zone: "Z2" } },
      ],
    } as WorkoutStructure;
    expect(barrasDelPerfil(s)).toEqual([{ zona: 2, peso: 500, alto: 0.46, color: "var(--zone-z2)" }]);
  });

  it("de Z4 para arriba satura en alto y separa el color", () => {
    const s = {
      version: 1,
      steps: [
        { type: "interval", duration_s: 60, target: { zone: "Z6" } },
        { type: "interval", duration_s: 60, target: { zone: "Z8" } },
      ],
    } as WorkoutStructure;
    expect(barrasDelPerfil(s).map((b) => [b.alto, b.color])).toEqual([
      [1, "var(--zone-z6)"],
      [1, "var(--zone-z8)"],
    ]);
  });

  it("una rampa pesa lo que dura (un progresivo de 5' no es más estrecho que un 1')", () => {
    const s = {
      version: 1,
      steps: [
        { type: "ramp", duration_s: 300, ramp_from: { zone: "Z4" }, ramp_to: { zone: "Z5" } },
        { type: "interval", duration_s: 60, target: { zone: "Z6" } },
      ],
    } as WorkoutStructure;
    expect(barrasDelPerfil(s).map((b) => [b.zona, b.peso])).toEqual([
      [5, 300],
      [6, 60],
    ]);
  });
});
