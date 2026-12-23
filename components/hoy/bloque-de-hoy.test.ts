import { describe, expect, it } from "vitest";

import { rotuloDelBloque, rotuloDeLaSemana, semanaDelBloque } from "./bloque-de-hoy";

describe("semanaDelBloque", () => {
  it("cuenta la semana desde el inicio y las semanas del bloque", () => {
    expect(semanaDelBloque("2026-12-21", "2026-12-14", "2027-01-03")).toEqual({ semana: 2, semanas: 3 });
    expect(semanaDelBloque("2026-12-14", "2026-12-14", "2027-01-03")).toEqual({ semana: 1, semanas: 3 });
  });
  it("fuera del bloque o con fechas rotas, null", () => {
    expect(semanaDelBloque("2027-01-04", "2026-12-14", "2027-01-03")).toBeNull();
    expect(semanaDelBloque("2026-12-21", "x", "2027-01-03")).toBeNull();
  });
});

describe("rótulos", () => {
  const b = { numero: 4, fase: "Específico", semana: 2, semanas: 3, tipo: "Impacto" };
  it("bloque con número y fase", () => {
    expect(rotuloDelBloque(b)).toBe("Bloque 4 · Específico");
    expect(rotuloDelBloque({ ...b, numero: null })).toBe("Específico");
    expect(rotuloDelBloque({ ...b, fase: null })).toBe("Bloque 4 · Impacto");
    expect(rotuloDelBloque({ ...b, numero: null, fase: null, tipo: null })).toBeNull();
    expect(rotuloDelBloque(null)).toBeNull();
  });
  it("semana con su posición", () => {
    expect(rotuloDeLaSemana(b)).toBe("Semana 2 de 3");
    expect(rotuloDeLaSemana({ ...b, semana: null })).toBeNull();
    expect(rotuloDeLaSemana(null)).toBeNull();
  });
});
