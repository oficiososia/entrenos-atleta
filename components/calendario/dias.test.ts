import { describe, expect, it } from "vitest";

import type { CalendarDay } from "@/lib/athlete/calendar";

import { comparar, etiquetaDelDiaConVarias } from "./dias";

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

describe("etiquetaDelDiaConVarias: el enlace del día cuando cada sesión tiene el suyo", () => {
  const dia = (sesiones: number, sueltas: number) =>
    ({ assignments: Array(sesiones).fill({}), loose_activities: Array(sueltas).fill({}) }) as unknown as CalendarDay;

  it("la fecha y cuántas sesiones, sin repetir lo que ya dice cada enlace", () => {
    expect(etiquetaDelDiaConVarias("2027-01-03", "Dom", dia(2, 0))).toBe("Dom 3 de enero · 2 sesiones");
  });

  it("y lo hecho sin plan, que no tiene enlace propio", () => {
    expect(etiquetaDelDiaConVarias("2027-01-03", "Dom", dia(3, 1))).toBe("Dom 3 de enero · 3 sesiones · 1 actividad sin plan");
    expect(etiquetaDelDiaConVarias("2027-01-03", "Dom", dia(2, 2))).toBe("Dom 3 de enero · 2 sesiones · 2 actividades sin plan");
  });
});
