import { describe, expect, it } from "vitest";

import { leerLibre, plannedDeLaFila, tituloPorDeporte } from "./libre";

describe("leerLibre — el Libre importado de TrainingPeaks", () => {
  it("cabecera con deporte y título: la primera línea es el título; el resto, la descripción", () => {
    const r = leerLibre({
      custom_description: "Ciclismo · RODILLO\n10' Z1\n3x(8' Z3 / 2' Z1)\n10' Z1",
      planned_duration_s: 3600,
      planned_distance_m: "30000",
    });
    expect(r).toEqual({
      discipline: "ciclismo",
      esFuerza: false,
      title: "Ciclismo · RODILLO",
      description: "10' Z1\n3x(8' Z3 / 2' Z1)\n10' Z1",
      planned: { duration_s: 3600, distance_m: 30000 },
    });
  });

  it("solo la etiqueta: título «Carrera», y la duración de la fila", () => {
    const r = leerLibre({ custom_description: "Carrera\n104'02\"Z1", planned_duration_s: 6242, planned_distance_m: null });
    expect(r.discipline).toBe("carrera");
    expect(r.title).toBe("Carrera");
    expect(r.description).toBe("104'02\"Z1");
    expect(r.planned).toEqual({ duration_s: 6242, distance_m: 0 });
  });

  it("fuerza: sin disciplina de resistencia, pero sabe que es fuerza", () => {
    const r = leerLibre({ custom_description: "Fuerza · 3 x 8\nSentadilla", planned_duration_s: 2700 });
    expect(r).toMatchObject({ discipline: null, esFuerza: true, title: "Fuerza · 3 x 8", description: "Sentadilla" });
  });

  it("un texto escrito a mano sin cabecera NO adivina deporte", () => {
    const r = leerLibre({ custom_description: "Carrera suave 40'", planned_duration_s: null, planned_distance_m: null });
    expect(r).toEqual({ discipline: null, esFuerza: false, title: "Entreno", description: "Carrera suave 40'", planned: null });
  });

  it("saltos de línea de Windows y huecos", () => {
    const r = leerLibre({ custom_description: "  Natación · Técnica\r\n4x100\r\n", planned_distance_m: 2000 });
    expect(r).toMatchObject({ discipline: "natacion", title: "Natación · Técnica", description: "4x100" });
    expect(r.planned).toEqual({ duration_s: 0, distance_m: 2000 });
  });
});

describe("plannedDeLaFila", () => {
  it("ceros, negativos y basura → null", () => {
    expect(plannedDeLaFila({ planned_duration_s: 0, planned_distance_m: null })).toBeNull();
    expect(plannedDeLaFila({ planned_duration_s: -5, planned_distance_m: "x" })).toBeNull();
    expect(plannedDeLaFila({})).toBeNull();
  });
});

describe("tituloPorDeporte", () => {
  it("nombre del deporte, Fuerza o Entreno", () => {
    expect(tituloPorDeporte("natacion")).toBe("Natación");
    expect(tituloPorDeporte(null, true)).toBe("Fuerza");
    expect(tituloPorDeporte(null)).toBe("Entreno");
  });
});
