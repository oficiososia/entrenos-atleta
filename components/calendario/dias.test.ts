import { describe, expect, it } from "vitest";

import { comparar } from "./dias";

describe("comparar: lo hecho frente a lo planificado, medida a medida", () => {
  it("hecho delante, plan detrás, y la unidad una vez", () => {
    expect(
      comparar(
        { segundos: 2700, metros: 7500, disciplina: "carrera" },
        { segundos: 2640, metros: 7400, disciplina: "carrera" },
      ),
    ).toEqual([
      { hecho: "0:44", plan: "0:45" },
      { hecho: "7,4", plan: "7,5 km" },
    ]);
  });

  it("una cifra que coincide se dice una vez", () => {
    expect(
      comparar(
        { segundos: 2400, metros: 2000, disciplina: "natacion" },
        { segundos: 2400, metros: 2020, disciplina: "natacion" },
      ),
    ).toEqual([
      { hecho: "0:40", plan: null },
      { hecho: "2020", plan: "2000 m" },
    ]);
  });

  it("sin hecho, solo el plan; sin plan, solo lo hecho", () => {
    expect(comparar({ segundos: 3000, metros: 9000, disciplina: "carrera" }, null)).toEqual([
      { hecho: null, plan: "0:50" },
      { hecho: null, plan: "9,0 km" },
    ]);
    expect(
      comparar({ segundos: 3600, disciplina: "ciclismo" }, { segundos: 3500, metros: 30000, disciplina: "ciclismo" }),
    ).toEqual([
      { hecho: "0:58", plan: "1:00" },
      { hecho: "30,0 km", plan: null },
    ]);
  });
});
