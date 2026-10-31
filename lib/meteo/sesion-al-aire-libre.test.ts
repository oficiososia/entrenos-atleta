import { describe, expect, it } from "vitest";

import { llevaTiempo } from "./sesion-al-aire-libre";

const s = (discipline_code: "natacion" | "ciclismo" | "carrera" | null, title: string, notas: string[] = []) => ({
  discipline_code,
  title,
  structure: notas.length
    ? { version: 1 as const, steps: notas.map((note) => ({ type: "interval" as const, distance_m: 400, note })) }
    : null,
});

describe("llevaTiempo", () => {
  it("bici y carrera, sí", () => {
    expect(llevaTiempo(s("ciclismo", "Rodaje Z2"))).toBe(true);
    expect(llevaTiempo(s("carrera", "Series 6x1000"))).toBe(true);
  });

  it("rodillo, cinta, indoor o Zwift en el título, no", () => {
    expect(llevaTiempo(s("ciclismo", "Ciclismo · RODILLO"))).toBe(false);
    expect(llevaTiempo(s("carrera", "Rodaje en cinta"))).toBe(false);
    expect(llevaTiempo(s("ciclismo", "Indoor umbral"))).toBe(false);
    expect(llevaTiempo(s("ciclismo", "Zwift: carrera de grupo"))).toBe(false);
  });

  it("natación, no, salvo aguas abiertas", () => {
    expect(llevaTiempo(s("natacion", "Técnica + series"))).toBe(false);
    expect(llevaTiempo(s("natacion", "Aguas abiertas suave"))).toBe(true);
    expect(llevaTiempo(s("natacion", "Natación · OW"))).toBe(true);
    expect(llevaTiempo(s("natacion", "Nado en el mar"))).toBe(true);
    expect(llevaTiempo(s("natacion", "Nado continuo", ["aguas abiertas"]))).toBe(true);
  });

  it("«mar» dentro de otra palabra no cuenta", () => {
    expect(llevaTiempo(s("natacion", "Marcas de virajes"))).toBe(false);
  });

  it("fuerza o sin disciplina, no", () => {
    expect(llevaTiempo(s(null, "Fuerza"))).toBe(false);
  });
});
