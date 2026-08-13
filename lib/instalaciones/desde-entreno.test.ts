import { describe, expect, it } from "vitest";

import { sugerenciaParaSesion } from "./desde-entreno";

describe("sugerenciaParaSesion", () => {
  it("natación manda a la piscina", () => {
    expect(
      sugerenciaParaSesion({ discipline: "natacion", ejerciciosDeFuerza: 0 }),
    ).toMatchObject({ tipo: "piscina", titulo: "Hoy toca natación" });
  });

  it("carrera manda a la pista", () => {
    expect(
      sugerenciaParaSesion({ discipline: "carrera", ejerciciosDeFuerza: 0 }),
    ).toMatchObject({ tipo: "pista-atletismo" });
  });

  it("sin disciplina pero con ejercicios, es fuerza y manda al gimnasio", () => {
    expect(
      sugerenciaParaSesion({ discipline: null, ejerciciosDeFuerza: 6 }),
    ).toMatchObject({ tipo: "gimnasio", titulo: "Hoy toca fuerza" });
  });

  it("la disciplina manda sobre la fuerza: nadar con core sigue siendo nadar", () => {
    expect(
      sugerenciaParaSesion({ discipline: "natacion", ejerciciosDeFuerza: 4 }),
    ).toMatchObject({ tipo: "piscina" });
  });

  it("ciclismo no propone nada — a la bici no se va a una instalación", () => {
    // Deliberado, no un hueco: es lo que resolverán las rutas (fase 2).
    // Mandar al atleta a una lista donde no hay nada para él sería peor.
    expect(sugerenciaParaSesion({ discipline: "ciclismo", ejerciciosDeFuerza: 0 })).toBeNull();
  });

  it("día de descanso no propone nada", () => {
    expect(sugerenciaParaSesion(null)).toBeNull();
    expect(sugerenciaParaSesion({ discipline: null, ejerciciosDeFuerza: 0 })).toBeNull();
  });
});
