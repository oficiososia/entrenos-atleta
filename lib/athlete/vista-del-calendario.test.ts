import { describe, expect, it } from "vitest";

import {
  diasDeLaSemana,
  hrefMes,
  hrefSemana,
  lunesDe,
  mesDeLaSemana,
  semanaDelMes,
  tituloDelDia,
  vistaDelCalendario,
} from "./vista-del-calendario";

const HOY = "2026-10-28"; // miércoles

describe("lunesDe", () => {
  it("da el lunes de la semana, también si la semana cambia de mes", () => {
    expect(lunesDe("2026-10-28")).toBe("2026-10-26");
    expect(lunesDe("2026-10-26")).toBe("2026-10-26");
    expect(lunesDe("2026-11-01")).toBe("2026-10-26"); // domingo
    expect(lunesDe("2026-01-01")).toBe("2025-12-29");
  });

  it("los siete días van de lunes a domingo", () => {
    expect(diasDeLaSemana("2026-10-26")).toEqual([
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
    ]);
  });
});

describe("vistaDelCalendario", () => {
  it("sin nada, la semana de hoy", () => {
    expect(vistaDelCalendario({}, HOY)).toEqual({ vista: "semana", lunes: "2026-10-26" });
  });

  it("la semana de la fecha pedida, normalizada a su lunes", () => {
    expect(vistaDelCalendario({ vista: "semana", sem: "2026-10-22" }, HOY)).toEqual({
      vista: "semana",
      lunes: "2026-10-19",
    });
  });

  it("una fecha imposible cae en la semana de hoy", () => {
    expect(vistaDelCalendario({ sem: "2026-02-30" }, HOY)).toEqual({ vista: "semana", lunes: "2026-10-26" });
    expect(vistaDelCalendario({ sem: "ayer" }, HOY)).toEqual({ vista: "semana", lunes: "2026-10-26" });
  });

  it("los enlaces viejos con solo `ym` abren el mes", () => {
    expect(vistaDelCalendario({ ym: "2026-09" }, HOY)).toEqual({ vista: "mes", year: 2026, month: 9 });
  });

  it("`vista=mes` sin mes válido es el mes de hoy", () => {
    expect(vistaDelCalendario({ vista: "mes" }, HOY)).toEqual({ vista: "mes", year: 2026, month: 10 });
    expect(vistaDelCalendario({ vista: "mes", ym: "2026-13" }, HOY)).toEqual({ vista: "mes", year: 2026, month: 10 });
  });

  it("`vista=semana` manda sobre `ym`", () => {
    expect(vistaDelCalendario({ vista: "semana", ym: "2026-09" }, HOY)).toEqual({
      vista: "semana",
      lunes: "2026-10-26",
    });
  });
});

describe("pasar de una vista a la otra", () => {
  it("del mes a la semana: la de hoy si está en el mes; si no, la del día 1", () => {
    expect(semanaDelMes(2026, 10, HOY)).toBe("2026-10-26");
    expect(semanaDelMes(2026, 9, HOY)).toBe("2026-08-31");
  });

  it("de la semana al mes: el de su jueves", () => {
    expect(mesDeLaSemana("2026-10-26")).toEqual({ year: 2026, month: 10 });
    expect(mesDeLaSemana("2026-09-28")).toEqual({ year: 2026, month: 10 });
    expect(mesDeLaSemana("2025-12-29")).toEqual({ year: 2026, month: 1 });
  });

  it("las direcciones", () => {
    expect(hrefSemana("2026-10-28")).toBe("/calendario?vista=semana&sem=2026-10-26");
    expect(hrefMes(2026, 3)).toBe("/calendario?vista=mes&ym=2026-03");
  });
});

describe("el título del día", () => {
  it("sin coma y sin el año de hoy", () => {
    expect(tituloDelDia("2026-10-22", HOY)).toBe("Jueves 22 de octubre");
    expect(tituloDelDia("2026-11-01", HOY)).toBe("Domingo 1 de noviembre");
  });

  it("con el año solo si es otro", () => {
    expect(tituloDelDia("2027-01-04", HOY)).toBe("Lunes 4 de enero de 2027");
  });
});
