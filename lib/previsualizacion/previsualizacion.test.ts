import { describe, expect, it } from "vitest";

import type { WorkoutStructure } from "@/lib/workouts/structure";

import {
  cantidadDeZona,
  largos,
  metros,
  minutos,
  tipoDePrevisualizacion,
  totalesPorZona,
  tramosDeTransicion,
  type SesionDelDia,
} from "./previsualizacion";

const NATACION: WorkoutStructure = {
  version: 1,
  pool_length_m: 25,
  steps: [
    { type: "interval", distance_m: 400, target: { zone: "Z1" } },
    {
      type: "repeat",
      reps: 6,
      children: [
        { type: "interval", distance_m: 100, target: { zone: "Z3" } },
        { type: "rest", duration_s: 15 },
      ],
    },
    { type: "interval", distance_m: 200, target: { zone: "Z1" } },
  ],
};

const BICI: WorkoutStructure = {
  version: 1,
  steps: [
    { type: "ramp", duration_s: 900, ramp_from: { zone: "Z1" }, ramp_to: { zone: "Z2", metric: "power", pct_low: 56, pct_high: 75 } },
    {
      type: "repeat",
      reps: 4,
      children: [
        { type: "interval", duration_s: 480, target: { zone: "Z4", metric: "power", pct_low: 95, pct_high: 100 } },
        { type: "interval", duration_s: 240, target: { zone: "Z1", metric: "power", pct_low: 50, pct_high: 55 } },
      ],
    },
  ],
};

describe("tipo de previsualización", () => {
  it("cada disciplina lleva la suya; la fuerza gana por tener ejercicios", () => {
    expect(tipoDePrevisualizacion({ discipline_code: "natacion", strength: [] })).toBe("natacion");
    expect(tipoDePrevisualizacion({ discipline_code: "ciclismo", strength: [] })).toBe("bici");
    expect(tipoDePrevisualizacion({ discipline_code: "carrera", strength: [] })).toBe("carrera");
    expect(tipoDePrevisualizacion({ discipline_code: null, strength: [{}] })).toBe("fuerza");
    expect(tipoDePrevisualizacion({ discipline_code: null, strength: [] })).toBe("ninguna");
  });
});

describe("totales por zona", () => {
  it("natación suma metros por zona, con las repeticiones y sin los descansos", () => {
    const t = totalesPorZona(NATACION);
    expect(t.unidad).toBe("m");
    expect(t.zonas).toEqual([
      { zona: "Z1", cantidad: 600, rango: null },
      { zona: "Z3", cantidad: 600, rango: null },
    ]);
    expect(t.total).toBe(1200);
    expect(largos(t.total, NATACION.pool_length_m)).toBe(48);
  });

  it("bici suma tiempo por zona y junta el % de potencia que pide cada una", () => {
    const t = totalesPorZona(BICI);
    expect(t.unidad).toBe("s");
    expect(t.zonas).toEqual([
      { zona: "Z1", cantidad: 960, rango: "50–55 %" },
      { zona: "Z2", cantidad: 900, rango: "56–75 %" },
      { zona: "Z4", cantidad: 1920, rango: "95–100 %" },
    ]);
    expect(cantidadDeZona(1920, "s")).toBe("32′");
  });

  it("si mezcla metros y tiempo no suma (no se inventa una conversión)", () => {
    const t = totalesPorZona({
      version: 1,
      steps: [
        { type: "interval", duration_s: 600, target: { zone: "Z2" } },
        { type: "interval", distance_m: 1000, target: { zone: "Z4" } },
      ],
    });
    expect(t.unidad).toBeNull();
    expect(cantidadDeZona(t.zonas[0]!.cantidad, t.unidad)).toBeNull();
  });

  it("sin estructura, nada", () => {
    expect(totalesPorZona(null)).toEqual({ unidad: null, zonas: [], total: 0 });
  });
});

describe("formato", () => {
  it("metros con punto de millar y minutos cortos", () => {
    expect(metros(2400)).toBe("2.400 m");
    expect(metros(800)).toBe("800 m");
    expect(minutos(2160)).toBe("36′");
    expect(minutos(3600)).toBe("1 h");
    expect(minutos(4800)).toBe("1 h 20");
  });

  it("largos solo si salen enteros", () => {
    expect(largos(1000, 50)).toBe(20);
    expect(largos(1010, 25)).toBeNull();
    expect(largos(1000, null)).toBeNull();
  });
});

describe("transición (encadenado)", () => {
  const s = (id: string, d: SesionDelDia["discipline_code"], hora: string | null, dur: number | null): SesionDelDia => ({
    id,
    scheduled_time: hora,
    discipline_code: d,
    title: id,
    planned: dur == null ? null : { duration_s: dur, distance_m: 0 },
  });

  it("una bici seguida de una carrera el mismo día son tramos, en su orden", () => {
    const tramos = tramosDeTransicion([s("run", "carrera", "08:00", 1200), s("bike", "ciclismo", "07:00", 3600), s("gym", null, null, null)]);
    expect(tramos?.map((t) => [t.sesion.id, t.deporte, t.duracion])).toEqual([
      ["bike", "ciclismo", "1 h"],
      ["run", "carrera", "20′"],
    ]);
  });

  it("sin hora, el orden en que vienen; sin duración, peso 1", () => {
    const tramos = tramosDeTransicion([s("bike", "ciclismo", null, null), s("run", "carrera", null, 900)]);
    expect(tramos?.map((t) => t.peso)).toEqual([1, 900]);
  });

  it("carrera antes que bici, o una sola sesión, no es encadenado", () => {
    expect(tramosDeTransicion([s("run", "carrera", "07:00", 1), s("bike", "ciclismo", "18:00", 1)])).toBeNull();
    expect(tramosDeTransicion([s("bike", "ciclismo", null, 1)])).toBeNull();
  });
});
