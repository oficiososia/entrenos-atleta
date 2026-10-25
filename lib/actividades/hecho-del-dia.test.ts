import { describe, expect, it } from "vitest";

import { casarSueltasDelDia, hayDatoDelDia } from "./hecho-del-dia";

describe("casarSueltasDelDia — lo hecho por TrainingPeaks contra el plan", () => {
  const lunes = "2026-10-19";
  it("casa por día y deporte; la fuerza con la fuerza; cada actividad una vez", () => {
    const r = casarSueltasDelDia(
      [
        { id: "carrera", fecha: lunes, disciplina: "carrera", esFuerza: false },
        { id: "fuerza", fecha: lunes, disciplina: null, esFuerza: true },
        { id: "nado", fecha: lunes, disciplina: "natacion", esFuerza: false },
        { id: "nado2", fecha: lunes, disciplina: "natacion", esFuerza: false },
      ],
      [
        { id: "tp-1", fecha: lunes, disciplina: null, esFuerza: true },
        { id: "tp-2", fecha: lunes, disciplina: "carrera", esFuerza: false },
        { id: "tp-3", fecha: lunes, disciplina: "natacion", esFuerza: false },
      ],
    );
    expect(Object.fromEntries(r)).toEqual({ carrera: "tp-2", fuerza: "tp-1", nado: "tp-3" });
  });

  it("otro día u otro deporte no casan; sin deporte conocido, no se adivina", () => {
    const r = casarSueltasDelDia(
      [
        { id: "bici", fecha: "2026-10-20", disciplina: "ciclismo", esFuerza: false },
        { id: "libre", fecha: "2026-10-20", disciplina: null, esFuerza: false },
      ],
      [
        { id: "tp-x", fecha: "2026-10-21", disciplina: "ciclismo", esFuerza: false },
        { id: "tp-y", fecha: "2026-10-20", disciplina: "carrera", esFuerza: false },
      ],
    );
    expect(r.size).toBe(0);
  });
});

describe("hayDatoDelDia — solo se juzga dentro del tramo con datos", () => {
  const tramo = { primera: "2026-10-01T06:00:00", ultima: "2026-10-20" };
  it("dentro del tramo, sí (también los bordes)", () => {
    expect(hayDatoDelDia("2026-10-01", tramo)).toBe(true);
    expect(hayDatoDelDia("2026-10-12", tramo)).toBe(true);
    expect(hayDatoDelDia("2026-10-20", tramo)).toBe(true);
  });
  it("antes de su primera actividad (su histórico no está aquí), no", () => {
    expect(hayDatoDelDia("2026-09-30", tramo)).toBe(false);
  });
  it("después de la última (no nos ha llegado nada), no", () => {
    expect(hayDatoDelDia("2026-10-21", tramo)).toBe(false);
  });
  it("sin ninguna actividad, ningún día", () => {
    expect(hayDatoDelDia("2026-10-12", null)).toBe(false);
  });
});
